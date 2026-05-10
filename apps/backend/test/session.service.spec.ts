import { Test } from '@nestjs/testing';
import { GoneException, NotFoundException } from '@nestjs/common';
import { ClockService } from '../src/common/clock/clock.service';
import { SessionService } from '../src/sessions/session.service';

describe('SessionService', () => {
  let service: SessionService;
  let now: number;

  beforeEach(async () => {
    now = new Date('2026-01-01T10:00:00.000Z').getTime();

    const moduleRef = await Test.createTestingModule({
      providers: [
        SessionService,
        {
          provide: ClockService,
          useValue: {
            now: () => now,
            isoNow: () => new Date(now).toISOString()
          } satisfies ClockService
        }
      ]
    }).compile();

    service = moduleRef.get(SessionService);
  });

  it('creates a session', () => {
    const session = service.createSession();

    expect(session.sessionId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
    );
  });

  it('retrieves committed turns as ordered messages', () => {
    const { sessionId } = service.createSession();
    const prepared = service.prepareTurn(sessionId);

    service.commitTurn(sessionId, 'How should I inspect the roof?', 'Start with flashing.', 1);

    const history = service.getHistory(sessionId);

    expect(prepared.turnIndex).toBe(1);
    expect(history.messages).toHaveLength(2);
    expect(history.messages[0]).toMatchObject({
      role: 'user',
      content: 'How should I inspect the roof?'
    });
    expect(history.messages[1]).toMatchObject({
      role: 'assistant',
      content: 'Start with flashing.'
    });
  });

  it('expires after 30 minutes of idle time', () => {
    const { sessionId } = service.createSession();

    now += 30 * 60 * 1000 + 1;

    expect(() => service.getHistory(sessionId)).toThrow(GoneException);
  });

  it('deletes an existing session', () => {
    const { sessionId } = service.createSession();

    service.deleteSession(sessionId);

    expect(() => service.getHistory(sessionId)).toThrow(NotFoundException);
  });
});
