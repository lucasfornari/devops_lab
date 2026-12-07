<script setup lang="ts">
import { ref, watch } from 'vue'
import Button from 'primevue/button'
import Column from 'primevue/column'
import DataTable from 'primevue/datatable'
import Dialog from 'primevue/dialog'
import IconField from 'primevue/iconfield'
import InputIcon from 'primevue/inputicon'
import InputText from 'primevue/inputtext'
import Select from 'primevue/select'
import Tag from 'primevue/tag'
import { useConfirm } from 'primevue/useconfirm'
import { useToast } from 'primevue/usetoast'
import { atualizarUsuario, criarUsuario, excluirUsuario, listarUsuarios } from '@/services/usuarios'
import { useAuthStore } from '@/stores/auth'
import type { NovoUsuario, Papel, Usuario } from '@/types'
import { mensagemDeErro } from '@/utils/erros'
import { opcoesDe, ROTULOS_PAPEL, SEVERIDADE_PAPEL } from '@/utils/rotulos'
import AlertError from '@/components/AlertError.vue'
import AvatarIniciais from '@/components/AvatarIniciais.vue'
import UsuarioForm from '@/components/admin/UsuarioForm.vue'

const auth = useAuthStore()
const confirm = useConfirm()
const toast = useToast()

const usuarios = ref<Usuario[]>([])
const busca = ref('')
const papel = ref<Papel | null>(null)
const formularioAberto = ref(false)
const emEdicao = ref<Usuario | null>(null)
const carregando = ref(true)
const salvando = ref(false)
const erro = ref('')

const opcoesPapel = opcoesDe(ROTULOS_PAPEL)

async function carregar() {
  carregando.value = true
  try {
    usuarios.value = await listarUsuarios({ busca: busca.value, papel: papel.value ?? undefined })
  } catch (e) {
    erro.value = mensagemDeErro(e, 'não foi possível carregar os usuários')
  } finally {
    carregando.value = false
  }
}

function abrirFormulario(usuario: Usuario | null) {
  emEdicao.value = usuario
  formularioAberto.value = true
}

function fecharFormulario() {
  emEdicao.value = null
  formularioAberto.value = false
}

async function executar(acao: () => Promise<unknown>, sucesso: string) {
  salvando.value = true
  erro.value = ''
  try {
    await acao()
    toast.add({ severity: 'success', summary: sucesso, life: 2500 })
    fecharFormulario()
    await carregar()
  } catch (e) {
    erro.value = mensagemDeErro(e, 'não foi possível salvar o usuário')
  } finally {
    salvando.value = false
  }
}

function salvar(dados: NovoUsuario) {
  if (!emEdicao.value) return executar(() => criarUsuario(dados), 'Usuário criado')
  const id = emEdicao.value.id
  return executar(async () => {
    await atualizarUsuario(id, { ...dados, senha: dados.senha || undefined })
    if (id === auth.usuario?.id) await auth.conferirSessao()
  }, 'Usuário atualizado')
}

function excluir(usuario: Usuario) {
  confirm.require({
    header: 'Excluir usuário',
    message: `Excluir ${usuario.nome}? Essa ação não pode ser desfeita.`,
    icon: 'pi pi-exclamation-triangle',
    rejectLabel: 'Cancelar',
    acceptLabel: 'Excluir',
    rejectProps: { severity: 'secondary', variant: 'text' },
    acceptProps: { severity: 'danger' },
    accept: () => executar(() => excluirUsuario(usuario.id), 'Usuário excluído'),
  })
}

let esperaBusca: ReturnType<typeof setTimeout> | undefined
watch(busca, () => {
  clearTimeout(esperaBusca)
  esperaBusca = setTimeout(carregar, 300)
})
watch(papel, carregar, { immediate: true })
</script>

<template>
  <div class="painel">
    <div class="flex flex-col md:flex-row gap-2 mb-6">
      <IconField class="flex-1">
        <InputIcon class="pi pi-search" />
        <InputText v-model="busca" type="search" maxlength="160" placeholder="Buscar por nome ou e-mail" aria-label="Buscar usuários" fluid />
      </IconField>
      <Select
        v-model="papel"
        :options="opcoesPapel"
        option-label="rotulo"
        option-value="valor"
        placeholder="Todos os papéis"
        show-clear
        aria-label="Filtrar por papel"
        class="md:w-56"
      />
      <Button rounded class="shrink-0" @click="abrirFormulario(null)"><i class="pi pi-user-plus"></i> Novo usuário</Button>
    </div>

    <AlertError v-if="erro" :mensagem="erro" class="mb-4" />

    <DataTable :value="usuarios" :loading="carregando" data-key="id" striped-rows paginator :rows="10">
      <template #empty><span class="text-muted-color">Nenhum usuário encontrado.</span></template>
      <Column field="nome" header="Usuário" sortable>
        <template #body="{ data }">
          <div class="flex items-center gap-3 min-w-0">
            <AvatarIniciais :nome="data.nome" />
            <div class="min-w-0">
              <div class="font-semibold truncate">
                {{ data.nome }}
                <span v-if="data.id === auth.usuario?.id" class="text-sm text-muted-color font-normal">(você)</span>
              </div>
              <div class="text-sm text-muted-color truncate">{{ data.email }}</div>
            </div>
          </div>
        </template>
      </Column>
      <Column field="papel" header="Papel" sortable class="hidden sm:table-cell">
        <template #body="{ data }">
          <Tag :severity="SEVERIDADE_PAPEL[data.papel as Papel]" :value="ROTULOS_PAPEL[data.papel as Papel]" rounded />
        </template>
      </Column>
      <Column header="Ações" class="w-32 text-right">
        <template #body="{ data }">
          <div class="flex justify-end gap-1">
            <Button severity="secondary" variant="text" rounded :aria-label="`Editar ${data.nome}`" @click="abrirFormulario(data)">
              <i class="pi pi-pencil"></i>
            </Button>
            <Button
              severity="danger"
              variant="text"
              rounded
              :aria-label="`Excluir ${data.nome}`"
              :disabled="salvando || data.id === auth.usuario?.id"
              @click="excluir(data)"
            >
              <i class="pi pi-trash"></i>
            </Button>
          </div>
        </template>
      </Column>
    </DataTable>

    <Dialog
      v-model:visible="formularioAberto"
      :header="emEdicao ? `Editar ${emEdicao.nome}` : 'Novo usuário'"
      modal
      class="w-full max-w-2xl mx-4"
      @hide="fecharFormulario"
    >
      <UsuarioForm
        :usuario="emEdicao"
        :salvando="salvando"
        :eh-voce-mesmo="!!emEdicao && emEdicao.id === auth.usuario?.id"
        @salvar="salvar"
        @cancelar="fecharFormulario"
      />
    </Dialog>
  </div>
</template>
