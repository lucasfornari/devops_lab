import { ApiProperty } from '@nestjs/swagger';

export class TipoChamadoDto {
    @ApiProperty()
    id!: number;

    @ApiProperty()
    nome!: string;

    @ApiProperty()
    cor!: string;

    @ApiProperty()
    icone!: string;
}
