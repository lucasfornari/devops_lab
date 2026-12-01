import { BadRequestException, ConflictException } from '@nestjs/common';

import { PrismaService } from '../../shared/prisma/prisma.service';
import { PrioridadesService } from './prioridades.service';

describe('PrioridadesService', () => {
    const prisma = {
        prioridade: { findUnique: jest.fn(), findFirst: jest.fn(), delete: jest.fn() },
        chamado: { count: jest.fn() },
    };
    const service = new PrioridadesService(prisma as unknown as PrismaService);

    beforeEach(() => jest.clearAllMocks());

    it('não exclui a prioridade padrão', async () => {
        prisma.prioridade.findUnique.mockResolvedValue({ id: 2, padrao: true });
        await expect(service.excluir(2)).rejects.toThrow(BadRequestException);
        expect(prisma.prioridade.delete).not.toHaveBeenCalled();
    });

    it('não exclui prioridade usada por chamados', async () => {
        prisma.prioridade.findUnique.mockResolvedValue({ id: 3, padrao: false });
        prisma.chamado.count.mockResolvedValue(4);
        await expect(service.excluir(3)).rejects.toThrow(ConflictException);
    });

    it('usa a prioridade padrão, ou a de menor nível se não houver padrão', async () => {
        prisma.prioridade.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 1 });
        await expect(service.idPadrao()).resolves.toBe(1);
    });
});
