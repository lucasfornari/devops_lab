import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';

import { PrismaService } from '../../shared/prisma/prisma.service';
import { ROTA_PUBLICA } from './autenticacao.decorators';
import { DadosDoToken, RequisicaoAutenticada, UsuarioAutenticado } from './autenticacao.types';

const PREFIXO_BEARER = 'Bearer ';

@Injectable()
export class AutenticacaoGuard implements CanActivate {
    constructor(
        private readonly jwtService: JwtService,
        private readonly prisma: PrismaService,
        private readonly reflector: Reflector,
    ) {}

    async canActivate(contexto: ExecutionContext): Promise<boolean> {
        if (this.rotaEhPublica(contexto)) {
            return true;
        }

        const requisicao = contexto.switchToHttp().getRequest<RequisicaoAutenticada>();
        const token = this.extrairToken(requisicao);
        const dadosDoToken = this.verificarToken(token);

        requisicao.usuario = await this.buscarUsuario(dadosDoToken);
        return true;
    }

    private rotaEhPublica(contexto: ExecutionContext): boolean {
        const publica = this.reflector.getAllAndOverride<boolean>(ROTA_PUBLICA, [
            contexto.getHandler(),
            contexto.getClass(),
        ]);
        return publica === true;
    }

    private extrairToken(requisicao: RequisicaoAutenticada): string {
        const cabecalho = requisicao.headers.authorization;

        if (!cabecalho || !cabecalho.startsWith(PREFIXO_BEARER)) {
            throw new UnauthorizedException('token de autenticação ausente');
        }

        return cabecalho.slice(PREFIXO_BEARER.length);
    }

    private verificarToken(token: string): DadosDoToken {
        try {
            return this.jwtService.verify<DadosDoToken>(token);
        } catch {
            throw new UnauthorizedException('token de autenticação inválido');
        }
    }

    // O papel vem do banco, e não do token, para que mudanças de papel, exclusões e logout valham na hora.
    private async buscarUsuario(dadosDoToken: DadosDoToken): Promise<UsuarioAutenticado> {
        const usuario = await this.prisma.usuario.findUnique({
            where: { id: dadosDoToken.id },
            select: { id: true, papel: true, email: true, sessaoValidaDesde: true },
        });

        if (!usuario) {
            throw new UnauthorizedException('usuário não encontrado');
        }
        if (this.tokenFoiRevogado(dadosDoToken, usuario.sessaoValidaDesde)) {
            throw new UnauthorizedException('sessão encerrada, entre novamente');
        }

        return { id: usuario.id, papel: usuario.papel, email: usuario.email };
    }

    // O "iat" do JWT é em segundos; um token emitido no mesmo segundo do logout continua valendo.
    private tokenFoiRevogado(dadosDoToken: DadosDoToken, sessaoValidaDesde: Date | null): boolean {
        if (!sessaoValidaDesde) return false;
        return (dadosDoToken.iat ?? 0) < Math.floor(sessaoValidaDesde.getTime() / 1000);
    }
}
