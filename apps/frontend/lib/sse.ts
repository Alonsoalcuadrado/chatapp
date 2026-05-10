import { ChatStreamEvent } from '@/types/chat';

export interface ParsedSseChunk {
  events: ChatStreamEvent[];
  remainder: string;
}

export function parseSseChunk(buffer: string, chunk: string): ParsedSseChunk {
  const lines = `${buffer}${chunk}`.split(/\r?\n/);
  const remainder = lines.pop() ?? '';
  const events = lines
    .map((line) => line.trim())
    .filter((line) => line.startsWith('data:'))
    .map((line) => line.replace(/^data:\s*/, ''))
    .filter(Boolean)
    .map((payload) => JSON.parse(payload) as ChatStreamEvent);

  return { events, remainder };
}

export function isSessionExpiredPayload(value: unknown): value is { sessionExpired: true } {
  if (typeof value !== 'object' || value === null || !('sessionExpired' in value)) {
    return false;
  }

  return (value as { sessionExpired: unknown }).sessionExpired === true;
}
