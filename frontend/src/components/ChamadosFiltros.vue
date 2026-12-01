<script setup lang="ts">
import IconField from 'primevue/iconfield'
import InputIcon from 'primevue/inputicon'
import InputText from 'primevue/inputtext'
import SelectButton from 'primevue/selectbutton'
import type { FiltroAtribuicao } from '@/types'

defineProps<{ mostrarAtribuicao: boolean }>()
const busca = defineModel<string>('busca', { required: true })
const atribuicao = defineModel<FiltroAtribuicao | undefined>('atribuicao')

const opcoes: { valor: FiltroAtribuicao | 'TODOS'; rotulo: string }[] = [
  { valor: 'TODOS', rotulo: 'Todos' },
  { valor: 'SEM_RESPONSAVEL', rotulo: 'Sem responsável' },
  { valor: 'MEUS', rotulo: 'Meus atendimentos' },
]

function selecionar(valor: FiltroAtribuicao | 'TODOS') {
  atribuicao.value = valor === 'TODOS' ? undefined : valor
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

    <IconField class="md:ml-auto md:w-80">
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
  </div>
</template>
