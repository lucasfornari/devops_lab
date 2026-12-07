import { Body, Controller, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import {
    ApiBearerAuth,
    ApiCreatedResponse,
    ApiNoContentResponse,
    ApiOkResponse,
    ApiOperation,
    ApiTags,
    ApiTooManyRequestsResponse,
} from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';

import { UsuarioDto } from '../usuarios/dto/usuario-resposta.dto';
import { RotaPublica, UsuarioAtual } from './autenticacao.decorators';
import { AutenticacaoService } from './autenticacao.service';
import { UsuarioAutenticado } from './autenticacao.types';
import { AutenticacaoRespostaDto } from './dto/autenticacao-resposta.dto';
import { LoginDto } from './dto/login.dto';
import { RegistrarDto } from './dto/registrar.dto';

@ApiTags('Autenticação')
@Controller('auth')
export class AutenticacaoController {
    constructor(private readonly authService: AutenticacaoService) {}

    @Post('registrar')
    @RotaPublica()
    @UseGuards(ThrottlerGuard)
    @ApiTooManyRequestsResponse({ description: 'Muitas tentativas seguidas do mesmo IP' })
    @ApiOperation({ summary: 'Cria uma conta com papel USUARIO e devolve o token' })
    @ApiCreatedResponse({ type: AutenticacaoRespostaDto })
    registrar(@Body() dados: RegistrarDto) {
        return this.authService.registrar(dados);
    }

    @Post('login')
    @HttpCode(200)
    @RotaPublica()
    @UseGuards(ThrottlerGuard)
    @ApiTooManyRequestsResponse({ description: 'Muitas tentativas seguidas do mesmo IP' })
    @ApiOperation({ summary: 'Autentica com email e senha e devolve o token' })
    @ApiOkResponse({ type: AutenticacaoRespostaDto })
    login(@Body() dados: LoginDto) {
        return this.authService.login(dados);
    }

    @Post('logout')
    @HttpCode(204)
    @ApiBearerAuth()
    @ApiOperation({ summary: 'Encerra a sessão: o token atual e os anteriores deixam de valer' })
    @ApiNoContentResponse()
    logout(@UsuarioAtual() usuario: UsuarioAutenticado) {
        return this.authService.encerrarSessoes(usuario.id);
    }

    @Get('me')
    @ApiBearerAuth()
    @ApiOperation({ summary: 'Dados do usuário autenticado' })
    @ApiOkResponse({ type: UsuarioDto })
    me(@UsuarioAtual() usuario: UsuarioAutenticado) {
        return this.authService.buscarUsuarioAtual(usuario.id);
    }
}
