-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AcaoAuditoria" ADD VALUE 'LOGOUT';
ALTER TYPE "AcaoAuditoria" ADD VALUE 'TENTATIVAS_EXCEDIDAS';

-- AlterTable
ALTER TABLE "usuarios" ADD COLUMN     "sessao_valida_desde" TIMESTAMP(3);
