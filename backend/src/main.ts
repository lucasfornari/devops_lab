import 'reflect-metadata';

import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

import { AppModule } from './app.module';
import { registrarContextoRequisicao } from './modules/auditoria/contexto-requisicao';

async function iniciarAplicacao(): Promise<void> {
    const app = await NestFactory.create<NestExpressApplication>(AppModule);

    // Atrás do Ingress/nginx: confia só em proxies de rede privada para ler o IP real.
    app.set('trust proxy', 'loopback, linklocal, uniquelocal');
    app.use(registrarContextoRequisicao);

    app.enableShutdownHooks();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
        new ValidationPipe({
            whitelist: true,
            transform: true,
            forbidNonWhitelisted: true,
        }),
    );

    const configSwagger = new DocumentBuilder().setTitle('API de Chamados').addBearerAuth().build();
    SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, configSwagger));

    await app.listen(process.env.PORT ?? 3000);
}

void iniciarAplicacao();
