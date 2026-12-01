import { api } from './api'
import type { Dashboard } from '@/types'

export function consultarDashboard(dias = 30) {
  return api.get<Dashboard>('/dashboard', { dias })
}
