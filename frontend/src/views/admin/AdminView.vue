<script setup lang="ts">
import { RouterLink, RouterView } from 'vue-router'

const abas = [
  { nome: 'admin-dashboard', rotulo: 'Dashboard', icone: 'pi-chart-bar' },
  { nome: 'admin-categorias', rotulo: 'Categorias', icone: 'pi-tags' },
  { nome: 'admin-prioridades', rotulo: 'Prioridades', icone: 'pi-flag' },
  { nome: 'admin-tipos', rotulo: 'Tipos', icone: 'pi-th-large' },
  { nome: 'admin-usuarios', rotulo: 'Usuários', icone: 'pi-users' },
  { nome: 'admin-auditoria', rotulo: 'Auditoria', icone: 'pi-history' },
] as const
</script>

<template>
  <div class="flex items-center gap-4 mb-6">
    <span class="w-12 h-12 rounded-full bg-highlight flex items-center justify-center">
      <i class="pi pi-cog !text-xl"></i>
    </span>
    <div>
      <h1 class="text-2xl font-bold">Administração</h1>
      <p class="text-sm text-muted-color">Indicadores, personalização, usuários e auditoria</p>
    </div>
  </div>

  <nav class="flex gap-1 mb-6 overflow-x-auto overflow-y-hidden border-b border-surface-200 dark:border-surface-700">
    <RouterLink
      v-for="aba in abas"
      :key="aba.nome"
      :to="{ name: aba.nome }"
      class="flex items-center gap-2 px-4 py-3 -mb-px whitespace-nowrap border-b-2 border-transparent text-muted-color font-medium transition-colors hover:text-color"
      active-class="!border-primary !text-primary"
    >
      <i class="pi" :class="aba.icone"></i>{{ aba.rotulo }}
    </RouterLink>
  </nav>

  <RouterView />
</template>
