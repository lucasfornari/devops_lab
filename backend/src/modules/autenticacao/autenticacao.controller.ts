import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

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
    @ApiOperation({ summary: 'Cria uma conta com papel USUARIO e devolve o token' })
    @ApiCreatedResponse({ type: AutenticacaoRespostaDto })
    registrar(@Body() dados: RegistrarDto) {
        return this.authService.registrar(dados);
    }

    @Post('login')
    @HttpCode(200)
    @RotaPublica()
    @ApiOperation({ summary: 'Autentica com email e senha e devolve o token' })
    @ApiOkResponse({ type: AutenticacaoRespostaDto })
    login(@Body() dados: LoginDto) {
        return this.authService.login(dados);
    }

    @Get('me')
    @ApiBearerAuth()
    @ApiOperation({ summary: 'Dados do usuário autenticado' })
    @ApiOkResponse({ type: UsuarioDto })
    me(@UsuarioAtual() usuario: UsuarioAutenticado) {
        return this.authService.buscarUsuarioAtual(usuario.id);
    }
}
