import { api } from './api'
import type { FiltrosLogs, PaginaLogs } from '@/types'

export function listarLogs(filtros: FiltrosLogs = {}) {
  return api.get<PaginaLogs>('/auditoria', filtros)
}
