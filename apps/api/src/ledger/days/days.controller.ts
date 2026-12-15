import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { today } from '../ledger-date';
import { actionInput, parse, pastDate } from '../ledger-input';
import { DaysService } from './days.service';
import { RecordMovementService } from './record-movement.service';

@Controller()
export class DaysController {
  constructor(
    private readonly days: DaysService,
    private readonly movements: RecordMovementService,
  ) {}

  @Get('day')
  currentDay() {
    return this.days.day(parse(pastDate, today()));
  }

  @Get('day/:date')
  day(@Param('date') date: string) {
    return this.days.day(parse(pastDate, date));
  }

  @Post('actions')
  record(@Body() body: unknown) {
    return this.movements.record(parse(actionInput, body));
  }
}
