<script setup lang="ts">
import { onMounted, ref } from 'vue'
import Button from 'primevue/button'
import Column from 'primevue/column'
import DataTable from 'primevue/datatable'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import { useConfirm } from 'primevue/useconfirm'
import { useToast } from 'primevue/usetoast'
import { mensagemDeErro } from '@/utils/erros'
import AlertError from '@/components/AlertError.vue'
import EtiquetaCor from '@/components/EtiquetaCor.vue'
import SeletorCor from '@/components/admin/SeletorCor.vue'
import SeletorIcone from '@/components/admin/SeletorIcone.vue'

interface ItemVisual {
  id: number
  nome: string
  cor: string
  icone: string
}

interface DadosVisual {
  nome: string
  cor: string
  icone: string
}

const props = defineProps<{
  singular: string
  avisoExclusao: string
  iconePadrao: string
  servico: {
    listar: () => Promise<ItemVisual[]>
    criar: (dados: DadosVisual) => Promise<unknown>
    atualizar: (id: number, dados: DadosVisual) => Promise<unknown>
    excluir: (id: number) => Promise<unknown>
  }
}>()

const confirm = useConfirm()
const toast = useToast()

const itens = ref<ItemVisual[]>([])
const carregando = ref(true)
const salvando = ref(false)
const erro = ref('')
const dialogo = ref(false)
const emEdicao = ref<ItemVisual | null>(null)
const nome = ref('')
const cor = ref('#64748b')
const icone = ref(props.iconePadrao)

async function carregar() {
  carregando.value = true
  try {
    itens.value = await props.servico.listar()
  } catch (e) {
    erro.value = mensagemDeErro(e, 'não foi possível carregar a lista')
  } finally {
    carregando.value = false
  }
}

function abrir(item: ItemVisual | null) {
  emEdicao.value = item
  nome.value = item?.nome ?? ''
  cor.value = item?.cor ?? '#64748b'
  icone.value = item?.icone ?? props.iconePadrao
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
    erro.value = mensagemDeErro(e, 'não foi possível salvar')
  } finally {
    salvando.value = false
  }
}

function salvar() {
  const dados = { nome: nome.value, cor: cor.value, icone: icone.value }
  const item = emEdicao.value
  return item
    ? executar(() => props.servico.atualizar(item.id, dados), `${props.singular} atualizado(a)`)
    : executar(() => props.servico.criar(dados), `${props.singular} criado(a)`)
}

function excluir(item: ItemVisual) {
  confirm.require({
    header: `Excluir ${props.singular.toLowerCase()}`,
    message: `Excluir "${item.nome}"? ${props.avisoExclusao}`,
    icon: 'pi pi-exclamation-triangle',
    rejectLabel: 'Cancelar',
    acceptLabel: 'Excluir',
    rejectProps: { severity: 'secondary', variant: 'text' },
    acceptProps: { severity: 'danger' },
    accept: () => executar(() => props.servico.excluir(item.id), `${props.singular} excluído(a)`),
  })
}

onMounted(carregar)
</script>

<template>
  <div class="painel">
    <div class="flex justify-end mb-4">
      <Button rounded @click="abrir(null)"><i class="pi pi-plus"></i> Adicionar</Button>
    </div>

    <AlertError v-if="erro && !dialogo" :mensagem="erro" class="mb-4" />

    <DataTable :value="itens" :loading="carregando" data-key="id" striped-rows paginator :rows="10">
      <template #empty><span class="text-muted-color">Nenhum registro cadastrado.</span></template>
      <Column field="nome" header="Nome" sortable>
        <template #body="{ data }">
          <span class="flex items-center gap-3">
            <span
              class="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
              :style="{ backgroundColor: `${data.cor}1f`, color: data.cor }"
            >
              <i class="pi" :class="data.icone"></i>
            </span>
            <span class="font-medium">{{ data.nome }}</span>
          </span>
        </template>
      </Column>
      <Column header="Etiqueta" class="hidden sm:table-cell">
        <template #body="{ data }"><EtiquetaCor :nome="data.nome" :cor="data.cor" :icone="data.icone" /></template>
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
              :disabled="salvando"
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
      :header="emEdicao ? `Editar ${singular.toLowerCase()}` : `Novo(a) ${singular.toLowerCase()}`"
      class="w-full max-w-lg mx-4"
    >
      <form class="flex flex-col gap-5" @submit.prevent="salvar">
        <div class="flex flex-col gap-2">
          <label for="visual-nome" class="font-medium">Nome</label>
          <InputText id="visual-nome" v-model="nome" required maxlength="60" fluid />
        </div>
        <div class="flex flex-col gap-2">
          <span class="font-medium">Cor</span>
          <SeletorCor v-model="cor" />
        </div>
        <div class="flex flex-col gap-2">
          <span id="visual-icone" class="font-medium">Ícone</span>
          <SeletorIcone v-model="icone" label-id="visual-icone" />
        </div>
        <div class="flex items-center gap-3 p-3 rounded-lg bg-emphasis">
          <span class="text-sm text-muted-color">Pré-visualização</span>
          <EtiquetaCor :nome="nome || singular" :cor="cor" :icone="icone" />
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
