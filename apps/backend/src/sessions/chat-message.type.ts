export type ChatRole = 'user' | 'assistant';

export interface BaseChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  timestamp: string;
  turnIndex: number;
}

export interface UserMessage extends BaseChatMessage {
  role: 'user';
}

export interface BotMessage extends BaseChatMessage {
  role: 'assistant';
}

export type ChatMessage = UserMessage | BotMessage;

export interface Turn {
  turnIndex: number;
  userMessage: UserMessage;
  botMessage: BotMessage;
}

export interface SessionHistory {
  sessionId: string;
  messages: ChatMessage[];
  turnCount: number;
}
