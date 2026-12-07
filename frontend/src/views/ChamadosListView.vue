<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import Button from 'primevue/button'
import Paginator, { type PageState } from 'primevue/paginator'
import ProgressSpinner from 'primevue/progressspinner'
import { listarCategorias } from '@/services/categorias'
import { listarChamados } from '@/services/chamados'
import { listarPrioridades } from '@/services/prioridades'
import { listarTipos } from '@/services/tipos'
import { useAuthStore } from '@/stores/auth'
import { useEventosStore } from '@/stores/eventos'
import type { Categoria, Chamado, FiltroAtribuicao, OrdemChamados, PaginaChamados, Prioridade, StatusChamado, TipoChamado } from '@/types'
import { mensagemDeErro } from '@/utils/erros'
import AlertError from '@/components/AlertError.vue'
import ChamadoCard from '@/components/ChamadoCard.vue'
import ChamadosFiltros from '@/components/ChamadosFiltros.vue'
import StatusBadge from '@/components/StatusBadge.vue'

const auth = useAuthStore()
const eventos = useEventosStore()

const chamados = ref<Chamado[]>([])
const total = ref(0)
const pagina = ref(1)
const tamanho = ref(20)
const porStatus = ref<PaginaChamados['porStatus']>({ ABERTO: 0, EM_ANDAMENTO: 0, RESOLVIDO: 0, FECHADO: 0 })
const carregando = ref(true)
const erro = ref('')
const filtro = ref<StatusChamado | null>(null)
const busca = ref('')
const atribuicao = ref<FiltroAtribuicao>()
const prioridadeIds = ref<number[]>([])
const tipoId = ref<number | null>(null)
const categoriaId = ref<number | null>(null)
const ordenar = ref<OrdemChamados>('RECENTES')
const prioridades = ref<Prioridade[]>([])
const tipos = ref<TipoChamado[]>([])
const categorias = ref<Categoria[]>([])

const resumo = computed(() =>
  (
    [
      { status: 'ABERTO', rotulo: 'Abertos', icone: 'pi-envelope', cor: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300', borda: 'ring-sky-500' },
      { status: 'EM_ANDAMENTO', rotulo: 'Em andamento', icone: 'pi-hourglass', cor: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300', borda: 'ring-amber-500' },
      { status: 'RESOLVIDO', rotulo: 'Resolvidos', icone: 'pi-check-circle', cor: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300', borda: 'ring-emerald-500' },
      { status: 'FECHADO', rotulo: 'Fechados', icone: 'pi-box', cor: 'bg-surface-200 text-surface-700 dark:bg-surface-700 dark:text-surface-200', borda: 'ring-surface-500' },
    ] as const
  ).map((item) => ({ ...item, total: porStatus.value[item.status] })),
)

const totalGeral = computed(() => Object.values(porStatus.value).reduce((soma, n) => soma + n, 0))

function alternarFiltro(status: StatusChamado) {
  filtro.value = filtro.value === status ? null : status
}

async function carregar(mostrarCarregando = true) {
  carregando.value = mostrarCarregando
  erro.value = ''
  try {
    const resposta = await listarChamados({
      pagina: pagina.value,
      tamanho: tamanho.value,
      status: filtro.value ?? undefined,
      busca: busca.value,
      atribuicao: atribuicao.value,
      prioridades: prioridadeIds.value.join(',') || undefined,
      tipoId: tipoId.value ?? undefined,
      categoriaId: categoriaId.value ?? undefined,
      ordenar: ordenar.value,
    })
    chamados.value = resposta.itens
    total.value = resposta.total
    porStatus.value = resposta.porStatus
  } catch (e) {
    erro.value = mensagemDeErro(e, 'não foi possível carregar os chamados')
  } finally {
    carregando.value = false
  }
}

function voltarAoInicio() {
  pagina.value = 1
  carregar()
}

function mudarPagina(evento: PageState) {
  pagina.value = evento.page + 1
  tamanho.value = evento.rows
  carregar()
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

let esperaBusca: ReturnType<typeof setTimeout> | undefined
watch(busca, () => {
  clearTimeout(esperaBusca)
  esperaBusca = setTimeout(voltarAoInicio, 300)
})
watch([filtro, atribuicao, prioridadeIds, tipoId, categoriaId, ordenar], voltarAoInicio, { immediate: true })
watch(() => eventos.ultimo, () => carregar(false))

onMounted(async () => {
  try {
    ;[prioridades.value, tipos.value, categorias.value] = await Promise.all([
      listarPrioridades(),
      listarTipos(),
      listarCategorias(),
    ])
  } catch {
    // Sem as listas o filtro só fica vazio; a fila continua funcionando.
  }
})
</script>

<template>
  <div class="flex flex-wrap items-end justify-between gap-4 mb-6">
    <div>
      <h1 class="text-2xl font-bold">{{ auth.ehEquipeSuporte ? 'Fila de atendimento' : 'Meus chamados' }}</h1>
      <p class="text-muted-color">{{ totalGeral }} chamado(s) no total</p>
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

  <ChamadosFiltros
    v-model:busca="busca"
    v-model:atribuicao="atribuicao"
    v-model:prioridade-ids="prioridadeIds"
    v-model:tipo-id="tipoId"
    v-model:categoria-id="categoriaId"
    v-model:ordenar="ordenar"
    :mostrar-atribuicao="auth.ehEquipeSuporte"
    :prioridades="prioridades"
    :tipos="tipos"
    :categorias="categorias"
  />

  <div v-if="filtro" class="flex items-center gap-2 mb-4 text-sm">
    <span class="text-muted-color">Filtrando por</span>
    <StatusBadge :status="filtro" />
    <Button variant="link" size="small" @click="filtro = null">limpar</Button>
  </div>

  <div v-if="carregando && chamados.length === 0" class="flex justify-center py-12">
    <ProgressSpinner style="width: 2.5rem; height: 2.5rem" stroke-width="4" />
  </div>
  <AlertError v-else-if="erro" :mensagem="erro" />
  <div v-else-if="chamados.length === 0" class="painel text-center !py-12">
    <i class="pi pi-inbox !text-4xl text-muted-color"></i>
    <p class="text-muted-color mt-3">Nenhum chamado encontrado.</p>
  </div>
  <template v-else>
    <div class="flex flex-col gap-3 transition-opacity" :class="{ 'opacity-50': carregando }">
      <ChamadoCard v-for="chamado in chamados" :key="chamado.id" :chamado="chamado" />
    </div>
    <Paginator
      v-if="total > 10"
      :rows="tamanho"
      :total-records="total"
      :first="(pagina - 1) * tamanho"
      :rows-per-page-options="[10, 20, 50]"
      template="FirstPageLink PrevPageLink PageLinks NextPageLink LastPageLink RowsPerPageDropdown CurrentPageReport"
      current-page-report-template="{first}–{last} de {totalRecords}"
      class="mt-4 !bg-transparent"
      @page="mudarPagina"
    />
  </template>
</template>
