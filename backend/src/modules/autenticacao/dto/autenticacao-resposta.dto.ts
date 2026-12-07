import { ApiProperty } from '@nestjs/swagger';

import { UsuarioDto } from '../../usuarios/dto/usuario-resposta.dto';

export class AutenticacaoRespostaDto {
    @ApiProperty()
    accessToken!: string;

    @ApiProperty()
    usuario!: UsuarioDto;
}
