import { Injectable } from '@nestjs/common';

@Injectable()
export class ClockService {
  now(): number {
    return Date.now();
  }

  isoNow(): string {
    return new Date(this.now()).toISOString();
  }
}
