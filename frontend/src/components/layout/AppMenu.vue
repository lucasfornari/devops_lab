<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

interface ItemMenu {
  rotulo: string
  icone: string
  rota: RouteLocationRaw
}

const auth = useAuthStore()

const secoes = computed(() => {
  const lista: { titulo: string; itens: ItemMenu[] }[] = [
    {
      titulo: 'Chamados',
      itens: [
        {
          rotulo: auth.ehEquipeSuporte ? 'Fila de atendimento' : 'Meus chamados',
          icone: 'pi pi-inbox',
          rota: { name: 'chamados' },
        },
        { rotulo: 'Novo chamado', icone: 'pi pi-plus-circle', rota: { name: 'chamado-novo' } },
      ],
    },
  ]
  if (auth.ehAdmin) {
    lista.push({
      titulo: 'Administração',
      itens: [
        { rotulo: 'Dashboard', icone: 'pi pi-chart-bar', rota: { name: 'admin-dashboard' } },
        { rotulo: 'Categorias', icone: 'pi pi-tags', rota: { name: 'admin-categorias' } },
        { rotulo: 'Prioridades', icone: 'pi pi-flag', rota: { name: 'admin-prioridades' } },
        { rotulo: 'Tipos de chamado', icone: 'pi pi-th-large', rota: { name: 'admin-tipos' } },
        { rotulo: 'Usuários', icone: 'pi pi-users', rota: { name: 'admin-usuarios' } },
        { rotulo: 'Auditoria', icone: 'pi pi-history', rota: { name: 'admin-auditoria' } },
      ],
    })
  }
  return lista
})
</script>

<template>
  <nav class="flex flex-col gap-6">
    <div v-for="secao in secoes" :key="secao.titulo">
      <span class="block px-3 mb-2 text-xs font-semibold uppercase tracking-wider text-muted-color">
        {{ secao.titulo }}
      </span>
      <ul class="flex flex-col gap-1">
        <li v-for="item in secao.itens" :key="item.rotulo">
          <RouterLink
            :to="item.rota"
            class="flex items-center gap-3 px-3 py-2.5 rounded-lg text-color hover:bg-emphasis transition-colors"
            exact-active-class="!bg-highlight font-semibold"
          >
            <i :class="item.icone"></i>
            <span>{{ item.rotulo }}</span>
          </RouterLink>
        </li>
      </ul>
    </div>
  </nav>
</template>
