import { UsuarioAutenticado } from '../autenticacao/autenticacao.types';

export interface RequisicaoAuditada {
    method: string;
    path: string;
    originalUrl?: string;
    route?: { path: string };
    params?: Record<string, string>;
    body?: Record<string, unknown> & { email?: unknown; status?: unknown };
    usuario?: UsuarioAutenticado;
    auditado?: boolean;
}
