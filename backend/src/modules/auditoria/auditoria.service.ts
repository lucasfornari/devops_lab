import { Injectable } from '@nestjs/common';
import { AcaoAuditoria, Prisma } from '@prisma/client';

import { PrismaService } from '../../shared/prisma/prisma.service';
import { contextoRequisicao } from './contexto-requisicao';
import { ListarLogsDto } from './dto/listar-logs.dto';

export interface EventoAuditoria {
    acao: AcaoAuditoria;
    entidade: string;
    entidadeId?: string | number | null;
    descricao: string;
    usuarioId?: number | null;
    usuarioEmail?: string | null;
    sucesso?: boolean;
    status?: number;
    detalhes?: Record<string, unknown>;
}

const CAMPOS_SENSIVEIS = /senha|password|token|secret|authorization/i;

export function removerCamposSensiveis(valor: unknown): unknown {
    if (Array.isArray(valor)) return valor.map(removerCamposSensiveis);
    if (valor && typeof valor === 'object') {
        return Object.fromEntries(
            Object.entries(valor)
                .filter(([chave]) => !CAMPOS_SENSIVEIS.test(chave))
                .map(([chave, item]) => [chave, removerCamposSensiveis(item)]),
        );
    }
    return valor;
}

@Injectable()
export class AuditoriaService {
    constructor(private readonly prisma: PrismaService) {}

    // Nunca derruba a requisição: falha ao gravar o log só vai para o console.
    registrar(evento: EventoAuditoria): Promise<void> {
        const contexto = contextoRequisicao.getStore();
        return this.prisma.logAuditoria
            .create({
                data: {
                    acao: evento.acao,
                    entidade: evento.entidade,
                    entidadeId: evento.entidadeId == null ? null : String(evento.entidadeId),
                    descricao: evento.descricao.slice(0, 500),
                    usuarioId: evento.usuarioId ?? null,
                    usuarioEmail: evento.usuarioEmail ?? null,
                    sucesso: evento.sucesso ?? true,
                    status: evento.status,
                    detalhes: evento.detalhes
                        ? (removerCamposSensiveis(evento.detalhes) as Prisma.InputJsonObject)
                        : undefined,
                    ip: contexto?.ip,
                    userAgent: contexto?.userAgent,
                },
            })
            .then(() => undefined)
            .catch((erro: unknown) => console.error('auditoria: falha ao registrar', erro));
    }

    async listar(filtros: ListarLogsDto) {
        const pagina = filtros.pagina ?? 1;
        const tamanho = filtros.tamanho ?? 20;
        const where: Prisma.LogAuditoriaWhereInput = {
            acao: filtros.acao,
            entidade: filtros.entidade,
            usuarioId: filtros.usuarioId,
            sucesso: filtros.sucesso,
            criadoEm: filtros.de || filtros.ate ? { gte: filtros.de, lte: filtros.ate } : undefined,
        };
        if (filtros.busca) {
            where.OR = [
                { descricao: { contains: filtros.busca, mode: 'insensitive' } },
                { usuarioEmail: { contains: filtros.busca, mode: 'insensitive' } },
                { ip: { contains: filtros.busca } },
            ];
        }
        const [itens, total] = await this.prisma.$transaction([
            this.prisma.logAuditoria.findMany({
                where,
                include: { usuario: { select: { id: true, nome: true, email: true } } },
                orderBy: { criadoEm: 'desc' },
                skip: (pagina - 1) * tamanho,
                take: tamanho,
            }),
            this.prisma.logAuditoria.count({ where }),
        ]);
        return { itens, total, pagina, tamanho };
    }
}
