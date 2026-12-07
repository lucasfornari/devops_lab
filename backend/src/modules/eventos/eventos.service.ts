import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Client } from 'pg';
import { Subject } from 'rxjs';

import { PrismaService } from '../../shared/prisma/prisma.service';
import { EventoChamadoDto } from './dto/evento-chamado.dto';

const CANAL = 'eventos_chamados';
const ESPERA_PARA_RECONECTAR_MS = 5000;

// Cada réplica do backend escuta o mesmo canal do Postgres (LISTEN). Quem grava avisa com NOTIFY,
// e o banco entrega o aviso a todas as réplicas: assim o evento chega ao navegador
// não importa em qual pod ele está conectado.
@Injectable()
export class EventosService implements OnModuleInit, OnModuleDestroy {
    readonly eventos$ = new Subject<EventoChamadoDto>();
    readonly encerrado$ = new Subject<void>();
    private readonly logger = new Logger(EventosService.name);
    private cliente?: Client;
    private reconexao?: NodeJS.Timeout;
    private encerrando = false;

    constructor(private readonly prisma: PrismaService) {}

    async onModuleInit(): Promise<void> {
        await this.escutar();
    }

    async onModuleDestroy(): Promise<void> {
        this.encerrando = true;
        clearTimeout(this.reconexao);
        this.encerrado$.next();
        this.eventos$.complete();
        await this.cliente?.end().catch(() => undefined);
    }

    // Nunca derruba a requisição: se o aviso falhar, a alteração já foi salva no banco.
    async publicar(evento: EventoChamadoDto): Promise<void> {
        try {
            await this.prisma.$executeRaw`SELECT pg_notify(${CANAL}, ${JSON.stringify(evento)})`;
        } catch (erro) {
            this.logger.error(`falha ao publicar evento: ${String(erro)}`);
        }
    }

    private async escutar(): Promise<void> {
        const cliente = new Client({ connectionString: process.env.DATABASE_URL });
        cliente.on('notification', (mensagem) => {
            if (mensagem.channel === CANAL && mensagem.payload) {
                this.eventos$.next(JSON.parse(mensagem.payload) as EventoChamadoDto);
            }
        });
        cliente.on('error', (erro) => this.reconectar(erro));
        cliente.on('end', () => this.reconectar('conexão encerrada'));

        try {
            await cliente.connect();
            await cliente.query(`LISTEN ${CANAL}`);
            this.cliente = cliente;
        } catch (erro) {
            this.reconectar(erro);
        }
    }

    private reconectar(erro: unknown): void {
        if (this.encerrando || this.reconexao) return;
        this.logger.warn(`conexão de eventos perdida (${String(erro)}), tentando de novo em 5s`);
        const antigo = this.cliente;
        this.cliente = undefined;
        antigo?.removeAllListeners('end');
        void antigo?.end().catch(() => undefined);
        this.reconexao = setTimeout(() => {
            this.reconexao = undefined;
            void this.escutar();
        }, ESPERA_PARA_RECONECTAR_MS);
    }
}
