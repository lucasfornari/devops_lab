import { ref } from 'vue'
import { defineStore } from 'pinia'
import { obterToken } from '@/services/token'
import type { EventoChamado } from '@/types'

const ESPERA_PARA_RECONECTAR_MS = 5000

// O EventSource do navegador não envia o header Authorization, por isso o stream SSE é lido com fetch.
export const useEventosStore = defineStore('eventos', () => {
  const ultimo = ref<EventoChamado | null>(null)
  const conectado = ref(false)
  let controle: AbortController | null = null
  let reconexao: ReturnType<typeof setTimeout> | undefined

  function tratarBloco(bloco: string) {
    const linhas = bloco.split('\n')
    const tipo = linhas.find((linha) => linha.startsWith('event: '))?.slice(7)
    const dados = linhas.find((linha) => linha.startsWith('data: '))?.slice(6)
    if (tipo === 'chamado' && dados) {
      ultimo.value = JSON.parse(dados)
    }
  }

  async function lerStream(sinal: AbortSignal) {
    const r = await fetch('/api/eventos', {
      headers: { Authorization: `Bearer ${obterToken()}` },
      signal: sinal,
    })
    if (r.status === 401) throw new Error('sessão inválida')
    if (!r.ok || !r.body) throw new Error(`erro ${r.status}`)

    conectado.value = true
    const leitor = r.body.pipeThrough(new TextDecoderStream()).getReader()
    let pendente = ''
    while (true) {
      const { value, done } = await leitor.read()
      if (done) break
      pendente += value
      const blocos = pendente.split('\n\n')
      pendente = blocos.pop() ?? ''
      blocos.forEach(tratarBloco)
    }
  }

  async function conectar() {
    desconectar()
    const atual = new AbortController()
    controle = atual
    try {
      await lerStream(atual.signal)
    } catch (e) {
      if (e instanceof Error && e.message === 'sessão inválida') return
    } finally {
      conectado.value = false
    }
    if (!atual.signal.aborted) {
      reconexao = setTimeout(conectar, ESPERA_PARA_RECONECTAR_MS)
    }
  }

  function desconectar() {
    clearTimeout(reconexao)
    controle?.abort()
    controle = null
  }

  return { ultimo, conectado, conectar, desconectar }
})
