import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ChatModule } from './chat/chat.module';
import { ClockService } from './common/clock/clock.service';
import { RateLimitGuard } from './common/guards/rate-limit.guard';
import { HealthModule } from './health/health.module';

@Module({
  imports: [ChatModule, HealthModule],
  providers: [
    ClockService,
    {
      provide: APP_GUARD,
      useClass: RateLimitGuard
    }
  ]
})
export class AppModule {}
