<script setup lang="ts">
import { atualizarCategoria, criarCategoria, excluirCategoria, listarCategorias } from '@/services/categorias'
import CadastroVisualAdmin from '@/components/admin/CadastroVisualAdmin.vue'
</script>

<template>
  <CadastroVisualAdmin
    singular="Categoria"
    aviso-exclusao="Os chamados dela ficarão sem categoria."
    icone-padrao="pi-tag"
    :servico="{ listar: listarCategorias, criar: criarCategoria, atualizar: atualizarCategoria, excluir: excluirCategoria }"
  />
</template>
