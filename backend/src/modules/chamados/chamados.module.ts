import { Module } from '@nestjs/common';

import { PrioridadesModule } from '../prioridades/prioridades.module';
import { ChamadosController } from './chamados.controller';
import { ChamadosService } from './chamados.service';

@Module({ imports: [PrioridadesModule], controllers: [ChamadosController], providers: [ChamadosService] })
export class ChamadosModule {}
