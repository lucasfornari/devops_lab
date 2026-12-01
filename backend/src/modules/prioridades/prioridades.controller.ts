import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import {
    ApiBearerAuth,
    ApiCreatedResponse,
    ApiNoContentResponse,
    ApiOkResponse,
    ApiOperation,
    ApiTags,
} from '@nestjs/swagger';
import { Papel } from '@prisma/client';

import { PermitirPapeis } from '../autenticacao/autenticacao.decorators';
import { PrioridadeDto } from './dto/prioridade-resposta.dto';
import { SalvarPrioridadeDto } from './dto/salvar-prioridade.dto';
import { PrioridadesService } from './prioridades.service';

@ApiTags('Prioridades')
@Controller('prioridades')
@ApiBearerAuth()
export class PrioridadesController {
    constructor(private readonly prioridadesService: PrioridadesService) {}

    @Get()
    @ApiOperation({ summary: 'Lista as prioridades da menos para a mais urgente' })
    @ApiOkResponse({ type: [PrioridadeDto] })
    listar() {
        return this.prioridadesService.listar();
    }

    @Post()
    @ApiOperation({ summary: 'Cria uma prioridade (ADMIN)' })
    @ApiCreatedResponse({ type: PrioridadeDto })
    @PermitirPapeis(Papel.ADMIN)
    criar(@Body() dados: SalvarPrioridadeDto) {
        return this.prioridadesService.criar(dados);
    }

    @Patch(':id')
    @ApiOperation({ summary: 'Altera nome, cor, nível ou padrão de uma prioridade (ADMIN)' })
    @ApiOkResponse({ type: PrioridadeDto })
    @PermitirPapeis(Papel.ADMIN)
    atualizar(@Param('id', ParseIntPipe) id: number, @Body() dados: SalvarPrioridadeDto) {
        return this.prioridadesService.atualizar(id, dados);
    }

    @Delete(':id')
    @HttpCode(204)
    @ApiOperation({ summary: 'Exclui uma prioridade sem chamados e que não seja a padrão (ADMIN)' })
    @ApiNoContentResponse()
    @PermitirPapeis(Papel.ADMIN)
    excluir(@Param('id', ParseIntPipe) id: number) {
        return this.prioridadesService.excluir(id);
    }
}
