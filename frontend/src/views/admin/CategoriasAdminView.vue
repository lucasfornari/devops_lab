<script setup lang="ts">
import { onMounted, ref } from 'vue'
import Button from 'primevue/button'
import Column from 'primevue/column'
import DataTable from 'primevue/datatable'
import InputText from 'primevue/inputtext'
import { useConfirm } from 'primevue/useconfirm'
import { useToast } from 'primevue/usetoast'
import { atualizarCategoria, criarCategoria, excluirCategoria, listarCategorias } from '@/services/categorias'
import type { Categoria } from '@/types'
import { mensagemDeErro } from '@/utils/erros'
import AlertError from '@/components/AlertError.vue'

const confirm = useConfirm()
const toast = useToast()

const categorias = ref<Categoria[]>([])
const nome = ref('')
const emEdicao = ref<Categoria | null>(null)
const carregando = ref(true)
const salvando = ref(false)
const erro = ref('')

async function carregar() {
  carregando.value = true
  try {
    categorias.value = await listarCategorias()
  } catch (e) {
    erro.value = mensagemDeErro(e, 'não foi possível carregar as categorias')
  } finally {
    carregando.value = false
  }
}

function editar(categoria: Categoria) {
  emEdicao.value = categoria
  nome.value = categoria.nome
}

function cancelarEdicao() {
  emEdicao.value = null
  nome.value = ''
}

async function executar(acao: () => Promise<unknown>, sucesso: string) {
  salvando.value = true
  erro.value = ''
  try {
    await acao()
    toast.add({ severity: 'success', summary: sucesso, life: 2500 })
    cancelarEdicao()
    await carregar()
  } catch (e) {
    erro.value = mensagemDeErro(e, 'não foi possível salvar a categoria')
  } finally {
    salvando.value = false
  }
}

function salvar() {
  const dados = { nome: nome.value }
  const categoria = emEdicao.value
  return categoria
    ? executar(() => atualizarCategoria(categoria.id, dados), 'Categoria atualizada')
    : executar(() => criarCategoria(dados), 'Categoria criada')
}

function excluir(categoria: Categoria) {
  confirm.require({
    header: 'Excluir categoria',
    message: `Excluir a categoria "${categoria.nome}"? Os chamados dela ficarão sem categoria.`,
    icon: 'pi pi-exclamation-triangle',
    rejectLabel: 'Cancelar',
    acceptLabel: 'Excluir',
    rejectProps: { severity: 'secondary', variant: 'text' },
    acceptProps: { severity: 'danger' },
    accept: () => executar(() => excluirCategoria(categoria.id), 'Categoria excluída'),
  })
}

onMounted(carregar)
</script>

<template>
  <div class="painel">
    <form class="flex flex-col sm:flex-row gap-2 mb-6" @submit.prevent="salvar">
      <InputText
        v-model="nome"
        required
        maxlength="80"
        :placeholder="emEdicao ? `Novo nome para ${emEdicao.nome}` : 'Nome da nova categoria'"
        aria-label="Nome da categoria"
        fluid
      />
      <Button type="submit" rounded class="shrink-0" :disabled="salvando">
        <i class="pi" :class="emEdicao ? 'pi-check' : 'pi-plus'"></i>{{ emEdicao ? 'Salvar' : 'Adicionar' }}
      </Button>
      <Button v-if="emEdicao" severity="secondary" variant="text" rounded class="shrink-0" @click="cancelarEdicao">
        Cancelar
      </Button>
    </form>

    <AlertError v-if="erro" :mensagem="erro" class="mb-4" />

    <DataTable :value="categorias" :loading="carregando" data-key="id" striped-rows paginator :rows="10">
      <template #empty><span class="text-muted-color">Nenhuma categoria cadastrada.</span></template>
      <Column field="nome" header="Nome" sortable>
        <template #body="{ data }">
          <span class="flex items-center gap-2"><i class="pi pi-tag text-muted-color"></i>{{ data.nome }}</span>
        </template>
      </Column>
      <Column header="Ações" class="w-32 text-right">
        <template #body="{ data }">
          <div class="flex justify-end gap-1">
            <Button severity="secondary" variant="text" rounded :aria-label="`Editar ${data.nome}`" @click="editar(data)">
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
  </div>
</template>
