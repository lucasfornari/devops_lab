<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import IconField from 'primevue/iconfield'
import InputIcon from 'primevue/inputicon'
import InputText from 'primevue/inputtext'
import { useAuthStore } from '@/stores/auth'
import type { AuthResposta } from '@/types'
import AlertError from '@/components/AlertError.vue'
import CampoSenha from '@/components/CampoSenha.vue'

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()

const email = ref('')
const senha = ref('')
const carregando = ref(false)
const erro = ref('')

async function entrar() {
  if (carregando.value) return
  carregando.value = true
  erro.value = ''
  try {
    const r = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.value, senha: senha.value }),
    })
    if (r.status === 401) throw new Error('Credenciais inválidas.')
    if (r.status === 429) throw new Error('Muitas tentativas seguidas. Aguarde um minuto e tente de novo.')
    if (!r.ok) throw new Error('Não foi possível entrar.')
    const d: AuthResposta = await r.json()
    auth.iniciarSessao(d)
    const destino = route.query.redirecionar
    router.push(typeof destino === 'string' ? destino : { name: 'chamados' })
  } catch (e) {
    erro.value = (e instanceof Error && e.message) || 'Falha de comunicação.'
  } finally {
    senha.value = ''
    carregando.value = false
  }
}
</script>

<template>
  <form class="flex flex-col gap-5" @submit.prevent="entrar">
    <div class="flex flex-col gap-2">
      <label for="email" class="font-medium">E-mail</label>
      <IconField>
        <InputIcon class="pi pi-envelope" />
        <InputText id="email" v-model="email" type="email" required maxlength="160" autocomplete="username" fluid />
      </IconField>
    </div>

    <div class="flex flex-col gap-2">
      <label for="senha" class="font-medium">Senha</label>
      <CampoSenha id="senha" v-model="senha" required maxlength="72" autocomplete="current-password" />
    </div>

    <AlertError v-if="erro" :mensagem="erro" />

    <Button :disabled="carregando" type="submit" size="large" rounded>
      <i class="pi" :class="carregando ? 'pi-spin pi-spinner' : 'pi-sign-in'"></i>
      {{ carregando ? 'Entrando...' : 'Entrar' }}
    </Button>
  </form>
</template>
