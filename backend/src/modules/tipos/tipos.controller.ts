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
import { SalvarTipoDto } from './dto/salvar-tipo.dto';
import { TipoChamadoDto } from './dto/tipo-resposta.dto';
import { TiposService } from './tipos.service';

@ApiTags('Tipos de chamado')
@Controller('tipos')
@ApiBearerAuth()
export class TiposController {
    constructor(private readonly tiposService: TiposService) {}

    @Get()
    @ApiOperation({ summary: 'Lista os tipos de chamado em ordem alfabética' })
    @ApiOkResponse({ type: [TipoChamadoDto] })
    listar() {
        return this.tiposService.listar();
    }

    @Post()
    @ApiOperation({ summary: 'Cria um tipo de chamado (ADMIN)' })
    @ApiCreatedResponse({ type: TipoChamadoDto })
    @PermitirPapeis(Papel.ADMIN)
    criar(@Body() dados: SalvarTipoDto) {
        return this.tiposService.criar(dados);
    }

    @Patch(':id')
    @ApiOperation({ summary: 'Altera nome, cor ou ícone de um tipo de chamado (ADMIN)' })
    @ApiOkResponse({ type: TipoChamadoDto })
    @PermitirPapeis(Papel.ADMIN)
    atualizar(@Param('id', ParseIntPipe) id: number, @Body() dados: SalvarTipoDto) {
        return this.tiposService.atualizar(id, dados);
    }

    @Delete(':id')
    @HttpCode(204)
    @ApiOperation({ summary: 'Exclui um tipo; os chamados dele ficam sem tipo (ADMIN)' })
    @ApiNoContentResponse()
    @PermitirPapeis(Papel.ADMIN)
    excluir(@Param('id', ParseIntPipe) id: number) {
        return this.tiposService.excluir(id);
    }
}
