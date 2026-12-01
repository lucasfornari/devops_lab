<script setup lang="ts">
import { atualizarTipo, criarTipo, excluirTipo, listarTipos } from '@/services/tipos'
import CadastroVisualAdmin from '@/components/admin/CadastroVisualAdmin.vue'
</script>

<template>
  <CadastroVisualAdmin
    singular="Tipo"
    aviso-exclusao="Os chamados desse tipo ficarão sem tipo."
    icone-padrao="pi-circle"
    :servico="{ listar: listarTipos, criar: criarTipo, atualizar: atualizarTipo, excluir: excluirTipo }"
  />
</template>
