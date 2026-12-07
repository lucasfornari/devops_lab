import { ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';

import { registrarContextoRequisicao } from './modules/auditoria/contexto-requisicao';

// Usada pelo main.ts e pelos testes e2e, para que os dois subam a API do mesmo jeito.
export function configurarAplicacao(app: NestExpressApplication): void {
    // Atrás do Ingress/nginx: confia só em proxies de rede privada para ler o IP real.
    app.set('trust proxy', 'loopback, linklocal, uniquelocal');
    app.use(registrarContextoRequisicao);

    app.setGlobalPrefix('api');
    app.useGlobalPipes(
        new ValidationPipe({
            whitelist: true,
            transform: true,
            forbidNonWhitelisted: true,
        }),
    );
}
