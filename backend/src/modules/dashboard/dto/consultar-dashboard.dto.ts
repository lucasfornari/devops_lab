import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export class ConsultarDashboardDto {
    @ApiPropertyOptional({ default: 30, minimum: 7, maximum: 180, description: 'Período do gráfico diário' })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(7)
    @Max(180)
    dias?: number;
}
