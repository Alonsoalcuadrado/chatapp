import { SessionHistory } from '@/types/chat';

export interface BackendSession {
  sessionId: string;
}

export interface HistoryResult {
  history?: SessionHistory;
  expired: boolean;
}

export function backendBaseUrl(): string {
  return process.env.NESTJS_BASE_URL || 'http://localhost:3001';
}

export async function createBackendSession(): Promise<BackendSession> {
  const response = await fetch(`${backendBaseUrl()}/chat/session`, {
    method: 'POST',
    cache: 'no-store'
  });

  if (!response.ok) {
    throw new Error('Unable to create session.');
  }

  return (await response.json()) as BackendSession;
}

export async function fetchBackendHistory(sessionId: string): Promise<HistoryResult> {
  const response = await fetch(`${backendBaseUrl()}/chat/${sessionId}/history`, {
    cache: 'no-store'
  });

  if (response.status === 404 || response.status === 410) {
    return { expired: true };
  }

  if (!response.ok) {
    throw new Error('Unable to load history.');
  }

  return {
    expired: false,
    history: (await response.json()) as SessionHistory
  };
}

export async function deleteBackendSession(sessionId: string): Promise<void> {
  await fetch(`${backendBaseUrl()}/chat/${sessionId}`, {
    method: 'DELETE',
    cache: 'no-store'
  });
}
