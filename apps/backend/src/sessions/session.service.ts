import { GoneException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { ClockService } from '../common/clock/clock.service';
import {
  BotMessage,
  SessionHistory,
  Turn,
  UserMessage
} from './chat-message.type';
import { SessionRecord } from './session-record.type';

export interface PreparedTurn {
  sessionId: string;
  history: Turn[];
  turnIndex: number;
}

@Injectable()
export class SessionService {
  private readonly sessions = new Map<string, SessionRecord>();
  private readonly idleTimeoutMs = 30 * 60 * 1000;

  constructor(private readonly clock: ClockService) {}

  createSession(): { sessionId: string } {
    const sessionId = randomUUID();
    const now = this.clock.now();

    this.sessions.set(sessionId, {
      id: sessionId,
      createdAt: now,
      lastActivityAt: now,
      turns: []
    });

    return { sessionId };
  }

  getHistory(sessionId: string): SessionHistory {
    const session = this.getActiveSession(sessionId);
    this.touch(session);

    return {
      sessionId,
      messages: session.turns.flatMap((turn) => [
        turn.userMessage,
        turn.botMessage
      ]),
      turnCount: session.turns.length
    };
  }

  prepareTurn(sessionId: string): PreparedTurn {
    const session = this.getActiveSession(sessionId);
    this.touch(session);

    return {
      sessionId,
      history: session.turns.map((turn) => ({ ...turn })),
      turnIndex: session.turns.length + 1
    };
  }

  commitTurn(sessionId: string, userContent: string, botContent: string, turnIndex: number): Turn {
    const session = this.getExistingSession(sessionId);
    const timestamp = this.clock.isoNow();

    const userMessage: UserMessage = {
      id: `${sessionId}-${turnIndex}-user`,
      role: 'user',
      content: userContent,
      timestamp,
      turnIndex
    };

    const botMessage: BotMessage = {
      id: `${sessionId}-${turnIndex}-assistant`,
      role: 'assistant',
      content: botContent,
      timestamp,
      turnIndex
    };

    const turn: Turn = {
      turnIndex,
      userMessage,
      botMessage
    };

    session.turns.push(turn);
    this.touch(session);
    return turn;
  }

  deleteSession(sessionId: string): void {
    const session = this.getExistingSession(sessionId);
    this.sessions.delete(session.id);
  }

  private getActiveSession(sessionId: string): SessionRecord {
    const session = this.getExistingSession(sessionId);

    if (this.clock.now() - session.lastActivityAt > this.idleTimeoutMs) {
      this.sessions.delete(session.id);
      throw new GoneException('Session expired.');
    }

    return session;
  }

  private getExistingSession(sessionId: string): SessionRecord {
    const session = this.sessions.get(sessionId);

    if (!session) {
      throw new NotFoundException('Session not found.');
    }

    return session;
  }

  private touch(session: SessionRecord): void {
    session.lastActivityAt = this.clock.now();
  }
}
