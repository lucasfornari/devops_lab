import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { AcaoAuditoria, Chamado, Papel, Prisma, StatusChamado } from '@prisma/client';

import { PrismaService } from '../../shared/prisma/prisma.service';
import { AuditoriaService } from '../auditoria/auditoria.service';
import { UsuarioAutenticado } from '../autenticacao/autenticacao.types';
import { TipoEvento } from '../eventos/dto/evento-chamado.dto';
import { EventosService } from '../eventos/eventos.service';
import { PrioridadesService } from '../prioridades/prioridades.service';
import { AtualizarChamadoDto } from './dto/atualizar-chamado.dto';
import { AtualizarResponsavelDto } from './dto/atualizar-responsavel.dto';
import { AtualizarStatusDto } from './dto/atualizar-status.dto';
import { CriarChamadoDto } from './dto/criar-chamado.dto';
import { CriarComentarioDto } from './dto/criar-comentario.dto';
import { FiltroAtribuicao, ListarChamadosDto, OrdemChamados } from './dto/listar-chamados.dto';

const usuarioResumido = { id: true, nome: true, email: true } as const;
const STATUS_CONCLUIDOS: StatusChamado[] = [StatusChamado.RESOLVIDO, StatusChamado.FECHADO];

const incluirPadrao = {
    categoria: true,
    prioridade: true,
    tipo: true,
    solicitante: { select: usuarioResumido },
    responsavel: { select: usuarioResumido },
} satisfies Prisma.ChamadoInclude;
const incluirDetalhe = {
    ...incluirPadrao,
    comentarios: {
        include: { autor: { select: usuarioResumido } },
        orderBy: { criadoEm: 'asc' },
    },
} satisfies Prisma.ChamadoInclude;

@Injectable()
export class ChamadosService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly prioridades: PrioridadesService,
        private readonly auditoria: AuditoriaService,
        private readonly eventos: EventosService,
    ) {}

    async criar(usuario: UsuarioAutenticado, dados: CriarChamadoDto) {
        this.garantirQuePodeDefinirPrioridade(usuario, dados.prioridadeId);
        const chamado = await this.prisma.chamado.create({
            data: {
                titulo: dados.titulo,
                descricao: dados.descricao,
                prioridadeId: dados.prioridadeId ?? (await this.prioridades.idPadrao()),
                tipoId: dados.tipoId,
                categoriaId: dados.categoriaId,
                solicitanteId: usuario.id,
            },
            include: incluirPadrao,
        });
        await this.avisar(TipoEvento.CHAMADO_CRIADO, chamado, usuario);
        return chamado;
    }

    async listar(usuario: UsuarioAutenticado, filtros: ListarChamadosDto = {}) {
        const pagina = filtros.pagina ?? 1;
        const tamanho = filtros.tamanho ?? 20;
        const where: Prisma.ChamadoWhereInput = {
            prioridadeId: filtros.prioridades?.length ? { in: filtros.prioridades } : undefined,
            tipoId: filtros.tipoId,
            categoriaId: filtros.categoriaId,
        };
        if (!this.ehEquipeSuporte(usuario.papel)) {
            where.solicitanteId = usuario.id;
        }
        if (filtros.atribuicao === FiltroAtribuicao.MEUS) {
            where.responsavelId = usuario.id;
        }
        if (filtros.atribuicao === FiltroAtribuicao.SEM_RESPONSAVEL) {
            where.responsavelId = null;
        }
        if (filtros.busca) {
            where.OR = [
                { titulo: { contains: filtros.busca, mode: 'insensitive' } },
                { descricao: { contains: filtros.busca, mode: 'insensitive' } },
            ];
        }
        const whereComStatus = { ...where, status: filtros.status };

        const [itens, total, contagem] = await this.prisma.$transaction([
            this.prisma.chamado.findMany({
                where: whereComStatus,
                include: incluirPadrao,
                orderBy:
                    filtros.ordenar === OrdemChamados.PRIORIDADE
                        ? [{ prioridade: { nivel: 'desc' } }, { criadoEm: 'desc' }, { id: 'desc' }]
                        : [{ criadoEm: 'desc' }, { id: 'desc' }],
                skip: (pagina - 1) * tamanho,
                take: tamanho,
            }),
            this.prisma.chamado.count({ where: whereComStatus }),
            this.prisma.chamado.groupBy({ by: ['status'], where, orderBy: { status: 'asc' }, _count: { _all: true } }),
        ]);

        const porStatus = Object.fromEntries(Object.values(StatusChamado).map((status) => [status, 0])) as Record<
            StatusChamado,
            number
        >;
        for (const item of contagem) {
            porStatus[item.status] = typeof item._count === 'object' ? (item._count._all ?? 0) : 0;
        }
        return { itens, total, pagina, tamanho, porStatus };
    }

    buscarPorId(id: number, usuario: UsuarioAutenticado) {
        return this.buscarOuFalhar(id, usuario);
    }

    async atualizar(id: number, usuario: UsuarioAutenticado, dados: AtualizarChamadoDto) {
        const chamado = await this.buscarOuFalhar(id, usuario);
        this.garantirQuePodeDefinirPrioridade(usuario, dados.prioridadeId);
        if (!this.podeEditar(chamado, usuario)) {
            throw new ForbiddenException('só é possível editar chamados que ainda estão abertos');
        }
        const atualizado = await this.prisma.chamado.update({
            where: { id },
            data: {
                titulo: dados.titulo,
                descricao: dados.descricao,
                prioridadeId: dados.prioridadeId,
                tipoId: dados.tipoId,
                categoriaId: dados.categoriaId,
            },
            include: incluirPadrao,
        });
        await this.avisar(TipoEvento.CHAMADO_ATUALIZADO, atualizado, usuario);
        return atualizado;
    }

    async excluir(id: number, usuario: UsuarioAutenticado) {
        const chamado = await this.buscarOuFalhar(id, usuario);
        if (!this.podeExcluir(chamado, usuario)) {
            throw new ForbiddenException('só é possível excluir chamados que ainda estão abertos');
        }
        await this.prisma.chamado.delete({ where: { id } });
        await this.avisar(TipoEvento.CHAMADO_EXCLUIDO, chamado, usuario);
    }

    async atualizarStatus(id: number, usuario: UsuarioAutenticado, dados: AtualizarStatusDto) {
        const chamado = await this.buscarOuFalhar(id, usuario);
        const concluido = STATUS_CONCLUIDOS.includes(dados.status);
        const atualizado = await this.prisma.chamado.update({
            where: { id },
            data: {
                status: dados.status,
                resolvidoEm: concluido ? (chamado.resolvidoEm ?? new Date()) : null,
            },
            include: incluirPadrao,
        });
        await this.avisar(TipoEvento.CHAMADO_ATUALIZADO, atualizado, usuario);
        return atualizado;
    }

    async atualizarResponsavel(id: number, usuario: UsuarioAutenticado, dados: AtualizarResponsavelDto) {
        await this.buscarOuFalhar(id, usuario);
        if (usuario.papel === Papel.AGENTE && dados.responsavelId !== usuario.id) {
            throw new ForbiddenException('agentes só podem assumir chamados para si');
        }
        const responsavel = await this.prisma.usuario.findUnique({ where: { id: dados.responsavelId } });
        if (!responsavel || !this.ehEquipeSuporte(responsavel.papel)) {
            throw new BadRequestException('responsável deve ser um agente ou administrador');
        }
        const atualizado = await this.prisma.chamado.update({
            where: { id },
            data: { responsavelId: dados.responsavelId },
            include: incluirPadrao,
        });
        await this.avisar(TipoEvento.CHAMADO_ATUALIZADO, atualizado, usuario);
        return atualizado;
    }

    async adicionarComentario(id: number, usuario: UsuarioAutenticado, dados: CriarComentarioDto) {
        await this.buscarOuFalhar(id, usuario);
        await this.prisma.comentario.create({
            data: { chamadoId: id, autorId: usuario.id, mensagem: dados.mensagem },
        });
        const chamado = await this.buscarOuFalhar(id, usuario);
        await this.avisar(TipoEvento.COMENTARIO_ADICIONADO, chamado, usuario);
        return chamado;
    }

    // Chamado de outra pessoa responde 404, e não 403, para não revelar que o id existe (IDOR).
    private async buscarOuFalhar(id: number, usuario: UsuarioAutenticado) {
        const chamado = await this.prisma.chamado.findUnique({ where: { id }, include: incluirDetalhe });
        if (!chamado) throw new NotFoundException('chamado não encontrado');
        if (!this.ehEquipeSuporte(usuario.papel) && chamado.solicitanteId !== usuario.id) {
            void this.auditoria.registrar({
                acao: AcaoAuditoria.ACESSO_NEGADO,
                entidade: 'chamados',
                entidadeId: id,
                descricao: `Tentou acessar o chamado #${id}, que pertence a outro usuário`,
                usuarioId: usuario.id,
                usuarioEmail: usuario.email,
                sucesso: false,
                status: 404,
            });
            throw new NotFoundException('chamado não encontrado');
        }
        return chamado;
    }

    // A prioridade é uma decisão da equipe; se o solicitante escolhesse, quase tudo viraria urgente.
    private garantirQuePodeDefinirPrioridade(usuario: UsuarioAutenticado, prioridadeId?: number) {
        if (prioridadeId !== undefined && !this.ehEquipeSuporte(usuario.papel)) {
            throw new ForbiddenException('só a equipe de suporte define a prioridade');
        }
    }

    private avisar(tipo: TipoEvento, chamado: Chamado, usuario: UsuarioAutenticado) {
        return this.eventos.publicar({
            tipo,
            chamadoId: chamado.id,
            titulo: chamado.titulo,
            solicitanteId: chamado.solicitanteId,
            responsavelId: chamado.responsavelId,
            autorId: usuario.id,
        });
    }

    private podeEditar(chamado: Chamado, usuario: UsuarioAutenticado) {
        return this.ehEquipeSuporte(usuario.papel) || this.ehSolicitanteComChamadoAberto(chamado, usuario);
    }

    private podeExcluir(chamado: Chamado, usuario: UsuarioAutenticado) {
        return usuario.papel === Papel.ADMIN || this.ehSolicitanteComChamadoAberto(chamado, usuario);
    }

    private ehSolicitanteComChamadoAberto(chamado: Chamado, usuario: UsuarioAutenticado) {
        return chamado.solicitanteId === usuario.id && chamado.status === StatusChamado.ABERTO;
    }

    private ehEquipeSuporte(papel: Papel) {
        return papel === Papel.AGENTE || papel === Papel.ADMIN;
    }
}
