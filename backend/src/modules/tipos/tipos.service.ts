import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';

import { PrismaService } from '../../shared/prisma/prisma.service';
import { SalvarTipoDto } from './dto/salvar-tipo.dto';

@Injectable()
export class TiposService {
    constructor(private readonly prisma: PrismaService) {}

    listar() {
        return this.prisma.tipoChamado.findMany({ orderBy: { nome: 'asc' } });
    }

    async criar(dados: SalvarTipoDto) {
        await this.garantirNomeDisponivel(dados.nome);
        return this.prisma.tipoChamado.create({ data: { nome: dados.nome, cor: dados.cor, icone: dados.icone } });
    }

    async atualizar(id: number, dados: SalvarTipoDto) {
        await this.buscarOuFalhar(id);
        await this.garantirNomeDisponivel(dados.nome, id);
        return this.prisma.tipoChamado.update({
            where: { id },
            data: { nome: dados.nome, cor: dados.cor, icone: dados.icone },
        });
    }

    async excluir(id: number) {
        await this.buscarOuFalhar(id);
        await this.prisma.tipoChamado.delete({ where: { id } });
    }

    private async buscarOuFalhar(id: number) {
        const tipo = await this.prisma.tipoChamado.findUnique({ where: { id } });
        if (!tipo) throw new NotFoundException('tipo de chamado não encontrado');
        return tipo;
    }

    private async garantirNomeDisponivel(nome: string, idAtual?: number) {
        const existente = await this.prisma.tipoChamado.findUnique({ where: { nome } });
        if (existente && existente.id !== idAtual) {
            throw new ConflictException('já existe um tipo de chamado com este nome');
        }
    }
}
