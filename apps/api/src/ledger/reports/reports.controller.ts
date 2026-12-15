import { Controller, Get, Param } from '@nestjs/common';
import { monthInput, parse } from '../ledger-input';
import { ReportsService } from './reports.service';

@Controller()
export class ReportsController {
  constructor(private readonly service: ReportsService) {}

  @Get('reports/:month')
  month(@Param('month') month: string) {
    return this.service.month(parse(monthInput, month));
  }

}
