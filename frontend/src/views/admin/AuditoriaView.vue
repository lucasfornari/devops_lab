<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import Button from 'primevue/button'
import Column from 'primevue/column'
import DataTable, { type DataTablePageEvent } from 'primevue/datatable'
import DatePicker from 'primevue/datepicker'
import Dialog from 'primevue/dialog'
import IconField from 'primevue/iconfield'
import InputIcon from 'primevue/inputicon'
import InputText from 'primevue/inputtext'
import Select from 'primevue/select'
import Tag from 'primevue/tag'
import { listarLogs } from '@/services/auditoria'
import type { AcaoAuditoria, LogAuditoria } from '@/types'
import { mensagemDeErro } from '@/utils/erros'
import { opcoesDe, ROTULOS_ACAO, ROTULOS_ENTIDADE, SEVERIDADE_ACAO } from '@/utils/rotulos'
import AlertError from '@/components/AlertError.vue'

const logs = ref<LogAuditoria[]>([])
const total = ref(0)
const pagina = ref(1)
const tamanho = ref(20)
const carregando = ref(true)
const erro = ref('')

const busca = ref('')
const acao = ref<AcaoAuditoria | null>(null)
const entidade = ref<string | null>(null)
const sucesso = ref<boolean | null>(null)
const periodo = ref<(Date | null)[] | null>(null)
const selecionado = ref<LogAuditoria | null>(null)

const opcoesAcao = opcoesDe(ROTULOS_ACAO)
const opcoesEntidade = opcoesDe(ROTULOS_ENTIDADE)
const opcoesResultado = [
  { valor: true, rotulo: 'Sucesso' },
  { valor: false, rotulo: 'Falha' },
]

function fimDoDia(data: Date) {
  const fim = new Date(data)
  fim.setHours(23, 59, 59, 999)
  return fim
}

async function carregar() {
  carregando.value = true
  erro.value = ''
  const [de, ate] = periodo.value ?? []
  try {
    const resposta = await listarLogs({
      pagina: pagina.value,
      tamanho: tamanho.value,
      busca: busca.value || undefined,
      acao: acao.value ?? undefined,
      entidade: entidade.value ?? undefined,
      sucesso: sucesso.value ?? undefined,
      de: de?.toISOString(),
      ate: (ate ?? de) ? fimDoDia((ate ?? de)!).toISOString() : undefined,
    })
    logs.value = resposta.itens
    total.value = resposta.total
  } catch (e) {
    erro.value = mensagemDeErro(e, 'não foi possível carregar os logs')
  } finally {
    carregando.value = false
  }
}

function mudarPagina(evento: DataTablePageEvent) {
  pagina.value = evento.page + 1
  tamanho.value = evento.rows
  carregar()
}

function filtrar() {
  pagina.value = 1
  carregar()
}

function limpar() {
  busca.value = ''
  acao.value = null
  entidade.value = null
  sucesso.value = null
  periodo.value = null
}

let esperaBusca: ReturnType<typeof setTimeout> | undefined
watch(busca, () => {
  clearTimeout(esperaBusca)
  esperaBusca = setTimeout(filtrar, 350)
})
watch([acao, entidade, sucesso], filtrar)
watch(periodo, (valor) => {
  if (!valor || valor[1] || !valor[0]) filtrar()
})

onMounted(carregar)
</script>

<template>
  <div class="painel">
    <div class="grid sm:grid-cols-2 xl:grid-cols-[1fr_repeat(4,11rem)_auto] gap-2 mb-4">
      <IconField>
        <InputIcon class="pi pi-search" />
        <InputText v-model="busca" placeholder="Descrição, e-mail ou IP" aria-label="Buscar nos logs" maxlength="150" fluid />
      </IconField>
      <Select v-model="acao" :options="opcoesAcao" option-label="rotulo" option-value="valor" placeholder="Ação" show-clear fluid />
      <Select v-model="entidade" :options="opcoesEntidade" option-label="rotulo" option-value="valor" placeholder="Área" show-clear fluid />
      <Select v-model="sucesso" :options="opcoesResultado" option-label="rotulo" option-value="valor" placeholder="Resultado" show-clear fluid />
      <DatePicker v-model="periodo" selection-mode="range" :manual-input="false" date-format="dd/mm/yy" placeholder="Período" show-button-bar fluid />
      <Button severity="secondary" variant="text" rounded aria-label="Limpar filtros" v-tooltip.bottom="'Limpar filtros'" @click="limpar">
        <i class="pi pi-filter-slash"></i>
      </Button>
    </div>

    <AlertError v-if="erro" :mensagem="erro" class="mb-4" />

    <DataTable
      :value="logs"
      :loading="carregando"
      data-key="id"
      lazy
      paginator
      :rows="tamanho"
      :rows-per-page-options="[20, 50, 100]"
      :total-records="total"
      :first="(pagina - 1) * tamanho"
      size="small"
      striped-rows
      row-hover
      class="cursor-pointer"
      @page="mudarPagina"
      @row-click="selecionado = $event.data"
    >
      <template #empty><span class="text-muted-color">Nenhum registro encontrado.</span></template>
      <Column header="Quando" class="whitespace-nowrap w-40">
        <template #body="{ data }">
          <span class="text-sm">{{ new Date(data.criadoEm).toLocaleString('pt-BR') }}</span>
        </template>
      </Column>
      <Column header="Usuário" class="min-w-44">
        <template #body="{ data }">
          <span v-if="data.usuario" class="flex flex-col leading-tight">
            <span class="font-medium text-sm">{{ data.usuario.nome }}</span>
            <span class="text-xs text-muted-color">{{ data.usuario.email }}</span>
          </span>
          <span v-else class="text-sm text-muted-color">{{ data.usuarioEmail ?? 'anônimo' }}</span>
        </template>
      </Column>
      <Column header="Ação" class="w-36">
        <template #body="{ data }">
          <Tag :value="ROTULOS_ACAO[data.acao as AcaoAuditoria]" :severity="SEVERIDADE_ACAO[data.acao as AcaoAuditoria]" rounded />
        </template>
      </Column>
      <Column header="Descrição">
        <template #body="{ data }">
          <span class="flex items-center gap-2 text-sm">
            <i class="pi" :class="data.sucesso ? 'pi-check-circle text-emerald-500' : 'pi-times-circle text-red-500'"></i>
            {{ data.descricao }}
          </span>
        </template>
      </Column>
      <Column header="IP" class="hidden lg:table-cell w-36">
        <template #body="{ data }"><span class="font-mono text-xs text-muted-color">{{ data.ip ?? '—' }}</span></template>
      </Column>
    </DataTable>

    <Dialog
      :visible="!!selecionado"
      modal
      :header="selecionado ? `Registro #${selecionado.id}` : ''"
      class="w-full max-w-2xl mx-4"
      @update:visible="selecionado = null"
    >
      <dl v-if="selecionado" class="grid sm:grid-cols-2 gap-4 text-sm">
        <div>
          <dt class="text-muted-color mb-1">Quando</dt>
          <dd>{{ new Date(selecionado.criadoEm).toLocaleString('pt-BR') }}</dd>
        </div>
        <div>
          <dt class="text-muted-color mb-1">Ação</dt>
          <dd class="flex items-center gap-2">
            <Tag :value="ROTULOS_ACAO[selecionado.acao]" :severity="SEVERIDADE_ACAO[selecionado.acao]" rounded />
            <span v-if="selecionado.status" class="font-mono text-muted-color">HTTP {{ selecionado.status }}</span>
          </dd>
        </div>
        <div>
          <dt class="text-muted-color mb-1">Usuário</dt>
          <dd>{{ selecionado.usuario?.nome ?? '—' }} <span class="text-muted-color">{{ selecionado.usuario?.email ?? selecionado.usuarioEmail }}</span></dd>
        </div>
        <div>
          <dt class="text-muted-color mb-1">Registro afetado</dt>
          <dd>{{ ROTULOS_ENTIDADE[selecionado.entidade] ?? selecionado.entidade }}{{ selecionado.entidadeId ? ` #${selecionado.entidadeId}` : '' }}</dd>
        </div>
        <div class="sm:col-span-2">
          <dt class="text-muted-color mb-1">Descrição</dt>
          <dd>{{ selecionado.descricao }}</dd>
        </div>
        <div>
          <dt class="text-muted-color mb-1">IP</dt>
          <dd class="font-mono">{{ selecionado.ip ?? '—' }}</dd>
        </div>
        <div>
          <dt class="text-muted-color mb-1">Navegador</dt>
          <dd class="text-xs break-all">{{ selecionado.userAgent ?? '—' }}</dd>
        </div>
        <div v-if="selecionado.detalhes" class="sm:col-span-2">
          <dt class="text-muted-color mb-1">Dados enviados</dt>
          <dd>
            <pre class="bg-emphasis rounded-lg p-3 text-xs overflow-auto max-h-64">{{ JSON.stringify(selecionado.detalhes, null, 2) }}</pre>
          </dd>
        </div>
      </dl>
    </Dialog>
  </div>
</template>
