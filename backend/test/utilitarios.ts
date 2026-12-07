import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { getOptionsToken } from '@nestjs/throttler';
import { Papel } from '@prisma/client';
import request from 'supertest';

import { AppModule } from '../src/app.module';
import { configurarAplicacao } from '../src/configurar-aplicacao';
import { PrismaService } from '../src/shared/prisma/prisma.service';
import { gerarHashSenha } from '../src/shared/seguranca/senha';

export const SENHA_PADRAO = 'senha123';

export async function criarAplicacao(opcoes: { limiteLogin?: number } = {}): Promise<NestExpressApplication> {
    const construtor = Test.createTestingModule({ imports: [AppModule] });
    if (opcoes.limiteLogin) {
        construtor.overrideProvider(getOptionsToken()).useValue({
            throttlers: [{ ttl: 60_000, limit: opcoes.limiteLogin }],
            errorMessage: 'muitas tentativas seguidas; aguarde um minuto e tente de novo',
        });
    }
    const modulo = await construtor.compile();
    const app = modulo.createNestApplication<NestExpressApplication>();
    configurarAplicacao(app);
    await app.init();
    return app;
}

export async function criarUsuario(app: NestExpressApplication, email: string, papel: Papel) {
    const prisma = app.get(PrismaService);
    return prisma.usuario.create({
        data: { nome: email.split('@')[0], email, papel, senhaHash: await gerarHashSenha(SENHA_PADRAO) },
    });
}

export function garantirPrioridadePadrao(app: NestExpressApplication) {
    return app.get(PrismaService).prioridade.upsert({
        where: { nome: 'Média' },
        update: {},
        create: { nome: 'Média', nivel: 2, padrao: true },
    });
}

export async function fazerLogin(app: NestExpressApplication, email: string): Promise<string> {
    const resposta = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email, senha: SENHA_PADRAO })
        .expect(200);
    return resposta.body.accessToken;
}
