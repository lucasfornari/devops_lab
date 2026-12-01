import { ApiPropertyOptional } from '@nestjs/swagger';
import { AcaoAuditoria } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsDate, IsEnum, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class ListarLogsDto {
    @ApiPropertyOptional({ default: 1 })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    pagina?: number;

    @ApiPropertyOptional({ default: 20, maximum: 100 })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(100)
    tamanho?: number;

    @ApiPropertyOptional({ enum: AcaoAuditoria, enumName: 'AcaoAuditoria' })
    @IsOptional()
    @IsEnum(AcaoAuditoria)
    acao?: AcaoAuditoria;

    @ApiPropertyOptional({ description: 'auth, chamados, usuarios, categorias, prioridades, tipos' })
    @IsOptional()
    @IsString()
    @MaxLength(40)
    entidade?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    usuarioId?: number;

    @ApiPropertyOptional()
    @IsOptional()
    @Transform(({ value }) => (value === 'true' ? true : value === 'false' ? false : value))
    @IsBoolean()
    sucesso?: boolean;

    @ApiPropertyOptional({ type: String, format: 'date-time' })
    @IsOptional()
    @Type(() => Date)
    @IsDate()
    de?: Date;

    @ApiPropertyOptional({ type: String, format: 'date-time' })
    @IsOptional()
    @Type(() => Date)
    @IsDate()
    ate?: Date;

    @ApiPropertyOptional({ description: 'Texto na descrição, e-mail ou IP' })
    @IsOptional()
    @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
    @IsString()
    @MaxLength(150)
    busca?: string;
}
