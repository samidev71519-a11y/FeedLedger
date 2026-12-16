import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { LedgerModule } from './ledger/ledger.module';

@Module({ imports: [AuthModule, LedgerModule] })
export class AppModule {}
