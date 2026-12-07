import 'reflect-metadata';

import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

import { AppModule } from './app.module';
import { configurarAplicacao } from './configurar-aplicacao';

async function iniciarAplicacao(): Promise<void> {
    const app = await NestFactory.create<NestExpressApplication>(AppModule);

    configurarAplicacao(app);
    app.enableShutdownHooks();

    const configSwagger = new DocumentBuilder().setTitle('API de Chamados').addBearerAuth().build();
    SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, configSwagger));

    await app.listen(process.env.PORT ?? 3000);
}

void iniciarAplicacao();
