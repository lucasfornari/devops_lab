import { ConflictException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Papel } from '@prisma/client';

import { PrismaService } from '../../shared/prisma/prisma.service';
import { compararSenha, gerarHashSenha } from '../../shared/seguranca/senha';
import { DadosDoToken } from './autenticacao.types';
import { LoginDto } from './dto/login.dto';
import { RegistrarDto } from './dto/registrar.dto';

@Injectable()
export class AutenticacaoService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly jwtService: JwtService,
    ) {}

    async registrar(dados: RegistrarDto) {
        const email = dados.email.trim();
        const existente = await this.prisma.usuario.findUnique({ where: { email } });
        if (existente) {
            throw new ConflictException('já existe um usuário com este email');
        }

        const usuario = await this.prisma.usuario.create({
            data: {
                nome: dados.nome.trim(),
                email,
                senhaHash: await gerarHashSenha(dados.senha),
                papel: Papel.USUARIO,
            },
        });

        return this.respostaDeAutenticacao(usuario);
    }

    async login(dados: LoginDto) {
        const usuario = await this.prisma.usuario.findUnique({
            where: { email: dados.email.trim() },
        });

        if (!usuario || !(await compararSenha(dados.senha, usuario.senhaHash))) {
            throw new UnauthorizedException('email ou senha inválidos');
        }

        return this.respostaDeAutenticacao(usuario);
    }

    async buscarUsuarioAtual(id: number) {
        const usuario = await this.prisma.usuario.findUnique({
            where: { id },
            select: { id: true, nome: true, email: true, papel: true },
        });
        if (!usuario) throw new NotFoundException('usuário não encontrado');
        return usuario;
    }

    async encerrarSessoes(id: number): Promise<void> {
        await this.prisma.usuario.update({ where: { id }, data: { sessaoValidaDesde: new Date() } });
    }

    private respostaDeAutenticacao(usuario: { id: number; nome: string; email: string; papel: Papel }) {
        const dadosDoToken: DadosDoToken = { id: usuario.id };

        return {
            accessToken: this.jwtService.sign(dadosDoToken),
            usuario: {
                id: usuario.id,
                nome: usuario.nome,
                email: usuario.email,
                papel: usuario.papel,
            },
        };
    }
}
