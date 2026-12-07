import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Papel } from '@prisma/client';

import { PermitirPapeis } from '../autenticacao/autenticacao.decorators';
import { DashboardService } from './dashboard.service';
import { ConsultarDashboardDto } from './dto/consultar-dashboard.dto';
import { DashboardDto } from './dto/dashboard-resposta.dto';

@ApiTags('Dashboard')
@Controller('dashboard')
@ApiBearerAuth()
@PermitirPapeis(Papel.ADMIN)
export class DashboardController {
    constructor(private readonly dashboardService: DashboardService) {}

    @Get()
    @ApiOperation({ summary: 'Indicadores e gráficos dos chamados (ADMIN)' })
    @ApiOkResponse({ type: DashboardDto })
    consultar(@Query() filtros: ConsultarDashboardDto) {
        return this.dashboardService.consultar(filtros.dias);
    }
}
