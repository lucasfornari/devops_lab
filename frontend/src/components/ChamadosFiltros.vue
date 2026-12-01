<script setup lang="ts">
import { computed, ref } from 'vue'
import Button from 'primevue/button'
import IconField from 'primevue/iconfield'
import InputIcon from 'primevue/inputicon'
import InputText from 'primevue/inputtext'
import OverlayBadge from 'primevue/overlaybadge'
import Popover from 'primevue/popover'
import Select from 'primevue/select'
import SelectButton from 'primevue/selectbutton'
import type { Categoria, FiltroAtribuicao, OrdemChamados, Prioridade, TipoChamado } from '@/types'

defineProps<{
  mostrarAtribuicao: boolean
  prioridades: Prioridade[]
  tipos: TipoChamado[]
  categorias: Categoria[]
}>()
const busca = defineModel<string>('busca', { required: true })
const atribuicao = defineModel<FiltroAtribuicao | undefined>('atribuicao')
const prioridadeIds = defineModel<number[]>('prioridadeIds', { required: true })
const tipoId = defineModel<number | null>('tipoId', { required: true })
const categoriaId = defineModel<number | null>('categoriaId', { required: true })
const ordenar = defineModel<OrdemChamados>('ordenar', { required: true })

const painel = ref<InstanceType<typeof Popover>>()

const opcoes: { valor: FiltroAtribuicao | 'TODOS'; rotulo: string }[] = [
  { valor: 'TODOS', rotulo: 'Todos' },
  { valor: 'SEM_RESPONSAVEL', rotulo: 'Sem responsável' },
  { valor: 'MEUS', rotulo: 'Meus atendimentos' },
]

const opcoesOrdem: { valor: OrdemChamados; rotulo: string }[] = [
  { valor: 'RECENTES', rotulo: 'Mais recentes' },
  { valor: 'PRIORIDADE', rotulo: 'Mais urgentes' },
]

const ativos = computed(
  () =>
    prioridadeIds.value.length +
    (tipoId.value ? 1 : 0) +
    (categoriaId.value ? 1 : 0) +
    (ordenar.value === 'PRIORIDADE' ? 1 : 0),
)

function selecionar(valor: FiltroAtribuicao | 'TODOS') {
  atribuicao.value = valor === 'TODOS' ? undefined : valor
}

function alternarPrioridade(id: number) {
  prioridadeIds.value = prioridadeIds.value.includes(id)
    ? prioridadeIds.value.filter((item) => item !== id)
    : [...prioridadeIds.value, id]
}

function limpar() {
  prioridadeIds.value = []
  tipoId.value = null
  categoriaId.value = null
  ordenar.value = 'RECENTES'
}
</script>

<template>
  <div class="flex flex-col md:flex-row gap-3 mb-6">
    <SelectButton
      v-if="mostrarAtribuicao"
      :model-value="atribuicao ?? 'TODOS'"
      :options="opcoes"
      option-label="rotulo"
      option-value="valor"
      :allow-empty="false"
      @update:model-value="selecionar"
    />

    <div class="flex gap-2 md:ml-auto">
      <IconField class="flex-1 md:w-80">
        <InputIcon class="pi pi-search" />
        <InputText
          v-model="busca"
          type="search"
          maxlength="150"
          placeholder="Buscar por título ou descrição"
          aria-label="Buscar chamados"
          fluid
        />
      </IconField>

      <OverlayBadge :value="ativos" size="small" :pt="{ pcBadge: { root: { class: ativos ? '' : '!hidden' } } }">
        <Button
          v-tooltip.bottom="'Filtros'"
          severity="secondary"
          variant="text"
          rounded
          aria-label="Filtros"
          @click="painel?.toggle($event)"
        >
          <svg viewBox="0 0 24 24" class="w-5 h-5 fill-current" aria-hidden="true">
            <path d="M3 6h18v2H3zm4 5h10v2H7zm4 5h2v2h-2z" />
          </svg>
        </Button>
      </OverlayBadge>
    </div>

    <Popover ref="painel">
      <div class="flex flex-col gap-4 w-72">
        <div class="flex items-center justify-between">
          <span class="font-semibold">Filtros</span>
          <Button v-if="ativos" variant="link" size="small" class="!p-0" @click="limpar">Limpar</Button>
        </div>

        <div class="flex flex-col gap-2">
          <span class="text-xs font-semibold uppercase tracking-wider text-muted-color">Prioridade</span>
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="prioridade in [...prioridades].reverse()"
              :key="prioridade.id"
              type="button"
              class="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border cursor-pointer transition"
              :class="prioridadeIds.includes(prioridade.id) ? '' : 'border-surface-200 dark:border-surface-700 text-muted-color hover:bg-emphasis'"
              :style="
                prioridadeIds.includes(prioridade.id)
                  ? { color: prioridade.cor, borderColor: prioridade.cor, backgroundColor: `${prioridade.cor}1a` }
                  : {}
              "
              :aria-pressed="prioridadeIds.includes(prioridade.id)"
              @click="alternarPrioridade(prioridade.id)"
            >
              <span class="w-2 h-2 rounded-full" :style="{ backgroundColor: prioridade.cor }"></span>
              {{ prioridade.nome }}
            </button>
          </div>
        </div>

        <div v-if="tipos.length" class="flex flex-col gap-2">
          <span id="filtro-tipo" class="text-xs font-semibold uppercase tracking-wider text-muted-color">Tipo</span>
          <Select
            v-model="tipoId"
            :options="tipos"
            option-label="nome"
            option-value="id"
            placeholder="Todos"
            label-id="filtro-tipo"
            show-clear
            size="small"
            fluid
          >
            <template #option="{ option }">
              <span class="flex items-center gap-2"><i class="pi" :class="option.icone" :style="{ color: option.cor }"></i>{{ option.nome }}</span>
            </template>
          </Select>
        </div>

        <div v-if="categorias.length" class="flex flex-col gap-2">
          <span id="filtro-categoria" class="text-xs font-semibold uppercase tracking-wider text-muted-color">Categoria</span>
          <Select
            v-model="categoriaId"
            :options="categorias"
            option-label="nome"
            option-value="id"
            placeholder="Todas"
            label-id="filtro-categoria"
            show-clear
            size="small"
            fluid
          >
            <template #option="{ option }">
              <span class="flex items-center gap-2"><i class="pi" :class="option.icone" :style="{ color: option.cor }"></i>{{ option.nome }}</span>
            </template>
          </Select>
        </div>

        <div class="flex flex-col gap-2">
          <span class="text-xs font-semibold uppercase tracking-wider text-muted-color">Ordenar por</span>
          <SelectButton
            v-model="ordenar"
            :options="opcoesOrdem"
            option-label="rotulo"
            option-value="valor"
            :allow-empty="false"
            size="small"
            fluid
          />
        </div>
      </div>
    </Popover>
  </div>
</template>
