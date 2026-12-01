<script setup lang="ts">
import Tag from 'primevue/tag'
import type { PrioridadeChamado } from '@/types'
import { ROTULOS_PRIORIDADE, SEVERIDADE_PRIORIDADE } from '@/utils/rotulos'

defineProps<{ prioridade: PrioridadeChamado }>()
</script>

<template>
  <Tag :severity="SEVERIDADE_PRIORIDADE[prioridade]" rounded>
    <span class="flex items-center gap-1"><i class="pi pi-flag-fill !text-xs"></i>{{ ROTULOS_PRIORIDADE[prioridade] }}</span>
  </Tag>
</template>
