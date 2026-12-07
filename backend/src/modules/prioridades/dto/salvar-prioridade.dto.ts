import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

import { IsCor } from '../../../shared/validacao/campos-visuais';

export class SalvarPrioridadeDto {
    @ApiProperty()
    @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
    @IsString()
    @MinLength(1, { message: 'nome é obrigatório' })
    @MaxLength(40)
    nome!: string;

    @IsCor()
    cor?: string;

    @ApiPropertyOptional({ description: 'Quanto maior, mais urgente (ordena a fila)' })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(100)
    nivel?: number;

    @ApiPropertyOptional({ description: 'Usada quando o chamado é aberto sem prioridade' })
    @IsOptional()
    @IsBoolean()
    padrao?: boolean;
}
