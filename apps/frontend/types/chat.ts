export type ChatRole = 'user' | 'assistant';

export interface Session {
  sessionId: string;
}

export interface BaseMessage {
  id: string;
  role: ChatRole;
  content: string;
  timestamp: string;
  turnIndex: number;
}

export interface UserMessage extends BaseMessage {
  role: 'user';
  status?: 'sending' | 'sent';
}

export interface BotMessage extends BaseMessage {
  role: 'assistant';
  streaming?: boolean;
}

export type ChatMessage = UserMessage | BotMessage;

export interface SessionHistory {
  sessionId: string;
  messages: ChatMessage[];
  turnCount: number;
}

export interface ChatStreamToken {
  token: string;
}

export interface ChatStreamDone {
  done: true;
  turnIndex: number;
}

export interface ChatStreamError {
  error: string;
}

export type ChatStreamEvent = ChatStreamToken | ChatStreamDone | ChatStreamError;
