<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import Button from 'primevue/button'
import ProgressSpinner from 'primevue/progressspinner'
import { listarChamados } from '@/services/chamados'
import { useAuthStore } from '@/stores/auth'
import type { Chamado, FiltroAtribuicao, StatusChamado } from '@/types'
import { mensagemDeErro } from '@/utils/erros'
import AlertError from '@/components/AlertError.vue'
import ChamadoCard from '@/components/ChamadoCard.vue'
import ChamadosFiltros from '@/components/ChamadosFiltros.vue'
import StatusBadge from '@/components/StatusBadge.vue'

const auth = useAuthStore()

const chamados = ref<Chamado[]>([])
const carregando = ref(true)
const erro = ref('')
const filtro = ref<StatusChamado | null>(null)
const busca = ref('')
const atribuicao = ref<FiltroAtribuicao>()

const resumo = computed(() =>
  (
    [
      { status: 'ABERTO', rotulo: 'Abertos', icone: 'pi-envelope', cor: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300', borda: 'ring-sky-500' },
      { status: 'EM_ANDAMENTO', rotulo: 'Em andamento', icone: 'pi-hourglass', cor: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300', borda: 'ring-amber-500' },
      { status: 'RESOLVIDO', rotulo: 'Resolvidos', icone: 'pi-check-circle', cor: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300', borda: 'ring-emerald-500' },
      { status: 'FECHADO', rotulo: 'Fechados', icone: 'pi-box', cor: 'bg-surface-200 text-surface-700 dark:bg-surface-700 dark:text-surface-200', borda: 'ring-surface-500' },
    ] as const
  ).map((item) => ({ ...item, total: chamados.value.filter((c) => c.status === item.status).length })),
)

const filtrados = computed(() =>
  filtro.value ? chamados.value.filter((c) => c.status === filtro.value) : chamados.value,
)

function alternarFiltro(status: StatusChamado) {
  filtro.value = filtro.value === status ? null : status
}

async function carregar() {
  carregando.value = true
  erro.value = ''
  try {
    chamados.value = await listarChamados({ busca: busca.value, atribuicao: atribuicao.value })
  } catch (e) {
    erro.value = mensagemDeErro(e, 'não foi possível carregar os chamados')
  } finally {
    carregando.value = false
  }
}

let esperaBusca: ReturnType<typeof setTimeout> | undefined
watch(busca, () => {
  clearTimeout(esperaBusca)
  esperaBusca = setTimeout(carregar, 300)
})
watch(atribuicao, carregar, { immediate: true })
</script>

<template>
  <div class="flex flex-wrap items-end justify-between gap-4 mb-6">
    <div>
      <h1 class="text-2xl font-bold">{{ auth.ehEquipeSuporte ? 'Fila de atendimento' : 'Meus chamados' }}</h1>
      <p class="text-muted-color">{{ chamados.length }} chamado(s) no total</p>
    </div>
    <Button :as="RouterLink" :to="{ name: 'chamado-novo' }" rounded class="md:!hidden">
      <i class="pi pi-plus"></i> Novo chamado
    </Button>
  </div>

  <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
    <button
      v-for="item in resumo"
      :key="item.status"
      type="button"
      class="painel !p-4 flex items-center gap-3 text-left cursor-pointer transition hover:-translate-y-0.5 hover:shadow-md"
      :class="filtro === item.status ? `ring-2 ${item.borda}` : ''"
      @click="alternarFiltro(item.status)"
    >
      <span class="w-11 h-11 rounded-full flex items-center justify-center shrink-0" :class="item.cor">
        <i class="pi" :class="item.icone"></i>
      </span>
      <span>
        <span class="block text-2xl font-bold leading-none">{{ item.total }}</span>
        <span class="block text-sm text-muted-color">{{ item.rotulo }}</span>
      </span>
    </button>
  </div>

  <ChamadosFiltros v-model:busca="busca" v-model:atribuicao="atribuicao" :mostrar-atribuicao="auth.ehEquipeSuporte" />

  <div v-if="filtro" class="flex items-center gap-2 mb-4 text-sm">
    <span class="text-muted-color">Filtrando por</span>
    <StatusBadge :status="filtro" />
    <Button variant="link" size="small" @click="filtro = null">limpar</Button>
  </div>

  <div v-if="carregando" class="flex justify-center py-12">
    <ProgressSpinner style="width: 2.5rem; height: 2.5rem" stroke-width="4" />
  </div>
  <AlertError v-else-if="erro" :mensagem="erro" />
  <div v-else-if="filtrados.length === 0" class="painel text-center !py-12">
    <i class="pi pi-inbox !text-4xl text-muted-color"></i>
    <p class="text-muted-color mt-3">Nenhum chamado encontrado.</p>
  </div>
  <div v-else class="flex flex-col gap-3">
    <ChamadoCard v-for="chamado in filtrados" :key="chamado.id" :chamado="chamado" />
  </div>
</template>
