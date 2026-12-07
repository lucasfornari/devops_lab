import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';

import { PrismaService } from '../../shared/prisma/prisma.service';
import { SalvarPrioridadeDto } from './dto/salvar-prioridade.dto';

@Injectable()
export class PrioridadesService {
    constructor(private readonly prisma: PrismaService) {}

    listar() {
        return this.prisma.prioridade.findMany({ orderBy: [{ nivel: 'asc' }, { nome: 'asc' }] });
    }

    async criar(dados: SalvarPrioridadeDto) {
        await this.garantirNomeDisponivel(dados.nome);
        return this.prisma.$transaction(async (tx) => {
            if (dados.padrao) await tx.prioridade.updateMany({ data: { padrao: false } });
            return tx.prioridade.create({
                data: { nome: dados.nome, cor: dados.cor, nivel: dados.nivel, padrao: dados.padrao ?? false },
            });
        });
    }

    async atualizar(id: number, dados: SalvarPrioridadeDto) {
        const atual = await this.buscarOuFalhar(id);
        await this.garantirNomeDisponivel(dados.nome, id);
        if (atual.padrao && dados.padrao === false) {
            throw new BadRequestException('marque outra prioridade como padrão em vez de desmarcar esta');
        }
        return this.prisma.$transaction(async (tx) => {
            if (dados.padrao) await tx.prioridade.updateMany({ where: { id: { not: id } }, data: { padrao: false } });
            return tx.prioridade.update({
                where: { id },
                data: { nome: dados.nome, cor: dados.cor, nivel: dados.nivel, padrao: dados.padrao },
            });
        });
    }

    async excluir(id: number) {
        const prioridade = await this.buscarOuFalhar(id);
        if (prioridade.padrao) {
            throw new BadRequestException('não é possível excluir a prioridade padrão');
        }
        const emUso = await this.prisma.chamado.count({ where: { prioridadeId: id } });
        if (emUso > 0) {
            throw new ConflictException(`há ${emUso} chamado(s) com esta prioridade; altere-os antes de excluir`);
        }
        await this.prisma.prioridade.delete({ where: { id } });
    }

    async idPadrao(): Promise<number> {
        const prioridade =
            (await this.prisma.prioridade.findFirst({ where: { padrao: true } })) ??
            (await this.prisma.prioridade.findFirst({ orderBy: { nivel: 'asc' } }));
        if (!prioridade) throw new BadRequestException('nenhuma prioridade cadastrada');
        return prioridade.id;
    }

    private async buscarOuFalhar(id: number) {
        const prioridade = await this.prisma.prioridade.findUnique({ where: { id } });
        if (!prioridade) throw new NotFoundException('prioridade não encontrada');
        return prioridade;
    }

    private async garantirNomeDisponivel(nome: string, idAtual?: number) {
        const existente = await this.prisma.prioridade.findUnique({ where: { nome } });
        if (existente && existente.id !== idAtual) {
            throw new ConflictException('já existe uma prioridade com este nome');
        }
    }
}
