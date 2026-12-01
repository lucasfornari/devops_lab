import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsEnum, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { StatusChamado } from '@prisma/client';

export enum FiltroAtribuicao {
    MEUS = 'MEUS',
    SEM_RESPONSAVEL = 'SEM_RESPONSAVEL',
}

export enum OrdemChamados {
    RECENTES = 'RECENTES',
    PRIORIDADE = 'PRIORIDADE',
}

export class ListarChamadosDto {
    @ApiPropertyOptional({ enum: StatusChamado, enumName: 'StatusChamado' })
    @IsOptional()
    @IsEnum(StatusChamado)
    status?: StatusChamado;

    @ApiPropertyOptional({ type: String, description: 'IDs de prioridade separados por vírgula, ex.: 3,4' })
    @IsOptional()
    @Transform(({ value }) =>
        typeof value === 'string' ? value.split(',').filter(Boolean).map(Number) : value,
    )
    @IsArray()
    @ArrayMaxSize(20)
    @IsInt({ each: true })
    @Min(1, { each: true })
    prioridades?: number[];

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

    @ApiPropertyOptional({ description: 'Texto buscado no título ou na descrição' })
    @IsOptional()
    @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
    @IsString()
    @MaxLength(150)
    busca?: string;

    @ApiPropertyOptional({
        enum: FiltroAtribuicao,
        enumName: 'FiltroAtribuicao',
        description: 'MEUS = sou o responsável; SEM_RESPONSAVEL = ninguém assumiu',
    })
    @IsOptional()
    @IsEnum(FiltroAtribuicao)
    atribuicao?: FiltroAtribuicao;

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

    @ApiPropertyOptional({ enum: OrdemChamados, enumName: 'OrdemChamados', default: OrdemChamados.RECENTES })
    @IsOptional()
    @IsEnum(OrdemChamados)
    ordenar?: OrdemChamados;
}
