import { execSync } from 'node:child_process';

import { PrismaClient } from '@prisma/client';

import './variaveis-de-ambiente';

// Roda uma vez antes de todos os testes: aplica as migrations e esvazia as tabelas.
export default async function prepararBanco(): Promise<void> {
    const nomeDoBanco = new URL(process.env.DATABASE_URL as string).pathname.slice(1);
    if (!nomeDoBanco.endsWith('_teste')) {
        throw new Error(`os testes e2e apagam os dados; use um banco terminado em "_teste" (recebido: "${nomeDoBanco}")`);
    }

    execSync('npx prisma migrate deploy', { stdio: 'inherit', env: process.env });

    const prisma = new PrismaClient();
    const tabelas = await prisma.$queryRaw<{ tablename: string }[]>`
        SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
    const lista = tabelas.map(({ tablename }) => `"${tablename}"`).join(', ');
    await prisma.$executeRawUnsafe(`TRUNCATE ${lista} RESTART IDENTITY CASCADE`);
    await prisma.$disconnect();
}
