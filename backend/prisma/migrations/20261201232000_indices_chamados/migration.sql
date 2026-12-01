-- CreateIndex
CREATE INDEX "chamados_criado_em_idx" ON "chamados"("criado_em");

-- CreateIndex
CREATE INDEX "chamados_status_idx" ON "chamados"("status");

-- CreateIndex
CREATE INDEX "chamados_solicitante_id_idx" ON "chamados"("solicitante_id");

-- CreateIndex
CREATE INDEX "chamados_responsavel_id_idx" ON "chamados"("responsavel_id");

-- CreateIndex
CREATE INDEX "chamados_prioridade_id_idx" ON "chamados"("prioridade_id");

