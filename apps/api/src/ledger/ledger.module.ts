import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { AccountsController } from './accounts/accounts.controller';
import { AccountsService } from './accounts/accounts.service';
import { DaysController } from './days/days.controller';
import { DaysService } from './days/days.service';
import { RecordMovementService } from './days/record-movement.service';
import { ReportsController } from './reports/reports.controller';
import { ReportsService } from './reports/reports.service';

@Module({
  imports: [DatabaseModule],
  controllers: [AccountsController, DaysController, ReportsController],
  providers: [AccountsService, DaysService, RecordMovementService, ReportsService],
})
export class LedgerModule {}
