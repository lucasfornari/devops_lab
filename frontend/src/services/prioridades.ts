import { api } from './api'
import type { DadosPrioridade, Prioridade } from '@/types'

export function listarPrioridades() {
  return api.get<Prioridade[]>('/prioridades')
}

export function criarPrioridade(dados: DadosPrioridade) {
  return api.post<Prioridade>('/prioridades', dados)
}

export function atualizarPrioridade(id: number, dados: DadosPrioridade) {
  return api.patch<Prioridade>(`/prioridades/${id}`, dados)
}

export function excluirPrioridade(id: number) {
  return api.delete(`/prioridades/${id}`)
}
