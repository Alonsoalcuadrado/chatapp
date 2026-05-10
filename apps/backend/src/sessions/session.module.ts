import { Module } from '@nestjs/common';
import { ClockService } from '../common/clock/clock.service';
import { SessionService } from './session.service';

@Module({
  providers: [ClockService, SessionService],
  exports: [SessionService]
})
export class SessionModule {}
