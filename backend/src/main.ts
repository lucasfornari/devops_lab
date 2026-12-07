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

    // Em produção o mapa completo da API não fica exposto; SWAGGER=1 liga mesmo assim.
    if (process.env.NODE_ENV !== 'production' || process.env.SWAGGER === '1') {
        const configSwagger = new DocumentBuilder().setTitle('API de Chamados').addBearerAuth().build();
        SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, configSwagger));
    }

    await app.listen(process.env.PORT ?? 3000);
}

void iniciarAplicacao();
