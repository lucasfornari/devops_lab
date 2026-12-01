import type { Papel, PrioridadeChamado, StatusChamado } from '@/types'

type Severidade = 'secondary' | 'success' | 'info' | 'warn' | 'danger' | 'contrast'

export const ROTULOS_PAPEL: Record<Papel, string> = {
  USUARIO: 'Usuário',
  AGENTE: 'Atendente',
  ADMIN: 'Administrador',
}

export const SEVERIDADE_PAPEL: Record<Papel, Severidade> = {
  USUARIO: 'secondary',
  AGENTE: 'info',
  ADMIN: 'contrast',
}

export const ROTULOS_STATUS: Record<StatusChamado, string> = {
  ABERTO: 'Aberto',
  EM_ANDAMENTO: 'Em andamento',
  RESOLVIDO: 'Resolvido',
  FECHADO: 'Fechado',
}

export const SEVERIDADE_STATUS: Record<StatusChamado, Severidade> = {
  ABERTO: 'info',
  EM_ANDAMENTO: 'warn',
  RESOLVIDO: 'success',
  FECHADO: 'secondary',
}

export const ROTULOS_PRIORIDADE: Record<PrioridadeChamado, string> = {
  BAIXA: 'Baixa',
  MEDIA: 'Média',
  ALTA: 'Alta',
}

export const SEVERIDADE_PRIORIDADE: Record<PrioridadeChamado, Severidade> = {
  BAIXA: 'secondary',
  MEDIA: 'info',
  ALTA: 'danger',
}

export function opcoesDe<T extends string>(rotulos: Record<T, string>) {
  return (Object.entries(rotulos) as [T, string][]).map(([valor, rotulo]) => ({ valor, rotulo }))
}
