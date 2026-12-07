import { get, IncomingMessage } from 'node:http';
import { AddressInfo } from 'node:net';

import { NestExpressApplication } from '@nestjs/platform-express';
import { Papel } from '@prisma/client';
import request from 'supertest';

import { criarAplicacao, criarUsuario, fazerLogin, garantirPrioridadePadrao } from './utilitarios';

interface Evento {
    tipo: string;
    chamadoId: number;
    titulo: string;
}

// Abre o stream SSE como o navegador faria e devolve os eventos "chamado" que chegarem.
async function abrirStream(app: NestExpressApplication, token: string) {
    const porta = (app.getHttpServer().address() as AddressInfo).port;
    const recebidos: Evento[] = [];

    const resposta = await new Promise<IncomingMessage>((resolve) => {
        get({ port: porta, path: '/api/eventos', headers: { Authorization: `Bearer ${token}` } }, resolve);
    });

    let pendente = '';
    resposta.setEncoding('utf8');
    resposta.on('data', (pedaco: string) => {
        pendente += pedaco;
        const blocos = pendente.split('\n\n');
        pendente = blocos.pop() ?? '';
        for (const bloco of blocos) {
            const linhas = bloco.split('\n');
            const tipo = linhas.find((linha) => linha.startsWith('event: '))?.slice(7);
            const dados = linhas.find((linha) => linha.startsWith('data: '))?.slice(6);
            if (tipo === 'chamado' && dados) recebidos.push(JSON.parse(dados));
        }
    });

    return { resposta, recebidos, fechar: () => resposta.destroy() };
}

async function esperarAte(condicao: () => boolean, limiteMs = 3000) {
    const inicio = Date.now();
    while (!condicao()) {
        if (Date.now() - inicio > limiteMs) throw new Error('evento não chegou a tempo');
        await new Promise((resolve) => setTimeout(resolve, 50));
    }
}

// Duas instâncias da API no mesmo banco simulam duas réplicas (pods) do backend no Kubernetes.
describe('Eventos em tempo real (e2e)', () => {
    let replicaA: NestExpressApplication;
    let replicaB: NestExpressApplication;
    let tokenElisa: string;
    let tokenFabio: string;
    let tokenAgente: string;

    beforeAll(async () => {
        replicaA = await criarAplicacao();
        replicaB = await criarAplicacao();
        await replicaA.listen(0);
        await replicaB.listen(0);

        await garantirPrioridadePadrao(replicaA);
        await criarUsuario(replicaA, 'elisa@teste.dev', Papel.USUARIO);
        await criarUsuario(replicaA, 'fabio@teste.dev', Papel.USUARIO);
        await criarUsuario(replicaA, 'atendente@teste.dev', Papel.AGENTE);
        tokenElisa = await fazerLogin(replicaA, 'elisa@teste.dev');
        tokenFabio = await fazerLogin(replicaA, 'fabio@teste.dev');
        tokenAgente = await fazerLogin(replicaA, 'atendente@teste.dev');
    });

    afterAll(async () => {
        await replicaA.close();
        await replicaB.close();
    });

    it('stream sem token responde 401', () => {
        return request(replicaA.getHttpServer()).get('/api/eventos').expect(401);
    });

    it('evento criado na réplica B chega a quem está conectado na réplica A', async () => {
        const agente = await abrirStream(replicaA, tokenAgente);
        expect(agente.resposta.statusCode).toBe(200);
        expect(agente.resposta.headers['content-type']).toContain('text/event-stream');

        const criado = await request(replicaB.getHttpServer())
            .post('/api/chamados')
            .set('Authorization', `Bearer ${tokenElisa}`)
            .send({ titulo: 'Monitor piscando', descricao: 'Desde ontem' })
            .expect(201);

        await esperarAte(() => agente.recebidos.length > 0);
        expect(agente.recebidos[0]).toMatchObject({
            tipo: 'CHAMADO_CRIADO',
            chamadoId: criado.body.id,
            titulo: 'Monitor piscando',
        });
        agente.fechar();
    });

    it('USUARIO só recebe eventos dos próprios chamados', async () => {
        const elisa = await abrirStream(replicaA, tokenElisa);
        const fabio = await abrirStream(replicaA, tokenFabio);

        const criado = await request(replicaB.getHttpServer())
            .post('/api/chamados')
            .set('Authorization', `Bearer ${tokenElisa}`)
            .send({ titulo: 'Teclado sem acento', descricao: 'Layout errado' })
            .expect(201);

        await request(replicaB.getHttpServer())
            .post(`/api/chamados/${criado.body.id}/comentarios`)
            .set('Authorization', `Bearer ${tokenAgente}`)
            .send({ mensagem: 'Vou ajustar o layout.' })
            .expect(201);

        await esperarAte(() => elisa.recebidos.length >= 2);
        expect(elisa.recebidos.map((evento) => evento.tipo)).toEqual(['CHAMADO_CRIADO', 'COMENTARIO_ADICIONADO']);
        expect(fabio.recebidos).toEqual([]);

        elisa.fechar();
        fabio.fechar();
    });
});
