import { CallHandler, ExecutionContext, HttpException, Injectable, NestInterceptor } from '@nestjs/common';
import { AcaoAuditoria } from '@prisma/client';
import { catchError, Observable, tap, throwError } from 'rxjs';

import { AuditoriaService, removerCamposSensiveis } from './auditoria.service';
import { RequisicaoAuditada } from './auditoria.types';

const ACAO_POR_METODO: Record<string, AcaoAuditoria> = {
    POST: AcaoAuditoria.CRIAR,
    PUT: AcaoAuditoria.ATUALIZAR,
    PATCH: AcaoAuditoria.ATUALIZAR,
    DELETE: AcaoAuditoria.EXCLUIR,
};

const NOMES_ENTIDADE: Record<string, string> = {
    chamados: 'chamado',
    usuarios: 'usuário',
    categorias: 'categoria',
    prioridades: 'prioridade',
    tipos: 'tipo de chamado',
};

const VERBOS: Partial<Record<AcaoAuditoria, [string, string]>> = {
    CRIAR: ['Criou', 'Tentou criar'],
    ATUALIZAR: ['Alterou', 'Tentou alterar'],
    EXCLUIR: ['Excluiu', 'Tentou excluir'],
};

export function statusDoErro(erro: unknown): number {
    return erro instanceof HttpException ? erro.getStatus() : 500;
}

export function mensagemDoErro(erro: unknown): string {
    if (!(erro instanceof HttpException)) return 'erro interno do servidor';
    const corpo = erro.getResponse();
    const mensagem = typeof corpo === 'object' && corpo && 'message' in corpo ? corpo.message : corpo;
    return Array.isArray(mensagem) ? mensagem.join(', ') : String(mensagem);
}

@Injectable()
export class AuditoriaInterceptor implements NestInterceptor {
    constructor(private readonly auditoria: AuditoriaService) {}

    intercept(contexto: ExecutionContext, next: CallHandler): Observable<unknown> {
        const req = contexto.switchToHttp().getRequest<RequisicaoAuditada>();
        const acao = ACAO_POR_METODO[req.method];
        if (!acao) return next.handle();

        const rota = (req.route?.path ?? req.path).replace(/^\/api\//, '');

        return next.handle().pipe(
            tap((resposta) => {
                void this.auditoria.registrar(this.montarEvento(req, rota, acao, true, resposta));
            }),
            catchError((erro: unknown) => {
                req.auditado = true;
                void this.auditoria.registrar({
                    ...this.montarEvento(req, rota, acao, false, undefined),
                    sucesso: false,
                    status: statusDoErro(erro),
                    detalhes: { ...this.corpoSeguro(req), erro: mensagemDoErro(erro) },
                });
                return throwError(() => erro);
            }),
        );
    }

    private montarEvento(
        req: RequisicaoAuditada,
        rota: string,
        acao: AcaoAuditoria,
        sucesso: boolean,
        resposta: unknown,
    ) {
        const corpo = this.corpoSeguro(req);
        const dados = (resposta ?? {}) as { id?: number; usuario?: { id: number; email: string } };
        const emailInformado = typeof req.body?.email === 'string' ? req.body.email : null;

        if (rota === 'auth/login') {
            return {
                acao: sucesso ? AcaoAuditoria.LOGIN : AcaoAuditoria.LOGIN_FALHOU,
                entidade: 'auth',
                descricao: sucesso ? 'Entrou no sistema' : `Tentativa de login falhou para ${emailInformado}`,
                usuarioId: dados.usuario?.id ?? null,
                usuarioEmail: emailInformado,
                status: 200,
                detalhes: { email: emailInformado },
            };
        }
        if (rota === 'auth/logout') {
            return {
                acao: AcaoAuditoria.LOGOUT,
                entidade: 'auth',
                descricao: 'Saiu do sistema (sessões encerradas)',
                usuarioId: req.usuario?.id ?? null,
                usuarioEmail: req.usuario?.email ?? null,
                status: 204,
            };
        }
        if (rota === 'auth/registrar') {
            return {
                acao: AcaoAuditoria.REGISTRO,
                entidade: 'auth',
                entidadeId: dados.usuario?.id,
                descricao: sucesso ? 'Criou a própria conta' : `Tentativa de cadastro falhou para ${emailInformado}`,
                usuarioId: dados.usuario?.id ?? null,
                usuarioEmail: emailInformado,
                status: 201,
                detalhes: corpo,
            };
        }

        const [recurso, , subrecurso] = rota.split('/');
        const entidadeId = req.params?.id ?? dados.id ?? null;
        const nome = NOMES_ENTIDADE[recurso] ?? recurso;
        const [verbo, verboFalha] = VERBOS[acao] ?? ['Alterou', 'Tentou alterar'];
        const sufixo = entidadeId ? ` #${entidadeId}` : '';
        let descricao = `${sucesso ? verbo : verboFalha} ${nome}${sufixo}`;
        if (subrecurso === 'comentarios') descricao = `${sucesso ? 'Comentou' : 'Tentou comentar'} no chamado${sufixo}`;
        if (subrecurso === 'status') {
            descricao = `${sucesso ? 'Alterou' : 'Tentou alterar'} o status do chamado${sufixo} para ${req.body?.status}`;
        }
        if (subrecurso === 'responsavel') {
            descricao = `${sucesso ? 'Alterou' : 'Tentou alterar'} o responsável do chamado${sufixo}`;
        }

        return {
            acao,
            entidade: recurso,
            entidadeId,
            descricao,
            usuarioId: req.usuario?.id ?? null,
            usuarioEmail: req.usuario?.email ?? null,
            status: acao === AcaoAuditoria.CRIAR ? 201 : 200,
            detalhes: Object.keys(corpo).length ? corpo : undefined,
        };
    }

    private corpoSeguro(req: RequisicaoAuditada): Record<string, unknown> {
        return req.body && typeof req.body === 'object'
            ? (removerCamposSensiveis(req.body) as Record<string, unknown>)
            : {};
    }
}
