import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { AcaoAuditoria, Papel, StatusChamado } from '@prisma/client';

import { PrismaService } from '../../shared/prisma/prisma.service';
import { AuditoriaService } from '../auditoria/auditoria.service';
import { TipoEvento } from '../eventos/dto/evento-chamado.dto';
import { EventosService } from '../eventos/eventos.service';
import { PrioridadesService } from '../prioridades/prioridades.service';
import { ChamadosService } from './chamados.service';
import { OrdemChamados } from './dto/listar-chamados.dto';

describe('ChamadosService', () => {
    const prisma = {
        chamado: {
            findMany: jest.fn(),
            findUnique: jest.fn(),
            update: jest.fn().mockResolvedValue({ id: 1, titulo: 'Chamado', solicitanteId: 7, responsavelId: null }),
            create: jest.fn().mockResolvedValue({ id: 2, titulo: 'Chamado', solicitanteId: 7, responsavelId: null }),
            delete: jest.fn(),
            count: jest.fn().mockResolvedValue(0),
            groupBy: jest.fn().mockResolvedValue([]),
        },
        $transaction: jest.fn((operacoes: Promise<unknown>[]) => Promise.all(operacoes)),
    };
    const prioridades = { idPadrao: jest.fn() };
    const auditoria = { registrar: jest.fn() };
    const eventos = { publicar: jest.fn() };
    const service = new ChamadosService(
        prisma as unknown as PrismaService,
        prioridades as unknown as PrioridadesService,
        auditoria as unknown as AuditoriaService,
        eventos as unknown as EventosService,
    );

    beforeEach(() => jest.clearAllMocks());

    it('USUARIO lista só os próprios chamados', async () => {
        prisma.chamado.findMany.mockResolvedValue([]);
        await service.listar({ id: 7, papel: Papel.USUARIO });
        expect(prisma.chamado.findMany.mock.calls[0][0].where).toEqual({ solicitanteId: 7 });
    });

    it('AGENTE lista todos os chamados', async () => {
        prisma.chamado.findMany.mockResolvedValue([]);
        await service.listar({ id: 7, papel: Papel.AGENTE });
        expect(prisma.chamado.findMany.mock.calls[0][0].where).toEqual({});
    });

    it('aplica os filtros sem perder o escopo do USUARIO', async () => {
        prisma.chamado.findMany.mockResolvedValue([]);
        await service.listar(
            { id: 7, papel: Papel.USUARIO },
            { status: StatusChamado.ABERTO, prioridades: [3, 4], tipoId: 1, categoriaId: 2 },
        );
        expect(prisma.chamado.findMany.mock.calls[0][0].where).toEqual({
            solicitanteId: 7,
            status: StatusChamado.ABERTO,
            prioridadeId: { in: [3, 4] },
            tipoId: 1,
            categoriaId: 2,
        });
    });

    it('pagina o resultado e conta por status ignorando o filtro de status', async () => {
        prisma.chamado.findMany.mockResolvedValue([]);
        prisma.chamado.count.mockResolvedValue(45);
        prisma.chamado.groupBy.mockResolvedValue([{ status: StatusChamado.ABERTO, _count: { _all: 30 } }]);

        const resultado = await service.listar(
            { id: 7, papel: Papel.AGENTE },
            { status: StatusChamado.RESOLVIDO, pagina: 3, tamanho: 10 },
        );

        const consulta = prisma.chamado.findMany.mock.calls[0][0];
        expect(consulta).toMatchObject({ skip: 20, take: 10, where: { status: StatusChamado.RESOLVIDO } });
        expect(prisma.chamado.groupBy.mock.calls[0][0].where.status).toBeUndefined();
        expect(resultado).toMatchObject({ total: 45, pagina: 3, tamanho: 10 });
        expect(resultado.porStatus).toEqual({ ABERTO: 30, EM_ANDAMENTO: 0, RESOLVIDO: 0, FECHADO: 0 });
    });

    it('ordena por nível de prioridade quando pedido', async () => {
        prisma.chamado.findMany.mockResolvedValue([]);
        await service.listar({ id: 7, papel: Papel.AGENTE }, { ordenar: OrdemChamados.PRIORIDADE });
        expect(prisma.chamado.findMany.mock.calls[0][0].orderBy).toEqual([
            { prioridade: { nivel: 'desc' } },
            { criadoEm: 'desc' },
            { id: 'desc' },
        ]);
    });

    it('registra na auditoria a tentativa de abrir chamado de outro usuário (IDOR)', async () => {
        prisma.chamado.findUnique.mockResolvedValue({ id: 1, solicitanteId: 99, status: StatusChamado.ABERTO });
        await expect(service.buscarPorId(1, { id: 7, papel: Papel.USUARIO })).rejects.toThrow(NotFoundException);
        expect(auditoria.registrar).toHaveBeenCalledWith(
            expect.objectContaining({ acao: AcaoAuditoria.ACESSO_NEGADO, entidadeId: 1, usuarioId: 7, sucesso: false }),
        );
    });

    it('busca texto no título ou na descrição', async () => {
        prisma.chamado.findMany.mockResolvedValue([]);
        await service.listar({ id: 7, papel: Papel.AGENTE }, { busca: 'impressora' });
        expect(prisma.chamado.findMany.mock.calls[0][0].where).toEqual({
            OR: [
                { titulo: { contains: 'impressora', mode: 'insensitive' } },
                { descricao: { contains: 'impressora', mode: 'insensitive' } },
            ],
        });
    });

    it('USUARIO recebe 404 ao acessar chamado de outra pessoa (IDOR)', async () => {
        prisma.chamado.findUnique.mockResolvedValue({ id: 1, solicitanteId: 99 });
        await expect(service.buscarPorId(1, { id: 7, papel: Papel.USUARIO })).rejects.toThrow(
            NotFoundException,
        );
    });

    it('ADMIN acessa chamado de qualquer pessoa', async () => {
        prisma.chamado.findUnique.mockResolvedValue({ id: 1, solicitanteId: 99 });
        await expect(service.buscarPorId(1, { id: 7, papel: Papel.ADMIN })).resolves.toMatchObject({ id: 1 });
    });

    it('chamado inexistente gera 404', async () => {
        prisma.chamado.findUnique.mockResolvedValue(null);
        await expect(service.buscarPorId(1, { id: 7, papel: Papel.ADMIN })).rejects.toThrow(NotFoundException);
    });

    describe('edição e exclusão', () => {
        const usuario = { id: 7, papel: Papel.USUARIO };
        const chamadoAberto = { id: 1, solicitanteId: 7, status: StatusChamado.ABERTO };
        const chamadoEmAndamento = { ...chamadoAberto, status: StatusChamado.EM_ANDAMENTO };

        it('solicitante edita o próprio chamado aberto', async () => {
            prisma.chamado.findUnique.mockResolvedValue(chamadoAberto);
            await service.atualizar(1, usuario, { titulo: 'novo' });
            expect(prisma.chamado.update).toHaveBeenCalled();
        });

        it('solicitante não edita chamado que já está em andamento', async () => {
            prisma.chamado.findUnique.mockResolvedValue(chamadoEmAndamento);
            await expect(service.atualizar(1, usuario, { titulo: 'novo' })).rejects.toThrow(ForbiddenException);
        });

        it('AGENTE edita chamado em andamento', async () => {
            prisma.chamado.findUnique.mockResolvedValue(chamadoEmAndamento);
            await service.atualizar(1, { id: 3, papel: Papel.AGENTE }, { titulo: 'novo' });
            expect(prisma.chamado.update).toHaveBeenCalled();
        });

        it('AGENTE não exclui chamado de outra pessoa', async () => {
            prisma.chamado.findUnique.mockResolvedValue(chamadoAberto);
            await expect(service.excluir(1, { id: 3, papel: Papel.AGENTE })).rejects.toThrow(ForbiddenException);
            expect(prisma.chamado.delete).not.toHaveBeenCalled();
        });

        it('ADMIN exclui qualquer chamado', async () => {
            prisma.chamado.findUnique.mockResolvedValue(chamadoEmAndamento);
            await service.excluir(1, { id: 1, papel: Papel.ADMIN });
            expect(prisma.chamado.delete).toHaveBeenCalledWith({ where: { id: 1 } });
        });
    });

    it('AGENTE não atribui chamado a outra pessoa', async () => {
        prisma.chamado.findUnique.mockResolvedValue({ id: 1, solicitanteId: 7 });
        await expect(
            service.atualizarResponsavel(1, { id: 3, papel: Papel.AGENTE }, { responsavelId: 4 }),
        ).rejects.toThrow(ForbiddenException);
    });

    it('avisa os navegadores quando o status muda', async () => {
        prisma.chamado.findUnique.mockResolvedValue({ id: 1, solicitanteId: 7, resolvidoEm: null });
        await service.atualizarStatus(1, { id: 3, papel: Papel.AGENTE }, { status: StatusChamado.EM_ANDAMENTO });
        expect(eventos.publicar).toHaveBeenCalledWith(
            expect.objectContaining({ tipo: TipoEvento.CHAMADO_ATUALIZADO, chamadoId: 1, solicitanteId: 7, autorId: 3 }),
        );
    });

    it('não avisa ninguém quando a alteração é recusada', async () => {
        prisma.chamado.findUnique.mockResolvedValue({ id: 1, solicitanteId: 7, status: StatusChamado.EM_ANDAMENTO });
        await expect(service.atualizar(1, { id: 7, papel: Papel.USUARIO }, { titulo: 'novo' })).rejects.toThrow(
            ForbiddenException,
        );
        expect(eventos.publicar).not.toHaveBeenCalled();
    });

    describe('prioridade', () => {
        const usuario = { id: 7, papel: Papel.USUARIO };

        it('USUARIO abre chamado com a prioridade padrão', async () => {
            prioridades.idPadrao.mockResolvedValue(2);
            await service.criar(usuario, { titulo: 'Sem internet', descricao: 'Caiu' });
            expect(prisma.chamado.create.mock.calls[0][0].data.prioridadeId).toBe(2);
        });

        it('USUARIO não escolhe a prioridade ao abrir (403)', async () => {
            await expect(
                service.criar(usuario, { titulo: 'Sem internet', descricao: 'Caiu', prioridadeId: 4 }),
            ).rejects.toThrow(ForbiddenException);
            expect(prisma.chamado.create).not.toHaveBeenCalled();
        });

        it('USUARIO não muda a prioridade do próprio chamado aberto (403)', async () => {
            prisma.chamado.findUnique.mockResolvedValue({ id: 1, solicitanteId: 7, status: StatusChamado.ABERTO });
            await expect(service.atualizar(1, usuario, { prioridadeId: 4 })).rejects.toThrow(ForbiddenException);
            expect(prisma.chamado.update).not.toHaveBeenCalled();
        });

        it('AGENTE define a prioridade', async () => {
            prisma.chamado.findUnique.mockResolvedValue({ id: 1, solicitanteId: 7, status: StatusChamado.ABERTO });
            await service.atualizar(1, { id: 3, papel: Papel.AGENTE }, { prioridadeId: 4 });
            expect(prisma.chamado.update.mock.calls[0][0].data.prioridadeId).toBe(4);
        });
    });
});
