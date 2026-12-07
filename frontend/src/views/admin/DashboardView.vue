<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import Button from 'primevue/button'
import Chart from 'primevue/chart'
import Column from 'primevue/column'
import DataTable from 'primevue/datatable'
import ProgressBar from 'primevue/progressbar'
import SelectButton from 'primevue/selectbutton'
import Skeleton from 'primevue/skeleton'
import { consultarDashboard } from '@/services/dashboard'
import type { Dashboard, ItemGrafico, StatusChamado } from '@/types'
import { mensagemDeErro } from '@/utils/erros'
import { ROTULOS_STATUS } from '@/utils/rotulos'
import AlertError from '@/components/AlertError.vue'
import PriorityBadge from '@/components/PriorityBadge.vue'
import StatusBadge from '@/components/StatusBadge.vue'

const CORES_STATUS: Record<StatusChamado, string> = {
  ABERTO: '#0ea5e9',
  EM_ANDAMENTO: '#f59e0b',
  RESOLVIDO: '#10b981',
  FECHADO: '#64748b',
}

const dados = ref<Dashboard | null>(null)
const carregando = ref(true)
const erro = ref('')
const dias = ref(30)
const opcoesPeriodo = [
  { valor: 7, rotulo: '7 dias' },
  { valor: 30, rotulo: '30 dias' },
  { valor: 90, rotulo: '90 dias' },
]

async function carregar() {
  carregando.value = true
  erro.value = ''
  try {
    dados.value = await consultarDashboard(dias.value)
  } catch (e) {
    erro.value = mensagemDeErro(e, 'não foi possível carregar o dashboard')
  } finally {
    carregando.value = false
  }
}

watch(dias, carregar)
onMounted(carregar)

function corDoTema(variavel: string, reserva: string) {
  return getComputedStyle(document.documentElement).getPropertyValue(variavel).trim() || reserva
}

const tema = computed(() => {
  void dados.value
  return {
    texto: corDoTema('--p-text-muted-color', '#64748b'),
    grade: corDoTema('--p-content-border-color', '#e2e8f0'),
  }
})

const indicadores = computed(() => {
  const r = dados.value?.resumo
  if (!r) return []
  return [
    { rotulo: 'Total de chamados', valor: r.total, detalhe: `${r.abertosHoje} aberto(s) hoje`, icone: 'pi-ticket', cor: '#6366f1' },
    { rotulo: 'Pendentes', valor: r.abertos + r.emAndamento, detalhe: `${r.emAndamento} em andamento`, icone: 'pi-hourglass', cor: '#f59e0b' },
    { rotulo: 'Sem responsável', valor: r.semResponsavel, detalhe: 'aguardando alguém assumir', icone: 'pi-user-minus', cor: '#0ea5e9' },
    {
      rotulo: r.prioridadeCritica ? `${r.prioridadeCritica} pendentes` : 'Críticos pendentes',
      valor: r.pendentesCriticos,
      detalhe: 'prioridade mais alta',
      icone: 'pi-exclamation-circle',
      cor: '#ef4444',
    },
    {
      rotulo: 'Tempo médio de resolução',
      valor: r.tempoMedioResolucaoHoras == null ? '—' : formatarHoras(r.tempoMedioResolucaoHoras),
      detalhe: 'da abertura até resolver',
      icone: 'pi-stopwatch',
      cor: '#8b5cf6',
    },
    { rotulo: 'Taxa de resolução', valor: `${r.taxaResolucao}%`, detalhe: `${r.resolvidos + r.fechados} resolvido(s)`, icone: 'pi-check-circle', cor: '#10b981' },
  ]
})

function formatarHoras(horas: number) {
  if (horas < 1) return `${Math.round(horas * 60)} min`
  if (horas < 48) return `${horas.toLocaleString('pt-BR')} h`
  return `${Math.round(horas / 24)} dias`
}

const graficoDiario = computed(() => {
  const serie = dados.value?.porDia ?? []
  return {
    labels: serie.map((d) => new Date(`${d.dia}T00:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })),
    datasets: [
      { label: 'Abertos', data: serie.map((d) => d.abertos), borderColor: '#6366f1', backgroundColor: '#6366f133', fill: true, tension: 0.35 },
      { label: 'Resolvidos', data: serie.map((d) => d.resolvidos), borderColor: '#10b981', backgroundColor: '#10b98122', fill: true, tension: 0.35 },
    ],
  }
})

function rosca(itens: ItemGrafico[], rotular = (item: ItemGrafico) => item.rotulo, colorir = (item: ItemGrafico) => item.cor ?? '#94a3b8') {
  const comValor = itens.filter((item) => item.total > 0)
  return {
    labels: comValor.map(rotular),
    datasets: [{ data: comValor.map((item) => item.total), backgroundColor: comValor.map(colorir), borderWidth: 0 }],
  }
}

function barras(itens: ItemGrafico[]) {
  return {
    labels: itens.map((item) => item.rotulo),
    datasets: [{ data: itens.map((item) => item.total), backgroundColor: itens.map((item) => item.cor ?? '#94a3b8'), borderRadius: 6, maxBarThickness: 28 }],
  }
}

const graficoStatus = computed(() =>
  rosca(
    dados.value?.porStatus ?? [],
    (item) => ROTULOS_STATUS[item.rotulo as StatusChamado],
    (item) => CORES_STATUS[item.rotulo as StatusChamado],
  ),
)
const graficoPrioridade = computed(() => barras([...(dados.value?.porPrioridade ?? [])].reverse()))
const graficoCategoria = computed(() => rosca(dados.value?.porCategoria ?? []))
const graficoTipo = computed(() => barras(dados.value?.porTipo ?? []))

const opcoesLinha = computed(() => ({
  maintainAspectRatio: false,
  interaction: { intersect: false, mode: 'index' },
  plugins: { legend: { labels: { color: tema.value.texto, usePointStyle: true } } },
  scales: {
    x: { ticks: { color: tema.value.texto, maxTicksLimit: 10 }, grid: { display: false } },
    y: { beginAtZero: true, ticks: { color: tema.value.texto, precision: 0 }, grid: { color: tema.value.grade } },
  },
}))

const opcoesRosca = computed(() => ({
  maintainAspectRatio: false,
  cutout: '65%',
  plugins: { legend: { position: 'bottom', labels: { color: tema.value.texto, usePointStyle: true, padding: 14 } } },
}))

const opcoesBarras = computed(() => ({
  maintainAspectRatio: false,
  indexAxis: 'y',
  plugins: { legend: { display: false } },
  scales: {
    x: { beginAtZero: true, ticks: { color: tema.value.texto, precision: 0 }, grid: { color: tema.value.grade } },
    y: { ticks: { color: tema.value.texto }, grid: { display: false } },
  },
}))

const maiorCarga = computed(() => Math.max(1, ...(dados.value?.atendentes ?? []).map((a) => a.pendentes + a.resolvidos)))
</script>

<template>
  <div class="flex flex-wrap items-center justify-between gap-3 mb-6">
    <p class="text-sm text-muted-color">Visão geral da operação de suporte</p>
    <div class="flex items-center gap-2">
      <SelectButton v-model="dias" :options="opcoesPeriodo" option-label="rotulo" option-value="valor" :allow-empty="false" size="small" />
      <Button v-tooltip.bottom="'Atualizar'" severity="secondary" variant="text" rounded aria-label="Atualizar" @click="carregar">
        <i class="pi pi-refresh" :class="{ 'pi-spin': carregando }"></i>
      </Button>
    </div>
  </div>

  <AlertError v-if="erro" :mensagem="erro" class="mb-6" />

  <div v-if="carregando && !dados" class="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
    <Skeleton v-for="n in 6" :key="n" height="7rem" border-radius="0.75rem" />
    <Skeleton class="col-span-full" height="20rem" border-radius="0.75rem" />
  </div>

  <template v-else-if="dados">
    <div class="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 mb-6">
      <div v-for="item in indicadores" :key="item.rotulo" class="painel !p-4 flex flex-col gap-3">
        <div class="flex items-start justify-between gap-2">
          <span class="text-sm text-muted-color leading-tight">{{ item.rotulo }}</span>
          <span class="w-9 h-9 rounded-lg flex items-center justify-center shrink-0" :style="{ backgroundColor: `${item.cor}1f`, color: item.cor }">
            <i class="pi" :class="item.icone"></i>
          </span>
        </div>
        <div>
          <span class="block text-2xl font-bold leading-none">{{ item.valor }}</span>
          <span class="block text-xs text-muted-color mt-1">{{ item.detalhe }}</span>
        </div>
      </div>
    </div>

    <div class="grid lg:grid-cols-3 gap-6 mb-6">
      <section class="painel lg:col-span-2">
        <h2 class="font-bold mb-4">Chamados abertos × resolvidos por dia</h2>
        <div class="h-72"><Chart type="line" :data="graficoDiario" :options="opcoesLinha" class="h-full" /></div>
      </section>
      <section class="painel">
        <h2 class="font-bold mb-4">Por status</h2>
        <div class="h-72"><Chart type="doughnut" :data="graficoStatus" :options="opcoesRosca" class="h-full" /></div>
      </section>
    </div>

    <div class="grid lg:grid-cols-3 gap-6 mb-6">
      <section class="painel">
        <h2 class="font-bold mb-4">Por prioridade</h2>
        <div class="h-64"><Chart type="bar" :data="graficoPrioridade" :options="opcoesBarras" class="h-full" /></div>
      </section>
      <section class="painel">
        <h2 class="font-bold mb-4">Por categoria</h2>
        <div class="h-64"><Chart type="doughnut" :data="graficoCategoria" :options="opcoesRosca" class="h-full" /></div>
      </section>
      <section class="painel">
        <h2 class="font-bold mb-4">Por tipo</h2>
        <div class="h-64"><Chart type="bar" :data="graficoTipo" :options="opcoesBarras" class="h-full" /></div>
      </section>
    </div>

    <div class="grid lg:grid-cols-2 gap-6">
      <section class="painel">
        <h2 class="font-bold mb-4">Equipe de atendimento</h2>
        <DataTable :value="dados.atendentes" data-key="id" size="small">
          <template #empty><span class="text-muted-color">Nenhum atendente cadastrado.</span></template>
          <Column field="nome" header="Atendente" />
          <Column field="pendentes" header="Pendentes" class="w-24 text-center" />
          <Column field="resolvidos" header="Resolvidos" class="w-24 text-center" />
          <Column header="Carga" class="w-32">
            <template #body="{ data }">
              <ProgressBar :value="Math.round(((data.pendentes + data.resolvidos) / maiorCarga) * 100)" :show-value="false" style="height: 0.5rem" />
            </template>
          </Column>
        </DataTable>
      </section>

      <section class="painel">
        <div class="flex items-center justify-between mb-4">
          <h2 class="font-bold">Chamados recentes</h2>
          <Button :as="RouterLink" :to="{ name: 'chamados' }" variant="link" size="small" class="!p-0">Ver fila</Button>
        </div>
        <ul class="flex flex-col divide-y divide-surface-200 dark:divide-surface-700">
          <li v-for="chamado in dados.recentes" :key="chamado.id">
            <RouterLink
              :to="{ name: 'chamado-detalhe', params: { id: chamado.id } }"
              class="flex items-center gap-3 py-2.5 text-color hover:bg-emphasis rounded-lg px-2 -mx-2 transition-colors"
            >
              <span class="w-1 self-stretch rounded-full" :style="{ backgroundColor: chamado.prioridade.cor }"></span>
              <span class="flex-1 min-w-0">
                <span class="block truncate font-medium">#{{ chamado.id }} · {{ chamado.titulo }}</span>
                <span class="block text-xs text-muted-color">
                  {{ chamado.solicitante.nome }} · {{ new Date(chamado.criadoEm).toLocaleString('pt-BR') }}
                </span>
              </span>
              <PriorityBadge :prioridade="chamado.prioridade" class="hidden sm:inline-flex" />
              <StatusBadge :status="chamado.status" />
            </RouterLink>
          </li>
          <li v-if="!dados.recentes.length" class="py-6 text-center text-muted-color">Nenhum chamado ainda.</li>
        </ul>
      </section>
    </div>
  </template>
</template>
