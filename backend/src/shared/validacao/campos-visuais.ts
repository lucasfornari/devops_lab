import { applyDecorators } from '@nestjs/common';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, Matches } from 'class-validator';

export const IsCor = () =>
    applyDecorators(
        ApiPropertyOptional({ example: '#0ea5e9', description: 'Cor em hexadecimal (#rrggbb)' }),
        IsOptional(),
        Matches(/^#[0-9a-fA-F]{6}$/, { message: 'cor deve estar no formato #rrggbb' }),
    );

export const IsIcone = () =>
    applyDecorators(
        ApiPropertyOptional({ example: 'pi-tag', description: 'Nome de um ícone do PrimeIcons' }),
        IsOptional(),
        Matches(/^pi-[a-z0-9-]{1,40}$/, { message: 'ícone inválido' }),
    );
