import { NestExpressApplication } from '@nestjs/platform-express';
import { AcaoAuditoria, Papel } from '@prisma/client';
import request from 'supertest';

import { PrismaService } from '../src/shared/prisma/prisma.service';
import { criarAplicacao, criarUsuario, fazerLogin, garantirPrioridadePadrao, SENHA_PADRAO } from './utilitarios';

describe('Segurança (e2e)', () => {
    let app: NestExpressApplication;

    beforeAll(async () => {
        app = await criarAplicacao();
        await garantirPrioridadePadrao(app);
        await criarUsuario(app, 'gustavo@teste.dev', Papel.USUARIO);
        await criarUsuario(app, 'helena@teste.dev', Papel.USUARIO);
        await criarUsuario(app, 'ivan@teste.dev', Papel.USUARIO);
    });

    afterAll(() => app.close());

    describe('logout', () => {
        it('depois do logout, o mesmo token e os de outros dispositivos deixam de valer', async () => {
            const tokenNotebook = await fazerLogin(app, 'gustavo@teste.dev');
            await new Promise((resolve) => setTimeout(resolve, 1100));
            const tokenCelular = await fazerLogin(app, 'gustavo@teste.dev');
            await new Promise((resolve) => setTimeout(resolve, 1100));

            await request(app.getHttpServer()).get('/api/auth/me').set('Authorization', `Bearer ${tokenCelular}`).expect(200);
            await request(app.getHttpServer()).post('/api/auth/logout').set('Authorization', `Bearer ${tokenCelular}`).expect(204);

            for (const token of [tokenCelular, tokenNotebook]) {
                const resposta = await request(app.getHttpServer())
                    .get('/api/auth/me')
                    .set('Authorization', `Bearer ${token}`)
                    .expect(401);
                expect(resposta.body.message).toBe('sessão encerrada, entre novamente');
            }

            const tokenNovo = await fazerLogin(app, 'gustavo@teste.dev');
            await request(app.getHttpServer()).get('/api/auth/me').set('Authorization', `Bearer ${tokenNovo}`).expect(200);
        });

        it('logout sem token responde 401', () => {
            return request(app.getHttpServer()).post('/api/auth/logout').expect(401);
        });

        it('logout fica registrado na auditoria', async () => {
            const usuario = await app.get(PrismaService).usuario.findUniqueOrThrow({ where: { email: 'gustavo@teste.dev' } });
            const log = await app
                .get(PrismaService)
                .logAuditoria.findFirst({ where: { acao: AcaoAuditoria.LOGOUT, usuarioId: usuario.id } });
            expect(log).not.toBeNull();
        });
    });

    describe('IDOR: ninguém mexe no chamado de outra pessoa', () => {
        let tokenHelena: string;
        let tokenIvan: string;
        let idDaHelena: number;

        beforeAll(async () => {
            tokenHelena = await fazerLogin(app, 'helena@teste.dev');
            tokenIvan = await fazerLogin(app, 'ivan@teste.dev');
            const chamado = await request(app.getHttpServer())
                .post('/api/chamados')
                .set('Authorization', `Bearer ${tokenHelena}`)
                .send({ titulo: 'Chamado da Helena', descricao: 'Só ela e a equipe podem ver' })
                .expect(201);
            idDaHelena = chamado.body.id;
        });

        it('editar responde 404', () => {
            return request(app.getHttpServer())
                .patch(`/api/chamados/${idDaHelena}`)
                .set('Authorization', `Bearer ${tokenIvan}`)
                .send({ titulo: 'Alterado pelo Ivan' })
                .expect(404);
        });

        it('comentar responde 404', () => {
            return request(app.getHttpServer())
                .post(`/api/chamados/${idDaHelena}/comentarios`)
                .set('Authorization', `Bearer ${tokenIvan}`)
                .send({ mensagem: 'Comentário do Ivan' })
                .expect(404);
        });

        it('excluir responde 404', () => {
            return request(app.getHttpServer())
                .delete(`/api/chamados/${idDaHelena}`)
                .set('Authorization', `Bearer ${tokenIvan}`)
                .expect(404);
        });

        it('o chamado continua intacto e as tentativas ficam na auditoria', async () => {
            const detalhe = await request(app.getHttpServer())
                .get(`/api/chamados/${idDaHelena}`)
                .set('Authorization', `Bearer ${tokenHelena}`)
                .expect(200);
            expect(detalhe.body.titulo).toBe('Chamado da Helena');
            expect(detalhe.body.comentarios).toHaveLength(0);

            const negados = await app
                .get(PrismaService)
                .logAuditoria.count({ where: { acao: AcaoAuditoria.ACESSO_NEGADO, entidadeId: String(idDaHelena) } });
            expect(negados).toBeGreaterThanOrEqual(3);
        });
    });

    describe('cabeçalhos de segurança', () => {
        it('a API não revela o framework e manda os cabeçalhos do helmet', async () => {
            const resposta = await request(app.getHttpServer()).get('/api/health').expect(200);
            expect(resposta.headers['x-powered-by']).toBeUndefined();
            expect(resposta.headers['x-content-type-options']).toBe('nosniff');
            expect(resposta.headers['x-frame-options']).toBe('SAMEORIGIN');
        });
    });
});

describe('Limite de tentativas no login (e2e)', () => {
    let app: NestExpressApplication;

    beforeAll(async () => {
        app = await criarAplicacao({ limiteLogin: 3 });
        await criarUsuario(app, 'julia@teste.dev', Papel.USUARIO);
    });

    afterAll(() => app.close());

    it('a partir da 4ª tentativa no mesmo minuto responde 429, mesmo com a senha certa', async () => {
        for (let tentativa = 0; tentativa < 3; tentativa++) {
            await request(app.getHttpServer())
                .post('/api/auth/login')
                .send({ email: 'julia@teste.dev', senha: 'senha-errada' })
                .expect(401);
        }

        const bloqueada = await request(app.getHttpServer())
            .post('/api/auth/login')
            .send({ email: 'julia@teste.dev', senha: SENHA_PADRAO })
            .expect(429);
        expect(bloqueada.body.message).toBe('muitas tentativas seguidas; aguarde um minuto e tente de novo');

        const log = await app
            .get(PrismaService)
            .logAuditoria.findFirst({ where: { acao: AcaoAuditoria.TENTATIVAS_EXCEDIDAS, usuarioEmail: 'julia@teste.dev' } });
        expect(log).not.toBeNull();
    });
});
