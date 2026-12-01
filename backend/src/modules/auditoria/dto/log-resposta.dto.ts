import { ApiProperty } from '@nestjs/swagger';
import { AcaoAuditoria } from '@prisma/client';

import { UsuarioResumoDto } from '../../usuarios/dto/usuario-resposta.dto';

export class LogAuditoriaDto {
    @ApiProperty()
    id!: number;

    @ApiProperty({ enum: AcaoAuditoria, enumName: 'AcaoAuditoria' })
    acao!: AcaoAuditoria;

    @ApiProperty()
    entidade!: string;

    @ApiProperty({ type: String, nullable: true })
    entidadeId!: string | null;

    @ApiProperty()
    descricao!: string;

    @ApiProperty()
    sucesso!: boolean;

    @ApiProperty({ type: Number, nullable: true })
    status!: number | null;

    @ApiProperty({ type: 'object', nullable: true, additionalProperties: true })
    detalhes!: Record<string, unknown> | null;

    @ApiProperty({ type: String, nullable: true })
    ip!: string | null;

    @ApiProperty({ type: String, nullable: true })
    userAgent!: string | null;

    @ApiProperty({ type: String, nullable: true })
    usuarioEmail!: string | null;

    @ApiProperty({ type: UsuarioResumoDto, nullable: true })
    usuario!: UsuarioResumoDto | null;

    @ApiProperty()
    criadoEm!: Date;
}

export class PaginaLogsDto {
    @ApiProperty({ type: [LogAuditoriaDto] })
    itens!: LogAuditoriaDto[];

    @ApiProperty()
    total!: number;

    @ApiProperty()
    pagina!: number;

    @ApiProperty()
    tamanho!: number;
}
