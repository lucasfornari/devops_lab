import type { AcaoAuditoria, Papel, StatusChamado, TipoEvento } from '@/types'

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

export const ROTULOS_ACAO: Record<AcaoAuditoria, string> = {
  LOGIN: 'Login',
  LOGIN_FALHOU: 'Login falhou',
  REGISTRO: 'Cadastro',
  CRIAR: 'Criação',
  ATUALIZAR: 'Alteração',
  EXCLUIR: 'Exclusão',
  ACESSO_NEGADO: 'Acesso negado',
  LOGOUT: 'Logout',
  TENTATIVAS_EXCEDIDAS: 'Tentativas excedidas',
}

export const SEVERIDADE_ACAO: Record<AcaoAuditoria, Severidade> = {
  LOGIN: 'success',
  LOGIN_FALHOU: 'danger',
  REGISTRO: 'info',
  CRIAR: 'info',
  ATUALIZAR: 'warn',
  EXCLUIR: 'danger',
  ACESSO_NEGADO: 'danger',
  LOGOUT: 'secondary',
  TENTATIVAS_EXCEDIDAS: 'danger',
}

export const ROTULOS_EVENTO: Record<TipoEvento, string> = {
  CHAMADO_CRIADO: 'Novo chamado',
  CHAMADO_ATUALIZADO: 'Chamado atualizado',
  CHAMADO_EXCLUIDO: 'Chamado excluído',
  COMENTARIO_ADICIONADO: 'Novo comentário',
}

export const ROTULOS_ENTIDADE: Record<string, string> = {
  auth: 'Autenticação',
  chamados: 'Chamados',
  usuarios: 'Usuários',
  categorias: 'Categorias',
  prioridades: 'Prioridades',
  tipos: 'Tipos',
  auditoria: 'Auditoria',
  dashboard: 'Dashboard',
}

export const PALETA_CORES = [
  '#64748b', '#ef4444', '#f97316', '#f59e0b', '#eab308', '#84cc16', '#10b981',
  '#14b8a6', '#06b6d4', '#0ea5e9', '#3b82f6', '#6366f1', '#8b5cf6', '#ec4899',
]

export const ICONES = [
  'pi-tag', 'pi-desktop', 'pi-code', 'pi-wifi', 'pi-key', 'pi-print', 'pi-mobile', 'pi-server',
  'pi-database', 'pi-cloud', 'pi-envelope', 'pi-phone', 'pi-lock', 'pi-shield', 'pi-user',
  'pi-users', 'pi-wrench', 'pi-cog', 'pi-bolt', 'pi-box', 'pi-building', 'pi-car', 'pi-wallet',
  'pi-file', 'pi-folder', 'pi-calendar', 'pi-inbox', 'pi-circle', 'pi-exclamation-triangle',
  'pi-question-circle', 'pi-lightbulb', 'pi-star', 'pi-heart', 'pi-flag', 'pi-bug', 'pi-sitemap',
]

export function opcoesDe<T extends string>(rotulos: Record<T, string>) {
  return (Object.entries(rotulos) as [T, string][]).map(([valor, rotulo]) => ({ valor, rotulo }))
}
