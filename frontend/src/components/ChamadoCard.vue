<script setup lang="ts">
import { RouterLink } from 'vue-router'
import type { Chamado } from '@/types'
import EtiquetaCor from '@/components/EtiquetaCor.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import PriorityBadge from '@/components/PriorityBadge.vue'

defineProps<{ chamado: Chamado }>()
</script>

<template>
  <RouterLink
    :to="{ name: 'chamado-detalhe', params: { id: chamado.id } }"
    class="painel !p-0 flex overflow-hidden text-color transition hover:-translate-y-0.5 hover:shadow-md"
  >
    <div class="w-1.5 shrink-0" :style="{ backgroundColor: chamado.prioridade.cor }"></div>
    <div class="flex-1 min-w-0 px-5 py-4">
      <div class="flex flex-col sm:flex-row sm:justify-between gap-2">
        <div class="min-w-0">
          <span class="text-sm font-semibold text-muted-color">#{{ chamado.id }}</span>
          <h2 class="font-semibold truncate">{{ chamado.titulo }}</h2>
        </div>
        <div class="flex flex-wrap items-center gap-1 shrink-0 sm:self-start">
          <EtiquetaCor v-if="chamado.tipo" :nome="chamado.tipo.nome" :cor="chamado.tipo.cor" :icone="chamado.tipo.icone" />
          <PriorityBadge :prioridade="chamado.prioridade" />
          <StatusBadge :status="chamado.status" />
        </div>
      </div>
      <div class="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-sm text-muted-color">
        <span><i class="pi pi-user !text-xs mr-1"></i>{{ chamado.solicitante.nome }}</span>
        <span v-if="chamado.responsavel"><i class="pi pi-wrench !text-xs mr-1"></i>{{ chamado.responsavel.nome }}</span>
        <span>
          <i class="pi !text-xs mr-1" :class="chamado.categoria?.icone ?? 'pi-tag'" :style="{ color: chamado.categoria?.cor }"></i>{{ chamado.categoria?.nome ?? 'Sem categoria' }}
        </span>
        <span><i class="pi pi-calendar !text-xs mr-1"></i>{{ new Date(chamado.criadoEm).toLocaleDateString('pt-BR') }}</span>
      </div>
    </div>
  </RouterLink>
</template>
