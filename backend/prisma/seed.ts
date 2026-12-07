import { Papel, PrismaClient } from '@prisma/client';

import {
    gerarHashSenha,
    senhaTemTamanhoValido,
    TAMANHO_MAXIMO_SENHA,
    TAMANHO_MINIMO_SENHA,
} from '../src/shared/seguranca/senha';

const prisma = new PrismaClient();

const COR_PADRAO = '#64748b';

const categoriasPadrao = [
    { nome: 'Hardware', cor: '#f59e0b', icone: 'pi-desktop' },
    { nome: 'Software', cor: '#6366f1', icone: 'pi-code' },
    { nome: 'Rede', cor: '#06b6d4', icone: 'pi-wifi' },
    { nome: 'Acesso', cor: '#ec4899', icone: 'pi-key' },
];

const prioridadesPadrao = [
    { nome: 'Baixa', cor: '#64748b', nivel: 1, padrao: false },
    { nome: 'Média', cor: '#0ea5e9', nivel: 2, padrao: true },
    { nome: 'Alta', cor: '#f97316', nivel: 3, padrao: false },
    { nome: 'Urgente', cor: '#ef4444', nivel: 4, padrao: false },
];

const tiposPadrao = [
    { nome: 'Incidente', cor: '#ef4444', icone: 'pi-exclamation-triangle' },
    { nome: 'Requisição', cor: '#0ea5e9', icone: 'pi-inbox' },
    { nome: 'Dúvida', cor: '#8b5cf6', icone: 'pi-question-circle' },
    { nome: 'Melhoria', cor: '#10b981', icone: 'pi-lightbulb' },
];

async function popularBanco(): Promise<void> {
    // update vazio: o seed roda a cada boot e não pode desfazer o que o admin personalizou.
    for (const categoria of categoriasPadrao) {
        await prisma.categoria.upsert({ where: { nome: categoria.nome }, update: {}, create: categoria });
        await prisma.categoria.updateMany({
            where: { nome: categoria.nome, cor: COR_PADRAO, icone: 'pi-tag' },
            data: { cor: categoria.cor, icone: categoria.icone },
        });
    }
    if ((await prisma.prioridade.count()) === 0) {
        await prisma.prioridade.createMany({ data: prioridadesPadrao });
    }
    if ((await prisma.tipoChamado.count()) === 0) {
        await prisma.tipoChamado.createMany({ data: tiposPadrao });
    }

    const email = process.env.ADMIN_EMAIL;
    const senha = process.env.ADMIN_SENHA;
    if (!email || !senha) {
        console.log('seed: ADMIN_EMAIL/ADMIN_SENHA não definidos, admin não criado');
        return;
    }
    if (!senhaTemTamanhoValido(senha)) {
        console.error(
            `seed: ADMIN_SENHA deve ter entre ${TAMANHO_MINIMO_SENHA} e ${TAMANHO_MAXIMO_SENHA} caracteres, admin não criado`,
        );
        return;
    }

    await prisma.usuario.upsert({
        where: { email },
        update: {},
        create: {
            nome: 'Administrador',
            email,
            senhaHash: await gerarHashSenha(senha),
            papel: Papel.ADMIN,
        },
    });
    console.log(`seed: admin ${email} pronto`);
}

popularBanco()
    .catch((erro) => {
        console.error(erro);
        process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
