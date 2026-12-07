<script setup lang="ts">
import type { Prioridade } from '@/types'
import EtiquetaCor from '@/components/EtiquetaCor.vue'

defineProps<{ prioridade: Prioridade }>()
</script>

<template>
  <EtiquetaCor :nome="prioridade.nome" :cor="prioridade.cor" icone="pi-flag-fill" />
</template>
