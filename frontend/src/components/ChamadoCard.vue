<script setup lang="ts">
import { RouterLink } from 'vue-router'
import type { Chamado, PrioridadeChamado } from '@/types'
import StatusBadge from '@/components/StatusBadge.vue'
import PriorityBadge from '@/components/PriorityBadge.vue'

defineProps<{ chamado: Chamado }>()

const coresPrioridade: Record<PrioridadeChamado, string> = {
  BAIXA: 'bg-surface-400',
  MEDIA: 'bg-sky-500',
  ALTA: 'bg-red-500',
}
</script>

<template>
  <RouterLink
    :to="{ name: 'chamado-detalhe', params: { id: chamado.id } }"
    class="painel !p-0 flex overflow-hidden text-color transition hover:-translate-y-0.5 hover:shadow-md"
  >
    <div class="w-1.5 shrink-0" :class="coresPrioridade[chamado.prioridade]"></div>
    <div class="flex-1 min-w-0 px-5 py-4">
      <div class="flex flex-col sm:flex-row sm:justify-between gap-2">
        <div class="min-w-0">
          <span class="text-sm font-semibold text-muted-color">#{{ chamado.id }}</span>
          <h2 class="font-semibold truncate">{{ chamado.titulo }}</h2>
        </div>
        <div class="flex gap-1 shrink-0 sm:self-start">
          <StatusBadge :status="chamado.status" />
          <PriorityBadge :prioridade="chamado.prioridade" />
        </div>
      </div>
      <div class="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-sm text-muted-color">
        <span><i class="pi pi-user !text-xs mr-1"></i>{{ chamado.solicitante.nome }}</span>
        <span v-if="chamado.responsavel"><i class="pi pi-wrench !text-xs mr-1"></i>{{ chamado.responsavel.nome }}</span>
        <span><i class="pi pi-tag !text-xs mr-1"></i>{{ chamado.categoria?.nome ?? 'Sem categoria' }}</span>
        <span><i class="pi pi-calendar !text-xs mr-1"></i>{{ new Date(chamado.criadoEm).toLocaleDateString('pt-BR') }}</span>
      </div>
    </div>
  </RouterLink>
</template>
