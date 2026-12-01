import { ApiProperty } from '@nestjs/swagger';

export class PrioridadeDto {
    @ApiProperty()
    id!: number;

    @ApiProperty()
    nome!: string;

    @ApiProperty()
    cor!: string;

    @ApiProperty()
    nivel!: number;

    @ApiProperty()
    padrao!: boolean;
}
