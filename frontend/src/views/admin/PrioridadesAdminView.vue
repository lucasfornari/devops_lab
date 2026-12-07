<script setup lang="ts">
import { onMounted, ref } from 'vue'
import Button from 'primevue/button'
import Column from 'primevue/column'
import DataTable from 'primevue/datatable'
import Dialog from 'primevue/dialog'
import InputNumber from 'primevue/inputnumber'
import InputText from 'primevue/inputtext'
import Tag from 'primevue/tag'
import ToggleSwitch from 'primevue/toggleswitch'
import { useConfirm } from 'primevue/useconfirm'
import { useToast } from 'primevue/usetoast'
import { atualizarPrioridade, criarPrioridade, excluirPrioridade, listarPrioridades } from '@/services/prioridades'
import type { Prioridade } from '@/types'
import { mensagemDeErro } from '@/utils/erros'
import AlertError from '@/components/AlertError.vue'
import PriorityBadge from '@/components/PriorityBadge.vue'
import SeletorCor from '@/components/admin/SeletorCor.vue'

const confirm = useConfirm()
const toast = useToast()

const prioridades = ref<Prioridade[]>([])
const carregando = ref(true)
const salvando = ref(false)
const erro = ref('')
const dialogo = ref(false)
const emEdicao = ref<Prioridade | null>(null)
const nome = ref('')
const cor = ref('#64748b')
const nivel = ref(1)
const padrao = ref(false)

async function carregar() {
  carregando.value = true
  try {
    prioridades.value = await listarPrioridades()
  } catch (e) {
    erro.value = mensagemDeErro(e, 'não foi possível carregar as prioridades')
  } finally {
    carregando.value = false
  }
}

function abrir(prioridade: Prioridade | null) {
  emEdicao.value = prioridade
  nome.value = prioridade?.nome ?? ''
  cor.value = prioridade?.cor ?? '#64748b'
  nivel.value = prioridade?.nivel ?? (prioridades.value.at(-1)?.nivel ?? 0) + 1
  padrao.value = prioridade?.padrao ?? false
  erro.value = ''
  dialogo.value = true
}

async function executar(acao: () => Promise<unknown>, sucesso: string) {
  salvando.value = true
  erro.value = ''
  try {
    await acao()
    toast.add({ severity: 'success', summary: sucesso, life: 2500 })
    dialogo.value = false
    await carregar()
  } catch (e) {
    erro.value = mensagemDeErro(e, 'não foi possível salvar a prioridade')
  } finally {
    salvando.value = false
  }
}

function salvar() {
  const dados = { nome: nome.value, cor: cor.value, nivel: nivel.value, padrao: padrao.value }
  const prioridade = emEdicao.value
  return prioridade
    ? executar(() => atualizarPrioridade(prioridade.id, dados), 'Prioridade atualizada')
    : executar(() => criarPrioridade(dados), 'Prioridade criada')
}

function excluir(prioridade: Prioridade) {
  confirm.require({
    header: 'Excluir prioridade',
    message: `Excluir a prioridade "${prioridade.nome}"? Só é possível se nenhum chamado a usar.`,
    icon: 'pi pi-exclamation-triangle',
    rejectLabel: 'Cancelar',
    acceptLabel: 'Excluir',
    rejectProps: { severity: 'secondary', variant: 'text' },
    acceptProps: { severity: 'danger' },
    accept: () => executar(() => excluirPrioridade(prioridade.id), 'Prioridade excluída'),
  })
}

onMounted(carregar)
</script>

<template>
  <div class="painel">
    <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
      <p class="text-sm text-muted-color">
        O <strong>nível</strong> ordena a fila: quanto maior, mais urgente. A prioridade <strong>padrão</strong> é
        usada quando o chamado é aberto sem escolher uma.
      </p>
      <Button rounded @click="abrir(null)"><i class="pi pi-plus"></i> Adicionar</Button>
    </div>

    <AlertError v-if="erro && !dialogo" :mensagem="erro" class="mb-4" />

    <DataTable :value="prioridades" :loading="carregando" data-key="id" striped-rows>
      <template #empty><span class="text-muted-color">Nenhuma prioridade cadastrada.</span></template>
      <Column field="nivel" header="Nível" sortable class="w-24">
        <template #body="{ data }"><span class="font-mono font-semibold">{{ data.nivel }}</span></template>
      </Column>
      <Column field="nome" header="Prioridade" sortable>
        <template #body="{ data }">
          <span class="flex items-center gap-2">
            <PriorityBadge :prioridade="data" />
            <Tag v-if="data.padrao" value="Padrão" severity="secondary" rounded />
          </span>
        </template>
      </Column>
      <Column header="Cor" class="hidden sm:table-cell">
        <template #body="{ data }">
          <span class="flex items-center gap-2 font-mono text-sm text-muted-color">
            <span class="w-4 h-4 rounded" :style="{ backgroundColor: data.cor }"></span>{{ data.cor }}
          </span>
        </template>
      </Column>
      <Column header="Ações" class="w-32 text-right">
        <template #body="{ data }">
          <div class="flex justify-end gap-1">
            <Button severity="secondary" variant="text" rounded :aria-label="`Editar ${data.nome}`" @click="abrir(data)">
              <i class="pi pi-pencil"></i>
            </Button>
            <Button
              severity="danger"
              variant="text"
              rounded
              :aria-label="`Excluir ${data.nome}`"
              :disabled="salvando || data.padrao"
              @click="excluir(data)"
            >
              <i class="pi pi-trash"></i>
            </Button>
          </div>
        </template>
      </Column>
    </DataTable>

    <Dialog
      v-model:visible="dialogo"
      modal
      :header="emEdicao ? 'Editar prioridade' : 'Nova prioridade'"
      class="w-full max-w-lg mx-4"
    >
      <form class="flex flex-col gap-5" @submit.prevent="salvar">
        <div class="grid grid-cols-[1fr_7rem] gap-4">
          <div class="flex flex-col gap-2">
            <label for="prioridade-nome" class="font-medium">Nome</label>
            <InputText id="prioridade-nome" v-model="nome" required maxlength="40" fluid />
          </div>
          <div class="flex flex-col gap-2">
            <label for="prioridade-nivel" class="font-medium">Nível</label>
            <InputNumber v-model="nivel" input-id="prioridade-nivel" :min="1" :max="100" show-buttons fluid />
          </div>
        </div>
        <div class="flex flex-col gap-2">
          <span class="font-medium">Cor</span>
          <SeletorCor v-model="cor" />
        </div>
        <label class="flex items-center gap-3 cursor-pointer">
          <ToggleSwitch v-model="padrao" :disabled="emEdicao?.padrao" />
          <span>Usar como prioridade padrão</span>
        </label>
        <div class="flex items-center gap-3 p-3 rounded-lg bg-emphasis">
          <span class="text-sm text-muted-color">Pré-visualização</span>
          <PriorityBadge :prioridade="{ id: 0, nome: nome || 'Prioridade', cor, nivel, padrao }" />
        </div>
        <AlertError v-if="erro" :mensagem="erro" />
        <div class="flex justify-end gap-2">
          <Button severity="secondary" variant="text" rounded @click="dialogo = false">Cancelar</Button>
          <Button type="submit" rounded :disabled="salvando">
            <i class="pi" :class="salvando ? 'pi-spin pi-spinner' : 'pi-check'"></i> Salvar
          </Button>
        </div>
      </form>
    </Dialog>
  </div>
</template>
