import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { accountInput, parse, partyInput } from '../ledger-input';
import { AccountsService } from './accounts.service';

@Controller()
export class AccountsController {
  constructor(private readonly service: AccountsService) {}

  @Get('accounts')
  accounts() {
    return this.service.accounts();
  }

  @Get('accounts/:id')
  statement(@Param('id') id: string) {
    return this.service.statement(parse(accountInput, id));
  }

  @Post('accounts')
  addAccount(@Body() body: unknown) {
    return this.service.addParty(parse(partyInput, body));
  }

}
