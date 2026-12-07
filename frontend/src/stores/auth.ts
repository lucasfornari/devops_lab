import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { aoSairEmOutraAba, definirToken, limparToken, obterToken } from '@/services/token'
import type { AuthResposta, Usuario } from '@/types'
import { ehEquipeSuporte as verificarEquipeSuporte } from '@/utils/permissoes'

export const useAuthStore = defineStore('auth', () => {
  const token = ref(obterToken() ?? '')
  const usuario = ref<Usuario | null>(null)

  const estaAutenticado = computed(() => !!token.value)
  const ehAdmin = computed(() => usuario.value?.papel === 'ADMIN')
  const ehEquipeSuporte = computed(() => verificarEquipeSuporte(usuario.value))

  function iniciarSessao(dados: AuthResposta) {
    token.value = dados.accessToken
    usuario.value = dados.usuario
    definirToken(dados.accessToken)
  }

  async function conferirSessao() {
    const r = await fetch('/api/auth/me', {
      headers: { Authorization: `Bearer ${token.value}` },
    })
    if (r.status === 401) {
      sair()
      throw new Error('Sessão inválida.')
    }
    if (!r.ok) throw new Error('Falha ao consultar sessão.')
    usuario.value = await r.json()
  }

  function sair() {
    token.value = ''
    usuario.value = null
    limparToken()
  }

  // Avisa o backend para invalidar o token; mesmo se a rede falhar, a sessão local é encerrada.
  async function encerrarSessao() {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token.value}` },
      })
    } catch {
      // sem rede: o token expira sozinho
    } finally {
      sair()
    }
  }

  aoSairEmOutraAba(() => {
    sair()
    window.location.assign('/login')
  })

  return {
    token,
    usuario,
    estaAutenticado,
    ehAdmin,
    ehEquipeSuporte,
    iniciarSessao,
    conferirSessao,
    sair,
    encerrarSessao,
  }
})
