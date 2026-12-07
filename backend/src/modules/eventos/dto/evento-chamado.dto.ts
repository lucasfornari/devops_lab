import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export enum TipoEvento {
    CHAMADO_CRIADO = 'CHAMADO_CRIADO',
    CHAMADO_ATUALIZADO = 'CHAMADO_ATUALIZADO',
    CHAMADO_EXCLUIDO = 'CHAMADO_EXCLUIDO',
    COMENTARIO_ADICIONADO = 'COMENTARIO_ADICIONADO',
}

export class EventoChamadoDto {
    @ApiProperty({ enum: TipoEvento, enumName: 'TipoEvento' })
    tipo!: TipoEvento;

    @ApiProperty()
    chamadoId!: number;

    @ApiProperty()
    titulo!: string;

    @ApiProperty()
    solicitanteId!: number;

    @ApiPropertyOptional({ type: Number, nullable: true })
    responsavelId?: number | null;

    @ApiProperty({ description: 'Quem fez a alteração' })
    autorId!: number;
}
