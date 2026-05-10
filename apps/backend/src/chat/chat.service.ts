import { Injectable } from '@nestjs/common';
import { LlmService } from '../llm/llm.service';
import { SessionHistory, Turn } from '../sessions/chat-message.type';
import { SessionService } from '../sessions/session.service';

export interface ChatReplyStream {
  turnIndex: number;
  tokens: AsyncIterable<string>;
  commit: (reply: string) => Turn;
}

@Injectable()
export class ChatService {
  constructor(
    private readonly sessions: SessionService,
    private readonly llm: LlmService
  ) {}

  createSession(): { sessionId: string } {
    return this.sessions.createSession();
  }

  getHistory(sessionId: string): SessionHistory {
    return this.sessions.getHistory(sessionId);
  }

  deleteSession(sessionId: string): void {
    this.sessions.deleteSession(sessionId);
  }

  createReplyStream(sessionId: string, message: string): ChatReplyStream {
    const preparedTurn = this.sessions.prepareTurn(sessionId);

    return {
      turnIndex: preparedTurn.turnIndex,
      tokens: this.llm.streamCompletion({
        history: preparedTurn.history,
        newMessage: message
      }),
      commit: (reply: string) =>
        this.sessions.commitTurn(sessionId, message, reply, preparedTurn.turnIndex)
    };
  }
}
