import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER } from '@nestjs/core';
import { SaudeController } from './saude.controller';

import { AuditoriaModule } from './modules/auditoria/auditoria.module';
import { AutenticacaoModule } from './modules/autenticacao/autenticacao.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { EventosModule } from './modules/eventos/eventos.module';
import { PrioridadesModule } from './modules/prioridades/prioridades.module';
import { TiposModule } from './modules/tipos/tipos.module';
import { FiltroDeErros } from './shared/filtros/filtro-de-erros';
import { CategoriasModule } from './modules/categorias/categorias.module';
import { ChamadosModule } from './modules/chamados/chamados.module';
import { validarVariaveisDeAmbiente } from './shared/configuracao/validar-variaveis-de-ambiente';
import { PrismaModule } from './shared/prisma/prisma.module';
import { UsuariosModule } from './modules/usuarios/usuarios.module';

@Module({
    imports: [
        ConfigModule.forRoot({ isGlobal: true, validate: validarVariaveisDeAmbiente }),
        PrismaModule,
        AuditoriaModule,
        EventosModule,
        AutenticacaoModule,
        UsuariosModule,
        CategoriasModule,
        ChamadosModule,
        PrioridadesModule,
        TiposModule,
        DashboardModule,
    ],
    controllers: [SaudeController],
    providers: [{ provide: APP_FILTER, useClass: FiltroDeErros }],
})
export class AppModule {}
