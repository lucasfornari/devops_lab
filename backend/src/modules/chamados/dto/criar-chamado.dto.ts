import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, MaxLength, MinLength, Min } from 'class-validator';

export class CriarChamadoDto {
    @ApiProperty()
    @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
    @IsString()
    @MinLength(1, { message: 'título é obrigatório' })
    @MaxLength(150)
    titulo!: string;

    @ApiProperty()
    @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
    @IsString()
    @MinLength(1, { message: 'descrição é obrigatória' })
    @MaxLength(4000)
    descricao!: string;

    @ApiPropertyOptional({ description: 'Só AGENTE/ADMIN; sem valor usa a prioridade padrão' })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    prioridadeId?: number;

    @ApiPropertyOptional()
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    tipoId?: number;

    @ApiPropertyOptional()
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    categoriaId?: number;
}
