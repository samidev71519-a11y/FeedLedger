import 'reflect-metadata';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

export async function createLedgerApp() {
  const app = await NestFactory.create(AppModule, { abortOnError: false });
  app.setGlobalPrefix('api');
  return app;
}

type RequestHandler = (req: IncomingMessage, res: ServerResponse) => void;
let handler: Promise<RequestHandler> | undefined;

export async function handleLedgerRequest(req: IncomingMessage, res: ServerResponse) {
  handler ??= createLedgerApp()
    .then(async app => {
      await app.init();
      return app.getHttpAdapter().getInstance() as RequestHandler;
    })
    .catch(error => {
      handler = undefined;
      throw error;
    });

  (await handler)(req, res);
}
