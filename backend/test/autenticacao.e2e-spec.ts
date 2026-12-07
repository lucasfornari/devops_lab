import { JwtService } from '@nestjs/jwt';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Papel } from '@prisma/client';
import request from 'supertest';

import { criarAplicacao, criarUsuario, fazerLogin, SENHA_PADRAO } from './utilitarios';

// Mesmo roteiro do laboratório da aula de JWT: sem token, token válido, token alterado e token expirado.
describe('Autenticação (e2e)', () => {
    let app: NestExpressApplication;

    beforeAll(async () => {
        app = await criarAplicacao();
        await criarUsuario(app, 'ana@teste.dev', Papel.USUARIO);
    });

    afterAll(() => app.close());

    it('GET /api/health é público', () => {
        return request(app.getHttpServer()).get('/api/health').expect(200, { status: 'ok' });
    });

    it('GET /api/auth/me sem token responde 401', () => {
        return request(app.getHttpServer()).get('/api/auth/me').expect(401);
    });

    it('POST /api/auth/login com senha errada responde 401', () => {
        return request(app.getHttpServer())
            .post('/api/auth/login')
            .send({ email: 'ana@teste.dev', senha: 'senha-errada' })
            .expect(401);
    });

    it('POST /api/auth/login devolve o token e GET /api/auth/me responde 200 com ele', async () => {
        const token = await fazerLogin(app, 'ana@teste.dev');

        const resposta = await request(app.getHttpServer())
            .get('/api/auth/me')
            .set('Authorization', `Bearer ${token}`)
            .expect(200);

        expect(resposta.body).toMatchObject({ email: 'ana@teste.dev', papel: Papel.USUARIO });
        expect(resposta.body).not.toHaveProperty('senhaHash');
    });

    it('token com um caractere alterado responde 401', async () => {
        const token = await fazerLogin(app, 'ana@teste.dev');
        const ultimo = token.at(-1) === 'a' ? 'b' : 'a';
        const tokenAlterado = token.slice(0, -1) + ultimo;

        await request(app.getHttpServer())
            .get('/api/auth/me')
            .set('Authorization', `Bearer ${tokenAlterado}`)
            .expect(401);
    });

    it('token expirado responde 401', async () => {
        const usuario = await criarUsuario(app, 'expirado@teste.dev', Papel.USUARIO);
        const tokenExpirado = app.get(JwtService).sign({ id: usuario.id }, { expiresIn: -60 });

        await request(app.getHttpServer())
            .get('/api/auth/me')
            .set('Authorization', `Bearer ${tokenExpirado}`)
            .expect(401);
    });

    it('POST /api/auth/registrar sempre cria papel USUARIO', async () => {
        const resposta = await request(app.getHttpServer())
            .post('/api/auth/registrar')
            .send({ nome: 'Bruno', email: 'bruno@teste.dev', senha: SENHA_PADRAO, papel: Papel.ADMIN })
            .expect(400);

        expect(resposta.body.status).toBe('error');

        const registro = await request(app.getHttpServer())
            .post('/api/auth/registrar')
            .send({ nome: 'Bruno', email: 'bruno@teste.dev', senha: SENHA_PADRAO })
            .expect(201);

        expect(registro.body.accessToken).toEqual(expect.any(String));
        expect(registro.body.usuario.papel).toBe(Papel.USUARIO);
    });

    it('USUARIO não acessa rota de ADMIN (403)', async () => {
        const token = await fazerLogin(app, 'ana@teste.dev');
        await request(app.getHttpServer()).get('/api/usuarios').set('Authorization', `Bearer ${token}`).expect(403);
    });
});
