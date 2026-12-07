import { api } from './api'
import type { DadosTipo, TipoChamado } from '@/types'

export function listarTipos() {
  return api.get<TipoChamado[]>('/tipos')
}

export function criarTipo(dados: DadosTipo) {
  return api.post<TipoChamado>('/tipos', dados)
}

export function atualizarTipo(id: number, dados: DadosTipo) {
  return api.patch<TipoChamado>(`/tipos/${id}`, dados)
}

export function excluirTipo(id: number) {
  return api.delete(`/tipos/${id}`)
}
