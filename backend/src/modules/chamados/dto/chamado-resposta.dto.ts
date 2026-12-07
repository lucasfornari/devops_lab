import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { StatusChamado } from '@prisma/client';

import { CategoriaDto } from '../../categorias/dto/categoria-resposta.dto';
import { PrioridadeDto } from '../../prioridades/dto/prioridade-resposta.dto';
import { TipoChamadoDto } from '../../tipos/dto/tipo-resposta.dto';
import { UsuarioResumoDto } from '../../usuarios/dto/usuario-resposta.dto';

export class ComentarioDto {
    @ApiProperty()
    id!: number;

    @ApiProperty()
    mensagem!: string;

    @ApiProperty()
    criadoEm!: Date;

    @ApiProperty()
    autor!: UsuarioResumoDto;
}

export class ContagemStatusDto {
    @ApiProperty()
    ABERTO!: number;

    @ApiProperty()
    EM_ANDAMENTO!: number;

    @ApiProperty()
    RESOLVIDO!: number;

    @ApiProperty()
    FECHADO!: number;
}

export class ChamadoDto {
    @ApiProperty()
    id!: number;

    @ApiProperty()
    titulo!: string;

    @ApiProperty()
    descricao!: string;

    @ApiProperty({ enum: StatusChamado, enumName: 'StatusChamado' })
    status!: StatusChamado;

    @ApiProperty()
    prioridade!: PrioridadeDto;

    @ApiProperty({ type: TipoChamadoDto, nullable: true })
    tipo!: TipoChamadoDto | null;

    @ApiProperty({ type: String, format: 'date-time', nullable: true })
    resolvidoEm!: Date | null;

    @ApiProperty()
    criadoEm!: Date;

    @ApiProperty()
    atualizadoEm!: Date;

    @ApiProperty({ type: CategoriaDto, nullable: true })
    categoria!: CategoriaDto | null;

    @ApiProperty()
    solicitante!: UsuarioResumoDto;

    @ApiProperty({ type: UsuarioResumoDto, nullable: true })
    responsavel!: UsuarioResumoDto | null;

    @ApiPropertyOptional({ type: [ComentarioDto] })
    comentarios?: ComentarioDto[];
}

export class PaginaChamadosDto {
    @ApiProperty({ type: [ChamadoDto] })
    itens!: ChamadoDto[];

    @ApiProperty()
    total!: number;

    @ApiProperty()
    pagina!: number;

    @ApiProperty()
    tamanho!: number;

    @ApiProperty({ description: 'Totais por status com os demais filtros aplicados (ignora o filtro de status)' })
    porStatus!: ContagemStatusDto;
}
