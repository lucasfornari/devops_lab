import { Controller, MessageEvent, Sse } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiProduces, ApiTags } from '@nestjs/swagger';
import { Papel } from '@prisma/client';
import { filter, interval, map, merge, Observable, takeUntil } from 'rxjs';

import { UsuarioAtual } from '../autenticacao/autenticacao.decorators';
import { UsuarioAutenticado } from '../autenticacao/autenticacao.types';
import { EventoChamadoDto } from './dto/evento-chamado.dto';
import { EventosService } from './eventos.service';

// Proxies (nginx, Ingress) fecham conexões paradas; um "ping" periódico mantém o stream aberto.
const INTERVALO_PING_MS = 25000;

@ApiTags('Eventos')
@Controller('eventos')
@ApiBearerAuth()
export class EventosController {
    constructor(private readonly eventosService: EventosService) {}

    @Sse()
    @ApiOperation({ summary: 'Stream SSE com as mudanças nos chamados que o usuário pode ver' })
    @ApiProduces('text/event-stream')
    @ApiOkResponse({ type: EventoChamadoDto })
    acompanhar(@UsuarioAtual() usuario: UsuarioAutenticado): Observable<MessageEvent> {
        const eventos = this.eventosService.eventos$.pipe(
            filter((evento) => this.podeVer(usuario, evento)),
            map((evento): MessageEvent => ({ type: 'chamado', data: evento })),
        );
        const ping = interval(INTERVALO_PING_MS).pipe(map((): MessageEvent => ({ type: 'ping', data: '' })));
        // No desligamento do pod (SIGTERM), encerra os streams para o servidor fechar sem esperar.
        return merge(eventos, ping).pipe(takeUntil(this.eventosService.encerrado$));
    }

    private podeVer(usuario: UsuarioAutenticado, evento: EventoChamadoDto): boolean {
        return usuario.papel !== Papel.USUARIO || evento.solicitanteId === usuario.id;
    }
}
