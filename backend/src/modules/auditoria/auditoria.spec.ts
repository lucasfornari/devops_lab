import { CallHandler, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { AcaoAuditoria } from '@prisma/client';
import { lastValueFrom, of, throwError } from 'rxjs';

import { AuditoriaInterceptor } from './auditoria.interceptor';
import { AuditoriaService, removerCamposSensiveis } from './auditoria.service';

function contextoCom(req: object): ExecutionContext {
    return { switchToHttp: () => ({ getRequest: () => req }) } as unknown as ExecutionContext;
}

describe('auditoria', () => {
    const auditoria = { registrar: jest.fn() };
    const interceptor = new AuditoriaInterceptor(auditoria as unknown as AuditoriaService);

    beforeEach(() => jest.clearAllMocks());

    it('remove senha e tokens dos detalhes, inclusive aninhados', () => {
        expect(
            removerCamposSensiveis({ nome: 'Ana', senha: '123', dados: { accessToken: 'x', papel: 'ADMIN' } }),
        ).toEqual({ nome: 'Ana', dados: { papel: 'ADMIN' } });
    });

    it('não registra requisições GET', async () => {
        const next: CallHandler = { handle: () => of([]) };
        await lastValueFrom(interceptor.intercept(contextoCom({ method: 'GET', path: '/api/chamados' }), next));
        expect(auditoria.registrar).not.toHaveBeenCalled();
    });

    it('registra login com falha sem guardar a senha', async () => {
        const req = { method: 'POST', route: { path: '/api/auth/login' }, body: { email: 'a@a.com', senha: 'errada' } };
        const next: CallHandler = { handle: () => throwError(() => new UnauthorizedException('email ou senha inválidos')) };

        await expect(lastValueFrom(interceptor.intercept(contextoCom(req), next))).rejects.toThrow(UnauthorizedException);

        const evento = auditoria.registrar.mock.calls[0][0];
        expect(evento).toMatchObject({ acao: AcaoAuditoria.LOGIN_FALHOU, sucesso: false, status: 401, usuarioEmail: 'a@a.com' });
        expect(JSON.stringify(evento)).not.toContain('errada');
    });

    it('descreve a mudança de status com o id do chamado e o usuário', async () => {
        const req = {
            method: 'PATCH',
            route: { path: '/api/chamados/:id/status' },
            params: { id: '5' },
            body: { status: 'RESOLVIDO' },
            usuario: { id: 2, email: 'agente@local.dev' },
        };
        const next: CallHandler = { handle: () => of({ id: 5 }) };
        await lastValueFrom(interceptor.intercept(contextoCom(req), next));
        expect(auditoria.registrar).toHaveBeenCalledWith(
            expect.objectContaining({
                acao: AcaoAuditoria.ATUALIZAR,
                entidade: 'chamados',
                entidadeId: '5',
                usuarioId: 2,
                descricao: 'Alterou o status do chamado #5 para RESOLVIDO',
            }),
        );
    });
});
