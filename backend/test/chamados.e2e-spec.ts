import { NestExpressApplication } from '@nestjs/platform-express';
import { Papel, StatusChamado } from '@prisma/client';
import request from 'supertest';

import { PrismaService } from '../src/shared/prisma/prisma.service';
import { criarAplicacao, criarUsuario, fazerLogin, garantirPrioridadePadrao } from './utilitarios';

// Regras de escopo por papel: USUARIO só enxerga os próprios chamados; AGENTE/ADMIN atendem todos.
describe('Chamados (e2e)', () => {
    let app: NestExpressApplication;
    let tokenCarla: string;
    let tokenDiego: string;
    let tokenAgente: string;
    let idAgente: number;

    beforeAll(async () => {
        app = await criarAplicacao();
        await garantirPrioridadePadrao(app);

        await criarUsuario(app, 'carla@teste.dev', Papel.USUARIO);
        await criarUsuario(app, 'diego@teste.dev', Papel.USUARIO);
        idAgente = (await criarUsuario(app, 'agente@teste.dev', Papel.AGENTE)).id;

        tokenCarla = await fazerLogin(app, 'carla@teste.dev');
        tokenDiego = await fazerLogin(app, 'diego@teste.dev');
        tokenAgente = await fazerLogin(app, 'agente@teste.dev');
    });

    afterAll(() => app.close());

    function abrirChamado(token: string, titulo: string) {
        return request(app.getHttpServer())
            .post('/api/chamados')
            .set('Authorization', `Bearer ${token}`)
            .send({ titulo, descricao: 'Descrição do problema' })
            .expect(201);
    }

    it('abre um chamado com status ABERTO e a prioridade padrão', async () => {
        const resposta = await abrirChamado(tokenCarla, 'Impressora sem tinta');

        expect(resposta.body).toMatchObject({
            titulo: 'Impressora sem tinta',
            status: StatusChamado.ABERTO,
            prioridade: { nome: 'Média' },
            solicitante: { email: 'carla@teste.dev' },
        });
    });

    it('rejeita chamado sem título (400)', () => {
        return request(app.getHttpServer())
            .post('/api/chamados')
            .set('Authorization', `Bearer ${tokenCarla}`)
            .send({ descricao: 'sem título' })
            .expect(400);
    });

    it('USUARIO lista só os próprios chamados', async () => {
        await abrirChamado(tokenDiego, 'Chamado do Diego');

        const resposta = await request(app.getHttpServer())
            .get('/api/chamados')
            .set('Authorization', `Bearer ${tokenCarla}`)
            .expect(200);

        const solicitantes = resposta.body.itens.map((item: { solicitante: { email: string } }) => item.solicitante.email);
        expect(solicitantes.length).toBeGreaterThan(0);
        expect(new Set(solicitantes)).toEqual(new Set(['carla@teste.dev']));
    });

    it('USUARIO recebe 404 ao abrir o chamado de outra pessoa', async () => {
        const chamadoDoDiego = await abrirChamado(tokenDiego, 'Senha bloqueada');

        await request(app.getHttpServer())
            .get(`/api/chamados/${chamadoDoDiego.body.id}`)
            .set('Authorization', `Bearer ${tokenCarla}`)
            .expect(404);
    });

    it('AGENTE lista os chamados de todos', async () => {
        const resposta = await request(app.getHttpServer())
            .get('/api/chamados')
            .set('Authorization', `Bearer ${tokenAgente}`)
            .expect(200);

        const solicitantes = resposta.body.itens.map((item: { solicitante: { email: string } }) => item.solicitante.email);
        expect(solicitantes).toEqual(expect.arrayContaining(['carla@teste.dev', 'diego@teste.dev']));
    });

    it('USUARIO não escolhe a prioridade; o agente define depois', async () => {
        const urgente = await app
            .get(PrismaService)
            .prioridade.upsert({ where: { nome: 'Urgente' }, update: {}, create: { nome: 'Urgente', nivel: 4 } });

        await request(app.getHttpServer())
            .post('/api/chamados')
            .set('Authorization', `Bearer ${tokenCarla}`)
            .send({ titulo: 'Quero ser atendida primeiro', descricao: 'Urgente!', prioridadeId: urgente.id })
            .expect(403);

        const chamado = await abrirChamado(tokenCarla, 'Planilha travando');
        expect(chamado.body.prioridade.nome).toBe('Média');

        const atualizado = await request(app.getHttpServer())
            .patch(`/api/chamados/${chamado.body.id}`)
            .set('Authorization', `Bearer ${tokenAgente}`)
            .send({ prioridadeId: urgente.id })
            .expect(200);
        expect(atualizado.body.prioridade.nome).toBe('Urgente');
    });

    it('USUARIO não pode mudar o status (403)', async () => {
        const chamado = await abrirChamado(tokenCarla, 'Mouse quebrado');

        await request(app.getHttpServer())
            .patch(`/api/chamados/${chamado.body.id}/status`)
            .set('Authorization', `Bearer ${tokenCarla}`)
            .send({ status: StatusChamado.RESOLVIDO })
            .expect(403);
    });

    it('fluxo de atendimento: agente assume, comenta e resolve', async () => {
        const chamado = await abrirChamado(tokenCarla, 'Sem acesso à rede');
        const id = chamado.body.id;

        await request(app.getHttpServer())
            .patch(`/api/chamados/${id}/responsavel`)
            .set('Authorization', `Bearer ${tokenAgente}`)
            .send({ responsavelId: idAgente })
            .expect(200);

        await request(app.getHttpServer())
            .post(`/api/chamados/${id}/comentarios`)
            .set('Authorization', `Bearer ${tokenAgente}`)
            .send({ mensagem: 'Reiniciei o roteador, pode testar?' })
            .expect(201);

        const resolvido = await request(app.getHttpServer())
            .patch(`/api/chamados/${id}/status`)
            .set('Authorization', `Bearer ${tokenAgente}`)
            .send({ status: StatusChamado.RESOLVIDO })
            .expect(200);

        expect(resolvido.body.status).toBe(StatusChamado.RESOLVIDO);
        expect(resolvido.body.resolvidoEm).not.toBeNull();

        const detalhe = await request(app.getHttpServer())
            .get(`/api/chamados/${id}`)
            .set('Authorization', `Bearer ${tokenCarla}`)
            .expect(200);

        expect(detalhe.body.responsavel.email).toBe('agente@teste.dev');
        expect(detalhe.body.comentarios).toHaveLength(1);
    });
});
