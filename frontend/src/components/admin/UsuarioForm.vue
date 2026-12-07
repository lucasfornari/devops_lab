<script setup lang="ts">
import { ref, watch } from 'vue'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import Select from 'primevue/select'
import type { NovoUsuario, Papel, Usuario } from '@/types'
import CampoSenha from '@/components/CampoSenha.vue'
import { opcoesDe, ROTULOS_PAPEL } from '@/utils/rotulos'

const props = defineProps<{ usuario: Usuario | null; salvando: boolean; ehVoceMesmo?: boolean }>()
const emit = defineEmits<{ salvar: [dados: NovoUsuario]; cancelar: [] }>()

const nome = ref('')
const email = ref('')
const senha = ref('')
const papel = ref<Papel>('USUARIO')

const opcoesPapel = opcoesDe(ROTULOS_PAPEL)

watch(
  () => props.usuario,
  (usuario) => {
    nome.value = usuario?.nome ?? ''
    email.value = usuario?.email ?? ''
    papel.value = usuario?.papel ?? 'USUARIO'
    senha.value = ''
  },
  { immediate: true },
)

function enviar() {
  emit('salvar', { nome: nome.value, email: email.value, senha: senha.value, papel: papel.value })
}
</script>

<template>
  <form class="grid md:grid-cols-2 gap-4" @submit.prevent="enviar">
    <div class="flex flex-col gap-2">
      <label for="usuario-nome" class="font-medium">Nome</label>
      <InputText id="usuario-nome" v-model="nome" required maxlength="120" fluid />
    </div>
    <div class="flex flex-col gap-2">
      <label for="usuario-email" class="font-medium">E-mail</label>
      <InputText id="usuario-email" v-model="email" type="email" required maxlength="160" fluid />
    </div>
    <div class="flex flex-col gap-2">
      <label for="usuario-senha" class="font-medium">Senha</label>
      <CampoSenha
        id="usuario-senha"
        v-model="senha"
        :required="!usuario"
        minlength="6"
        maxlength="72"
        :placeholder="usuario ? 'Deixe em branco para manter' : 'Mínimo de 6 caracteres'"
        autocomplete="new-password"
      />
    </div>
    <div class="flex flex-col gap-2">
      <label for="usuario-papel" class="font-medium">Papel</label>
      <Select
        v-model="papel"
        label-id="usuario-papel"
        :options="opcoesPapel"
        option-label="rotulo"
        option-value="valor"
        :disabled="ehVoceMesmo"
        fluid
      />
      <small v-if="ehVoceMesmo" class="text-muted-color">
        <i class="pi pi-lock !text-xs mr-1"></i>Você não pode alterar o seu próprio papel.
      </small>
    </div>
    <div class="md:col-span-2 flex justify-end gap-2 pt-2">
      <Button severity="secondary" variant="text" rounded @click="emit('cancelar')">Cancelar</Button>
      <Button type="submit" rounded :disabled="salvando">
        <i class="pi pi-check"></i>{{ usuario ? 'Salvar alterações' : 'Criar usuário' }}
      </Button>
    </div>
  </form>
</template>
