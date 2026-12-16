import 'reflect-metadata';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { AuthService } from './auth/auth.service';

export { sessionCookieName } from './auth/auth-session';

export async function createLedgerApp() {
  const app = await NestFactory.create(AppModule, { abortOnError: false });
  app.setGlobalPrefix('api');
  return app;
}

type RequestHandler = (req: IncomingMessage, res: ServerResponse) => void;
let application: ReturnType<typeof createLedgerApp> | undefined;

function getLedgerApp() {
  application ??= createLedgerApp()
    .then(async app => {
      await app.init();
      return app;
    })
    .catch(error => {
      application = undefined;
      throw error;
    });
  return application;
}

export async function handleLedgerRequest(req: IncomingMessage, res: ServerResponse) {
  const app = await getLedgerApp();
  const handler = app.getHttpAdapter().getInstance() as RequestHandler;
  handler(req, res);
}

export async function getLedgerSession(cookie: string) {
  return (await getLedgerApp()).get(AuthService).session(cookie);
}

export async function needsLedgerSetup() {
  return (await getLedgerApp()).get(AuthService).setupRequired();
}
