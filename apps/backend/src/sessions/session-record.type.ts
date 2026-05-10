import { Turn } from './chat-message.type';

export interface SessionRecord {
  id: string;
  createdAt: number;
  lastActivityAt: number;
  turns: Turn[];
}
