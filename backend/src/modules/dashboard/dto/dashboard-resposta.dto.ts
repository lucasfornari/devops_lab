import { ApiProperty } from '@nestjs/swagger';

import { ChamadoDto } from '../../chamados/dto/chamado-resposta.dto';

export class ResumoDashboardDto {
    @ApiProperty()
    total!: number;

    @ApiProperty()
    abertos!: number;

    @ApiProperty()
    emAndamento!: number;

    @ApiProperty()
    resolvidos!: number;

    @ApiProperty()
    fechados!: number;

    @ApiProperty()
    semResponsavel!: number;

    @ApiProperty()
    abertosHoje!: number;

    @ApiProperty({ description: 'Pendentes com a prioridade de maior nível' })
    pendentesCriticos!: number;

    @ApiProperty({ type: String, nullable: true })
    prioridadeCritica!: string | null;

    @ApiProperty({ type: Number, nullable: true })
    tempoMedioResolucaoHoras!: number | null;

    @ApiProperty({ description: 'Percentual de chamados resolvidos ou fechados' })
    taxaResolucao!: number;
}

export class ItemGraficoDto {
    @ApiProperty()
    rotulo!: string;

    @ApiProperty({ type: String, nullable: true })
    cor!: string | null;

    @ApiProperty()
    total!: number;
}

export class SerieDiaDto {
    @ApiProperty({ example: '2026-12-01' })
    dia!: string;

    @ApiProperty()
    abertos!: number;

    @ApiProperty()
    resolvidos!: number;
}

export class DesempenhoAtendenteDto {
    @ApiProperty()
    id!: number;

    @ApiProperty()
    nome!: string;

    @ApiProperty()
    pendentes!: number;

    @ApiProperty()
    resolvidos!: number;
}

export class DashboardDto {
    @ApiProperty()
    resumo!: ResumoDashboardDto;

    @ApiProperty({ type: [ItemGraficoDto] })
    porStatus!: ItemGraficoDto[];

    @ApiProperty({ type: [ItemGraficoDto] })
    porPrioridade!: ItemGraficoDto[];

    @ApiProperty({ type: [ItemGraficoDto] })
    porCategoria!: ItemGraficoDto[];

    @ApiProperty({ type: [ItemGraficoDto] })
    porTipo!: ItemGraficoDto[];

    @ApiProperty({ type: [SerieDiaDto] })
    porDia!: SerieDiaDto[];

    @ApiProperty({ type: [DesempenhoAtendenteDto] })
    atendentes!: DesempenhoAtendenteDto[];

    @ApiProperty({ type: [ChamadoDto] })
    recentes!: ChamadoDto[];
}
