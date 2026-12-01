import { AsyncLocalStorage } from 'node:async_hooks';

interface ContextoRequisicao {
    ip?: string;
    userAgent?: string;
}

export const contextoRequisicao = new AsyncLocalStorage<ContextoRequisicao>();

interface RequisicaoHttp {
    ip?: string;
    headers: { 'user-agent'?: string };
}

export function registrarContextoRequisicao(req: RequisicaoHttp, _res: unknown, next: () => void) {
    contextoRequisicao.run({ ip: req.ip, userAgent: req.headers['user-agent']?.slice(0, 300) }, next);
}
