import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { NestFactory } from '@nestjs/core';
import { RequestMethod } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import type { NextFunction, Request, Response } from 'express';
import { AppModule } from './app.module.js';
import { ApiExceptionFilter } from './common/http.js';
import { env } from './env.js';

async function bootstrap(): Promise<void> {
  const current = env();
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api/v1', {
    exclude: [
      { path: 'health/live', method: RequestMethod.GET },
      { path: 'health/ready', method: RequestMethod.GET },
    ],
  });
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(cookieParser());
  app.use((request: Request, response: Response, next: NextFunction) => {
    request.requestId = request.header('x-request-id') ?? randomUUID();
    response.setHeader('x-request-id', request.requestId);
    next();
  });
  app.use(
    '/media',
    express.static(path.resolve(current.MEDIA_ROOT, 'public'), {
      index: false,
      dotfiles: 'deny',
      fallthrough: false,
      maxAge: current.APP_ENV === 'production' ? '7d' : 0,
    }),
  );
  app.useGlobalFilters(new ApiExceptionFilter());
  if (current.APP_ENV === 'production') {
    app.getHttpAdapter().getInstance().set('trust proxy', 1);
  }
  app.enableShutdownHooks();
  await app.listen(current.API_PORT, '0.0.0.0');
}

await bootstrap();
