import {
    ArgumentsHost,
    Catch,
    ExceptionFilter,
    HttpException,
    HttpStatus,
    Injectable,
} from '@nestjs/common';
import { AcaoAuditoria, Prisma } from '@prisma/client';

import { AuditoriaService } from '../../modules/auditoria/auditoria.service';
import { RequisicaoAuditada } from '../../modules/auditoria/auditoria.types';

@Catch()
@Injectable()
export class FiltroDeErros implements ExceptionFilter {
    constructor(private readonly auditoria: AuditoriaService) {}

    catch(erro: unknown, host: ArgumentsHost): void {
        const resposta = host.switchToHttp().getResponse();
        const resultado = this.converterErro(erro);

        // 401/403 dos guards acontecem antes do interceptor de auditoria.
        const req = host.switchToHttp().getRequest<RequisicaoAuditada>();
        if ((resultado.status === 401 || resultado.status === 403) && !req.auditado) {
            void this.auditoria.registrar({
                acao: AcaoAuditoria.ACESSO_NEGADO,
                entidade: (req.originalUrl ?? req.path).replace(/^\/api\//, '').split(/[/?]/)[0],
                descricao: `Acesso negado a ${req.method} ${(req.originalUrl ?? req.path).split('?')[0]}`,
                usuarioId: req.usuario?.id ?? null,
                usuarioEmail: req.usuario?.email ?? null,
                sucesso: false,
                status: resultado.status,
                detalhes: { motivo: resultado.message },
            });
        }

        if (resultado.status === 429) {
            const email = typeof req.body?.email === 'string' ? req.body.email : null;
            void this.auditoria.registrar({
                acao: AcaoAuditoria.TENTATIVAS_EXCEDIDAS,
                entidade: 'auth',
                descricao: `Bloqueado por excesso de tentativas em ${(req.originalUrl ?? req.path).split('?')[0]}`,
                usuarioEmail: email,
                sucesso: false,
                status: 429,
                detalhes: { email },
            });
        }

        resposta.status(resultado.status).json({
            status: 'error',
            message: resultado.message,
        });
    }

    private converterErro(erro: unknown): { status: number; message: string } {
        if (erro instanceof HttpException) {
            const status = erro.getStatus();
            const corpoDoErro = erro.getResponse();
            const message =
                typeof corpoDoErro === 'object' && corpoDoErro !== null && 'message' in corpoDoErro
                    ? (corpoDoErro as { message: string | string[] }).message
                    : corpoDoErro;

            return {
                status,
                message: Array.isArray(message) ? message.join(', ') : String(message),
            };
        }

        if (erro instanceof Prisma.PrismaClientKnownRequestError) {
            if (erro.code === 'P2025') {
                return { status: HttpStatus.NOT_FOUND, message: 'registro não encontrado' };
            }
            if (erro.code === 'P2002') {
                return { status: HttpStatus.CONFLICT, message: 'registro já existe' };
            }
            if (erro.code === 'P2003') {
                return { status: HttpStatus.BAD_REQUEST, message: 'referência inválida (registro relacionado não existe)' };
            }
        }

        console.error(erro);
        return {
            status: HttpStatus.INTERNAL_SERVER_ERROR,
            message: 'erro interno do servidor',
        };
    }
}
