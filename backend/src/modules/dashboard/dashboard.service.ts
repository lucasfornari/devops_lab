import { Injectable } from '@nestjs/common';
import { Papel, StatusChamado } from '@prisma/client';

import { PrismaService } from '../../shared/prisma/prisma.service';

const PENDENTES: StatusChamado[] = [StatusChamado.ABERTO, StatusChamado.EM_ANDAMENTO];
const CONCLUIDOS: StatusChamado[] = [StatusChamado.RESOLVIDO, StatusChamado.FECHADO];
const usuarioResumido = { id: true, nome: true, email: true } as const;

@Injectable()
export class DashboardService {
    constructor(private readonly prisma: PrismaService) {}

    async consultar(dias = 30) {
        const inicioDoDia = new Date();
        inicioDoDia.setHours(0, 0, 0, 0);

        const [porStatusBruto, prioridades, categorias, tipos, semCategoria, semTipo] = await Promise.all([
            this.prisma.chamado.groupBy({ by: ['status'], _count: { _all: true } }),
            this.prisma.prioridade.findMany({ orderBy: { nivel: 'asc' }, include: { _count: { select: { chamados: true } } } }),
            this.prisma.categoria.findMany({ orderBy: { nome: 'asc' }, include: { _count: { select: { chamados: true } } } }),
            this.prisma.tipoChamado.findMany({ orderBy: { nome: 'asc' }, include: { _count: { select: { chamados: true } } } }),
            this.prisma.chamado.count({ where: { categoriaId: null } }),
            this.prisma.chamado.count({ where: { tipoId: null } }),
        ]);

        const contagemStatus = Object.fromEntries(porStatusBruto.map((item) => [item.status, item._count._all]));
        const total = porStatusBruto.reduce((soma, item) => soma + item._count._all, 0);
        const concluidos = (contagemStatus.RESOLVIDO ?? 0) + (contagemStatus.FECHADO ?? 0);
        const critica = prioridades.at(-1) ?? null;

        const [semResponsavel, abertosHoje, pendentesCriticos, tempoMedio, porDia, atendentes, recentes] =
            await Promise.all([
                this.prisma.chamado.count({ where: { responsavelId: null, status: { in: PENDENTES } } }),
                this.prisma.chamado.count({ where: { criadoEm: { gte: inicioDoDia } } }),
                critica
                    ? this.prisma.chamado.count({ where: { prioridadeId: critica.id, status: { in: PENDENTES } } })
                    : 0,
                this.tempoMedioResolucaoHoras(),
                this.serieDiaria(dias),
                this.desempenhoAtendentes(),
                this.prisma.chamado.findMany({
                    take: 6,
                    orderBy: { criadoEm: 'desc' },
                    include: {
                        categoria: true,
                        prioridade: true,
                        tipo: true,
                        solicitante: { select: usuarioResumido },
                        responsavel: { select: usuarioResumido },
                    },
                }),
            ]);

        return {
            resumo: {
                total,
                abertos: contagemStatus.ABERTO ?? 0,
                emAndamento: contagemStatus.EM_ANDAMENTO ?? 0,
                resolvidos: contagemStatus.RESOLVIDO ?? 0,
                fechados: contagemStatus.FECHADO ?? 0,
                semResponsavel,
                abertosHoje,
                pendentesCriticos,
                prioridadeCritica: critica?.nome ?? null,
                tempoMedioResolucaoHoras: tempoMedio,
                taxaResolucao: total ? Math.round((concluidos / total) * 100) : 0,
            },
            porStatus: Object.values(StatusChamado).map((status) => ({
                rotulo: status,
                cor: null,
                total: contagemStatus[status] ?? 0,
            })),
            porPrioridade: prioridades.map((p) => ({ rotulo: p.nome, cor: p.cor, total: p._count.chamados })),
            porCategoria: [
                ...categorias.map((c) => ({ rotulo: c.nome, cor: c.cor, total: c._count.chamados })),
                ...(semCategoria ? [{ rotulo: 'Sem categoria', cor: '#94a3b8', total: semCategoria }] : []),
            ],
            porTipo: [
                ...tipos.map((t) => ({ rotulo: t.nome, cor: t.cor, total: t._count.chamados })),
                ...(semTipo ? [{ rotulo: 'Sem tipo', cor: '#94a3b8', total: semTipo }] : []),
            ],
            porDia,
            atendentes,
            recentes,
        };
    }

    private async tempoMedioResolucaoHoras(): Promise<number | null> {
        const [linha] = await this.prisma.$queryRaw<{ horas: number | null }[]>`
            SELECT (AVG(EXTRACT(EPOCH FROM (resolvido_em - criado_em))) / 3600)::float AS horas
            FROM chamados
            WHERE resolvido_em IS NOT NULL`;
        return linha?.horas == null ? null : Math.round(linha.horas * 10) / 10;
    }

    private serieDiaria(dias: number) {
        return this.prisma.$queryRaw<{ dia: string; abertos: number; resolvidos: number }[]>`
            SELECT to_char(d.dia, 'YYYY-MM-DD') AS dia,
                   (SELECT COUNT(*) FROM chamados c WHERE c.criado_em::date = d.dia)::int AS abertos,
                   (SELECT COUNT(*) FROM chamados c WHERE c.resolvido_em::date = d.dia)::int AS resolvidos
            FROM generate_series(current_date - ${dias - 1}::int, current_date, interval '1 day') AS g(serie),
                 LATERAL (SELECT g.serie::date AS dia) d
            ORDER BY d.dia`;
    }

    private async desempenhoAtendentes() {
        const [equipe, contagens] = await Promise.all([
            this.prisma.usuario.findMany({
                where: { papel: { in: [Papel.AGENTE, Papel.ADMIN] } },
                select: { id: true, nome: true },
                orderBy: { nome: 'asc' },
            }),
            this.prisma.chamado.groupBy({
                by: ['responsavelId', 'status'],
                where: { responsavelId: { not: null } },
                _count: { _all: true },
            }),
        ]);
        return equipe
            .map((membro) => {
                const doMembro = contagens.filter((c) => c.responsavelId === membro.id);
                const somar = (lista: StatusChamado[]) =>
                    doMembro.filter((c) => lista.includes(c.status)).reduce((soma, c) => soma + c._count._all, 0);
                return { ...membro, pendentes: somar(PENDENTES), resolvidos: somar(CONCLUIDOS) };
            })
            .sort((a, b) => b.resolvidos + b.pendentes - (a.resolvidos + a.pendentes));
    }
}
