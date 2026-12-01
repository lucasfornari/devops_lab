<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import IconField from 'primevue/iconfield'
import InputIcon from 'primevue/inputicon'
import InputText from 'primevue/inputtext'
import { useAuthStore } from '@/stores/auth'
import type { AuthResposta } from '@/types'
import AlertError from '@/components/AlertError.vue'
import CampoSenha from '@/components/CampoSenha.vue'

const auth = useAuthStore()
const router = useRouter()

const nome = ref('')
const email = ref('')
const senha = ref('')
const carregando = ref(false)
const erro = ref('')

async function registrar() {
  if (carregando.value) return
  carregando.value = true
  erro.value = ''
  try {
    const r = await fetch('/api/auth/registrar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nome: nome.value, email: email.value, senha: senha.value }),
    })
    if (!r.ok) {
      const corpo = await r.json().catch(() => null)
      throw new Error(corpo?.message ?? 'Não foi possível criar a conta.')
    }
    const d: AuthResposta = await r.json()
    auth.iniciarSessao(d)
    router.push({ name: 'chamados' })
  } catch (e) {
    erro.value = (e instanceof Error && e.message) || 'Falha de comunicação.'
  } finally {
    senha.value = ''
    carregando.value = false
  }
}
</script>

<template>
  <form class="flex flex-col gap-5" @submit.prevent="registrar">
    <div class="flex flex-col gap-2">
      <label for="nome" class="font-medium">Nome</label>
      <IconField>
        <InputIcon class="pi pi-user" />
        <InputText id="nome" v-model="nome" required maxlength="120" autocomplete="name" fluid />
      </IconField>
    </div>

    <div class="flex flex-col gap-2">
      <label for="email" class="font-medium">E-mail</label>
      <IconField>
        <InputIcon class="pi pi-envelope" />
        <InputText id="email" v-model="email" type="email" required maxlength="160" autocomplete="username" fluid />
      </IconField>
    </div>

    <div class="flex flex-col gap-2">
      <label for="senha" class="font-medium">Senha</label>
      <CampoSenha id="senha" v-model="senha" required minlength="6" maxlength="72" autocomplete="new-password" />
    </div>

    <AlertError v-if="erro" :mensagem="erro" />

    <Button :disabled="carregando" type="submit" size="large" rounded>
      <i class="pi" :class="carregando ? 'pi-spin pi-spinner' : 'pi-user-plus'"></i>
      {{ carregando ? 'Criando conta...' : 'Criar conta' }}
    </Button>
  </form>
</template>
