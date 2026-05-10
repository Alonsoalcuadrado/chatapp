'use client';

import {
  FormEvent,
  KeyboardEvent,
  useEffect,
  useMemo,
  useOptimistic,
  useRef,
  useState,
  useTransition
} from 'react';
import { parseSseChunk, isSessionExpiredPayload } from '@/lib/sse';
import { formatRelativeTime } from '@/lib/time';
import {
  BotMessage,
  ChatMessage,
  ChatStreamDone,
  ChatStreamError,
  ChatStreamToken,
  Session,
  UserMessage
} from '@/types/chat';

type OptimisticAction =
  | { type: 'append-user'; message: UserMessage }
  | { type: 'rollback'; id: string };

interface ChatBoxProps {
  session: Session;
  initialMessages: ChatMessage[];
  initialTurnCount: number;
}

export function ChatBox({ session, initialMessages, initialTurnCount }: ChatBoxProps) {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [input, setInput] = useState('');
  const [turnCount, setTurnCount] = useState(initialTurnCount);
  const [error, setError] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [streamingBot, setStreamingBot] = useState<BotMessage | null>(null);
  const [, startTransition] = useTransition();
  const scrollAnchorRef = useRef<HTMLDivElement | null>(null);

  const [optimisticMessages, applyOptimistic] = useOptimistic(
    messages,
    (current: ChatMessage[], action: OptimisticAction) => {
      if (action.type === 'append-user') {
        if (current.some((message) => message.id === action.message.id)) {
          return current;
        }

        return [...current, action.message];
      }

      return current.filter((message) => message.id !== action.id);
    }
  );

  const renderedMessages = useMemo(() => {
    return streamingBot ? [...optimisticMessages, streamingBot] : optimisticMessages;
  }, [optimisticMessages, streamingBot]);

  useEffect(() => {
    scrollAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [renderedMessages]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    await sendMessage();
  }

  async function sendMessage(): Promise<void> {
    const trimmed = input.trim();

    if (!trimmed) {
      setError('Message cannot be empty.');
      return;
    }

    const userMessage = createUserMessage(trimmed, turnCount + 1);
    const botDraft = createBotDraft(turnCount + 1);

    setInput('');
    setError(null);
    setIsSending(true);
    setStreamingBot(botDraft);
    startTransition(() => applyOptimistic({ type: 'append-user', message: userMessage }));
    setMessages((current) => [...current, userMessage]);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ message: trimmed })
      });

      const contentType = response.headers.get('content-type') || '';

      if (contentType.includes('application/json')) {
        const payload = (await response.json()) as unknown;

        if (isSessionExpiredPayload(payload)) {
          await expireSession();
          return;
        }

        if (response.status === 400) {
          throw new Error('Message cannot be empty.');
        }
      }

      if (!response.ok || !response.body) {
        throw new Error('Connection lost, please retry.');
      }

      const completed = await readStream(response.body, botDraft);
      const sentUserMessage: UserMessage = { ...userMessage, status: 'sent' };

      setMessages((current) => [
        ...current.map((message) =>
          message.id === userMessage.id ? sentUserMessage : message
        ),
        completed.botMessage
      ]);
      setTurnCount(completed.turnIndex);
      setStreamingBot(null);
    } catch (caught) {
      startTransition(() => applyOptimistic({ type: 'rollback', id: userMessage.id }));
      setMessages((current) => current.filter((message) => message.id !== userMessage.id));
      setStreamingBot(null);
      setError(caught instanceof Error ? caught.message : 'Connection lost, please retry.');
    } finally {
      setIsSending(false);
    }
  }

  async function readStream(
    body: ReadableStream<Uint8Array>,
    botDraft: BotMessage
  ): Promise<{ botMessage: BotMessage; turnIndex: number }> {
    const reader = body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let content = '';
    let completedTurnIndex = botDraft.turnIndex;

    while (true) {
      const result = await reader.read();

      if (result.done) {
        break;
      }

      const parsed = parseSseChunk(buffer, decoder.decode(result.value, { stream: true }));
      buffer = parsed.remainder;

      for (const event of parsed.events) {
        if (isTokenEvent(event)) {
          content += event.token;
          setStreamingBot({ ...botDraft, content, streaming: true });
        }

        if (isErrorEvent(event)) {
          throw new Error(event.error || 'Connection lost, please retry.');
        }

        if (isDoneEvent(event)) {
          completedTurnIndex = event.turnIndex;
        }
      }
    }

    return {
      turnIndex: completedTurnIndex,
      botMessage: {
        ...botDraft,
        content,
        turnIndex: completedTurnIndex,
        streaming: false
      }
    };
  }

  async function expireSession(): Promise<void> {
    setExpired(true);
    setError('Session expired');
    setStreamingBot(null);
    await fetch('/api/session', { method: 'DELETE' });
    window.setTimeout(() => window.location.assign('/'), 500);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void sendMessage();
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-slateInk/10 bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-slateInk/10 px-4 py-3">
        <div>
          <h2 className="text-base font-semibold text-slateInk">Assessment Chat</h2>
          <p className="text-sm text-slateInk/65">Session {shortSession(session.sessionId)}</p>
        </div>
        <div className="rounded-md bg-amberSoft/45 px-3 py-1 text-sm font-medium text-slateInk">
          Turns: {turnCount}
        </div>
      </div>

      {expired && (
        <div className="border-b border-clay/20 bg-clay/10 px-4 py-3 text-sm font-medium text-clay">
          Session expired
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5">
        {renderedMessages.length === 0 ? (
          <div className="mx-auto mt-12 max-w-md text-center">
            <p className="text-lg font-semibold text-slateInk">Start a home assessment conversation</p>
            <p className="mt-2 text-sm leading-6 text-slateInk/65">
              Ask about a room, visible concern, maintenance priority, or inspection preparation.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {renderedMessages.map((message) => (
              <MessageBubble key={message.id} message={message} />
            ))}
            <div ref={scrollAnchorRef} />
          </div>
        )}
      </div>

      {error && (
        <div className="border-t border-clay/20 bg-clay/10 px-4 py-3 text-sm font-medium text-clay">
          {error}
        </div>
      )}

      <form className="border-t border-slateInk/10 bg-field/70 p-3" onSubmit={handleSubmit}>
        <div className="flex gap-2">
          <textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={handleKeyDown}
            rows={1}
            className="max-h-32 min-h-11 flex-1 resize-none rounded-md border border-slateInk/15 bg-white px-3 py-2 text-sm leading-6 text-slateInk outline-none transition focus:border-moss focus:ring-2 focus:ring-moss/20"
            placeholder="Ask about a home assessment concern"
            disabled={isSending}
          />
          <button
            type="submit"
            disabled={isSending}
            className="h-11 rounded-md bg-moss px-5 text-sm font-semibold text-white transition hover:bg-moss/90 disabled:cursor-not-allowed disabled:bg-slateInk/30"
          >
            {isSending ? 'Sending' : 'Send'}
          </button>
        </div>
      </form>
    </div>
  );
}

function MessageBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === 'user';

  return (
    <article className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[82%] rounded-lg px-4 py-3 shadow-sm sm:max-w-[68%] ${
          isUser ? 'bg-slateInk text-white' : 'bg-field text-slateInk ring-1 ring-slateInk/10'
        }`}
      >
        <p className="whitespace-pre-wrap text-sm leading-6">
          {message.content}
          {'streaming' in message && message.streaming && <span className="live-caret"> |</span>}
        </p>
        <p className={`mt-2 text-xs ${isUser ? 'text-white/65' : 'text-slateInk/55'}`}>
          {formatRelativeTime(message.timestamp)}
        </p>
      </div>
    </article>
  );
}

function createUserMessage(content: string, turnIndex: number): UserMessage {
  return {
    id: clientId('user'),
    role: 'user',
    content,
    timestamp: new Date().toISOString(),
    turnIndex,
    status: 'sending'
  };
}

function createBotDraft(turnIndex: number): BotMessage {
  return {
    id: clientId('assistant'),
    role: 'assistant',
    content: '',
    timestamp: new Date().toISOString(),
    turnIndex,
    streaming: true
  };
}

function clientId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID()}`;
}

function shortSession(sessionId: string): string {
  return sessionId.slice(0, 8);
}

function isTokenEvent(event: unknown): event is ChatStreamToken {
  return typeof event === 'object' && event !== null && 'token' in event;
}

function isDoneEvent(event: unknown): event is ChatStreamDone {
  if (typeof event !== 'object' || event === null || !('done' in event)) {
    return false;
  }

  return (event as { done: unknown }).done === true;
}

function isErrorEvent(event: unknown): event is ChatStreamError {
  return typeof event === 'object' && event !== null && 'error' in event;
}
