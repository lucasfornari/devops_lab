<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Button from 'primevue/button'
import Select from 'primevue/select'
import { useToast } from 'primevue/usetoast'
import { atualizarChamado, atualizarResponsavelChamado, atualizarStatusChamado } from '@/services/chamados'
import { listarPrioridades } from '@/services/prioridades'
import { listarUsuarios } from '@/services/usuarios'
import { useAuthStore } from '@/stores/auth'
import type { Chamado, Prioridade, StatusChamado, Usuario } from '@/types'
import { mensagemDeErro } from '@/utils/erros'
import { opcoesDe, ROTULOS_STATUS } from '@/utils/rotulos'
import AlertError from '@/components/AlertError.vue'

const props = defineProps<{ chamado: Chamado }>()
const emit = defineEmits<{ atualizado: [chamado: Chamado] }>()

const auth = useAuthStore()
const toast = useToast()
const atendentes = ref<Usuario[]>([])
const prioridades = ref<Prioridade[]>([])
const salvando = ref(false)
const erro = ref('')

const opcoesStatus = opcoesDe(ROTULOS_STATUS)

const souResponsavel = computed(() => props.chamado.responsavel?.id === auth.usuario?.id)

onMounted(async () => {
  prioridades.value = await listarPrioridades().catch(() => [])
  if (!auth.ehAdmin) return
  const usuarios = await listarUsuarios().catch(() => [])
  atendentes.value = usuarios.filter((usuario) => usuario.papel !== 'USUARIO')
})

async function executar(acao: () => Promise<Chamado>) {
  salvando.value = true
  erro.value = ''
  try {
    emit('atualizado', await acao())
    toast.add({ severity: 'success', summary: 'Chamado atualizado', life: 2500 })
  } catch (e) {
    erro.value = mensagemDeErro(e, 'não foi possível atualizar o chamado')
  } finally {
    salvando.value = false
  }
}

function mudarStatus(status: StatusChamado) {
  return executar(() => atualizarStatusChamado(props.chamado.id, status))
}

function mudarPrioridade(prioridadeId: number) {
  return executar(() => atualizarChamado(props.chamado.id, { prioridadeId }))
}

function atribuirA(responsavelId: number) {
  return executar(() => atualizarResponsavelChamado(props.chamado.id, responsavelId))
}
</script>

<template>
  <div class="painel flex flex-col gap-4">
    <h2 class="font-bold flex items-center gap-2"><i class="pi pi-wrench"></i>Atendimento</h2>

    <div class="flex flex-col gap-2">
      <label for="status" class="text-sm text-muted-color">Status</label>
      <Select
        label-id="status"
        :model-value="chamado.status"
        :options="opcoesStatus"
        option-label="rotulo"
        option-value="valor"
        :disabled="salvando"
        fluid
        @update:model-value="mudarStatus"
      />
    </div>

    <div class="flex flex-col gap-2">
      <label for="prioridade" class="text-sm text-muted-color">Prioridade</label>
      <Select
        label-id="prioridade"
        :model-value="chamado.prioridade.id"
        :options="prioridades"
        option-label="nome"
        option-value="id"
        :disabled="salvando"
        fluid
        @update:model-value="mudarPrioridade"
      >
        <template #option="{ option }">
          <span class="flex items-center gap-2">
            <span class="w-2.5 h-2.5 rounded-full" :style="{ backgroundColor: option.cor }"></span>{{ option.nome }}
          </span>
        </template>
      </Select>
    </div>

    <div v-if="auth.ehAdmin" class="flex flex-col gap-2">
      <label for="responsavel" class="text-sm text-muted-color">Responsável</label>
      <Select
        label-id="responsavel"
        :model-value="chamado.responsavel?.id ?? null"
        :options="atendentes"
        option-label="nome"
        option-value="id"
        placeholder="Selecione um atendente"
        :disabled="salvando"
        filter
        fluid
        @update:model-value="atribuirA"
      />
    </div>

    <Button
      v-else-if="!souResponsavel && auth.usuario"
      variant="outlined"
      rounded
      :disabled="salvando"
      @click="atribuirA(auth.usuario.id)"
    >
      <i class="pi pi-user-plus"></i> Assumir chamado
    </Button>

    <AlertError v-if="erro" :mensagem="erro" />
  </div>
</template>
