-- Prioridade deixa de ser enum e vira tabela configurável pelo admin.
-- Os chamados existentes são convertidos antes de remover a coluna antiga.

-- CreateTable
CREATE TABLE "prioridades" (
    "id" SERIAL NOT NULL,
    "nome" TEXT NOT NULL,
    "cor" TEXT NOT NULL DEFAULT '#64748b',
    "nivel" INTEGER NOT NULL DEFAULT 1,
    "padrao" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "prioridades_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "prioridades_nome_key" ON "prioridades"("nome");

INSERT INTO "prioridades" ("nome", "cor", "nivel", "padrao") VALUES
    ('Baixa', '#64748b', 1, false),
    ('Média', '#0ea5e9', 2, true),
    ('Alta', '#f97316', 3, false),
    ('Urgente', '#ef4444', 4, false);

-- AlterTable
ALTER TABLE "chamados" ADD COLUMN "prioridade_id" INTEGER;

UPDATE "chamados" c SET "prioridade_id" = p."id"
FROM "prioridades" p
WHERE p."nome" = CASE c."prioridade"
    WHEN 'BAIXA' THEN 'Baixa'
    WHEN 'MEDIA' THEN 'Média'
    WHEN 'ALTA' THEN 'Alta'
END;

ALTER TABLE "chamados" ALTER COLUMN "prioridade_id" SET NOT NULL;
ALTER TABLE "chamados" DROP COLUMN "prioridade";

-- DropEnum
DROP TYPE "PrioridadeChamado";

-- CreateTable
CREATE TABLE "tipos_chamado" (
    "id" SERIAL NOT NULL,
    "nome" TEXT NOT NULL,
    "cor" TEXT NOT NULL DEFAULT '#64748b',
    "icone" TEXT NOT NULL DEFAULT 'pi-circle',

    CONSTRAINT "tipos_chamado_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "tipos_chamado_nome_key" ON "tipos_chamado"("nome");

-- AlterTable
ALTER TABLE "chamados" ADD COLUMN "tipo_id" INTEGER,
ADD COLUMN "resolvido_em" TIMESTAMP(3);

UPDATE "chamados" SET "resolvido_em" = "atualizado_em" WHERE "status" IN ('RESOLVIDO', 'FECHADO');

-- AlterTable
ALTER TABLE "categorias" ADD COLUMN "cor" TEXT NOT NULL DEFAULT '#64748b',
ADD COLUMN "icone" TEXT NOT NULL DEFAULT 'pi-tag';

-- AddForeignKey
ALTER TABLE "chamados" ADD CONSTRAINT "chamados_prioridade_id_fkey" FOREIGN KEY ("prioridade_id") REFERENCES "prioridades"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chamados" ADD CONSTRAINT "chamados_tipo_id_fkey" FOREIGN KEY ("tipo_id") REFERENCES "tipos_chamado"("id") ON DELETE SET NULL ON UPDATE CASCADE;
