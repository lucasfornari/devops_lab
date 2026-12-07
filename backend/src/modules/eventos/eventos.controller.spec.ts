import { MessageEvent } from '@nestjs/common';
import { Papel } from '@prisma/client';
import { Subject } from 'rxjs';

import { EventoChamadoDto, TipoEvento } from './dto/evento-chamado.dto';
import { EventosController } from './eventos.controller';
import { EventosService } from './eventos.service';

describe('EventosController', () => {
    const eventos$ = new Subject<EventoChamadoDto>();
    const encerrado$ = new Subject<void>();
    const controller = new EventosController({ eventos$, encerrado$ } as unknown as EventosService);

    const eventoDoChamado = (solicitanteId: number): EventoChamadoDto => ({
        tipo: TipoEvento.COMENTARIO_ADICIONADO,
        chamadoId: 1,
        titulo: 'Chamado',
        solicitanteId,
        autorId: 3,
    });

    function receber(papel: Papel, id: number) {
        const recebidos: MessageEvent[] = [];
        const inscricao = controller.acompanhar({ id, papel }).subscribe((evento) => recebidos.push(evento));
        eventos$.next(eventoDoChamado(7));
        eventos$.next(eventoDoChamado(8));
        inscricao.unsubscribe();
        return recebidos.map((evento) => (evento.data as EventoChamadoDto).solicitanteId);
    }

    it('USUARIO recebe só eventos dos próprios chamados', () => {
        expect(receber(Papel.USUARIO, 7)).toEqual([7]);
    });

    it('AGENTE recebe eventos de todos os chamados', () => {
        expect(receber(Papel.AGENTE, 3)).toEqual([7, 8]);
    });

    it('encerra o stream quando o servidor está desligando', () => {
        let terminou = false;
        controller.acompanhar({ id: 3, papel: Papel.ADMIN }).subscribe({ complete: () => (terminou = true) });
        encerrado$.next();
        expect(terminou).toBe(true);
    });
});
