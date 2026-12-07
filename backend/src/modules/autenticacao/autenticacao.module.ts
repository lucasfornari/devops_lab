import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule, JwtSignOptions } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';

import { AutenticacaoController } from './autenticacao.controller';
import { AutenticacaoGuard } from './autenticacao.guard';
import { AutenticacaoService } from './autenticacao.service';
import { PermissaoPorPapelGuard } from './permissao-por-papel.guard';

@Module({
    imports: [
        ConfigModule,
        JwtModule.registerAsync({
            imports: [ConfigModule],
            inject: [ConfigService],
            useFactory: (config: ConfigService) => ({
                secret: config.getOrThrow<string>('JWT_SECRET'),
                signOptions: {
                    algorithm: 'HS256',
                    expiresIn: config.get('JWT_EXPIRACAO', '8h') as JwtSignOptions['expiresIn'],
                },
                verifyOptions: { algorithms: ['HS256'] },
            }),
        }),
        // Contagem por IP e em memória: com várias réplicas, cada pod conta as suas tentativas.
        ThrottlerModule.forRootAsync({
            imports: [ConfigModule],
            inject: [ConfigService],
            useFactory: (config: ConfigService) => ({
                throttlers: [{ ttl: 60_000, limit: Number(config.get('LIMITE_LOGIN_POR_MINUTO', 5)) }],
                errorMessage: 'muitas tentativas seguidas; aguarde um minuto e tente de novo',
            }),
        }),
    ],
    controllers: [AutenticacaoController],
    providers: [
        AutenticacaoService,
        { provide: APP_GUARD, useClass: AutenticacaoGuard },
        { provide: APP_GUARD, useClass: PermissaoPorPapelGuard },
    ],
})
export class AutenticacaoModule {}
