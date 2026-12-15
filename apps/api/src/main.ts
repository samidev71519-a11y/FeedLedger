import 'dotenv/config';
import { createLedgerApp } from './ledger-http';

async function bootstrap() {
  const app = await createLedgerApp();
  app.enableShutdownHooks();
  await app.listen(Number(process.env.API_PORT ?? 4000), '127.0.0.1');
}

void bootstrap();
