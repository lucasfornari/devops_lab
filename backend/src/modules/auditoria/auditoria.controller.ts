import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Papel } from '@prisma/client';

import { PermitirPapeis } from '../autenticacao/autenticacao.decorators';
import { AuditoriaService } from './auditoria.service';
import { ListarLogsDto } from './dto/listar-logs.dto';
import { PaginaLogsDto } from './dto/log-resposta.dto';

@ApiTags('Auditoria')
@Controller('auditoria')
@ApiBearerAuth()
@PermitirPapeis(Papel.ADMIN)
export class AuditoriaController {
    constructor(private readonly auditoriaService: AuditoriaService) {}

    @Get()
    @ApiOperation({ summary: 'Lista os logs de auditoria, paginados e filtrados (ADMIN)' })
    @ApiOkResponse({ type: PaginaLogsDto })
    listar(@Query() filtros: ListarLogsDto) {
        return this.auditoriaService.listar(filtros);
    }
}
