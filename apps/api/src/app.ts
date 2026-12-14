import { Body, Controller, Get, Module, Param, Post } from '@nestjs/common';
import { Database } from './database';
import { accountInput, actionInput, monthInput, parse, partyInput, pastDate, today } from './ledger-input';
import { LedgerService } from './ledger.service';

@Controller()
class LedgerController {
  constructor(private readonly ledger: LedgerService) {}

  @Get('day')
  currentDay() {
    return this.ledger.day(parse(pastDate, today()));
  }

  @Get('day/:date')
  day(@Param('date') date: string) {
    return this.ledger.day(parse(pastDate, date));
  }

  @Get('reports/:month')
  month(@Param('month') month: string) {
    return this.ledger.month(parse(monthInput, month));
  }

  @Get('accounts')
  accounts() {
    return this.ledger.accounts();
  }

  @Get('accounts/:id')
  statement(@Param('id') id: string) {
    return this.ledger.statement(parse(accountInput, id));
  }

  @Post('accounts')
  addAccount(@Body() body: unknown) {
    return this.ledger.addParty(parse(partyInput, body));
  }

  @Post('actions')
  record(@Body() body: unknown) {
    return this.ledger.record(parse(actionInput, body));
  }
}

@Module({ controllers: [LedgerController], providers: [Database, LedgerService] })
export class AppModule {}
