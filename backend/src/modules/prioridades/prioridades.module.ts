import { Module } from '@nestjs/common';

import { PrioridadesController } from './prioridades.controller';
import { PrioridadesService } from './prioridades.service';

@Module({ controllers: [PrioridadesController], providers: [PrioridadesService], exports: [PrioridadesService] })
export class PrioridadesModule {}
