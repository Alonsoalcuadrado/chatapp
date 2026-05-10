import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable
} from '@nestjs/common';
import { Request } from 'express';
import { ClockService } from '../clock/clock.service';

interface RateLimitBucket {
  windowStart: number;
  count: number;
}

@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly buckets = new Map<string, RateLimitBucket>();
  private readonly limit = 10;
  private readonly windowMs = 60_000;

  constructor(private readonly clock: ClockService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const key = this.resolveClientIp(request);
    const now = this.clock.now();
    const current = this.buckets.get(key);

    if (!current || now - current.windowStart >= this.windowMs) {
      this.buckets.set(key, { windowStart: now, count: 1 });
      return true;
    }

    if (current.count >= this.limit) {
      throw new HttpException(
        'Rate limit exceeded. Please retry shortly.',
        HttpStatus.TOO_MANY_REQUESTS
      );
    }

    current.count += 1;
    return true;
  }

  private resolveClientIp(request: Request): string {
    const forwardedFor = request.headers['x-forwarded-for'];

    if (Array.isArray(forwardedFor)) {
      return forwardedFor[0] ?? 'unknown';
    }

    if (typeof forwardedFor === 'string') {
      return forwardedFor.split(',')[0]?.trim() || 'unknown';
    }

    return request.ip || request.socket.remoteAddress || 'unknown';
  }
}
