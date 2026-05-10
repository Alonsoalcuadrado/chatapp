import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ChatBox } from '@/components/ChatBox';
import { ChatMessage } from '@/types/chat';

describe('ChatBox', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    window.HTMLElement.prototype.scrollIntoView = jest.fn();
    Object.defineProperty(globalThis, 'crypto', {
      value: {
        randomUUID: jest.fn(() => 'client-id')
      },
      configurable: true
    });
    Object.defineProperty(globalThis, 'fetch', {
      value: jest.fn(),
      configurable: true
    });
  });

  it('renders initial messages', () => {
    const initialMessages: ChatMessage[] = [
      {
        id: 'u1',
        role: 'user',
        content: 'How should I inspect a roof?',
        timestamp: new Date().toISOString(),
        turnIndex: 1
      },
      {
        id: 'b1',
        role: 'assistant',
        content: 'Start with shingles, flashing, and attic moisture stains.',
        timestamp: new Date().toISOString(),
        turnIndex: 1
      }
    ];

    render(
      <ChatBox
        session={{ sessionId: 'session-123456' }}
        initialMessages={initialMessages}
        initialTurnCount={1}
      />
    );

    expect(screen.getByText('How should I inspect a roof?')).toBeInTheDocument();
    expect(
      screen.getByText('Start with shingles, flashing, and attic moisture stains.')
    ).toBeInTheDocument();
  });

  it('shows the optimistic user bubble before fetch resolves', async () => {
    const user = userEvent.setup();

    jest.spyOn(globalThis, 'fetch').mockImplementation(
      () =>
        new Promise<Response>(() => {
          return undefined;
        })
    );

    render(
      <ChatBox session={{ sessionId: 'session-123456' }} initialMessages={[]} initialTurnCount={0} />
    );

    await user.type(screen.getByPlaceholderText('Ask about a home assessment concern'), 'Check roof');
    await user.click(screen.getByRole('button', { name: 'Send' }));

    expect(screen.getByText('Check roof')).toBeInTheDocument();
  });

  it('rolls back the optimistic bubble on request failure', async () => {
    const user = userEvent.setup();
    let rejectFetch: (error: Error) => void = () => undefined;

    jest.spyOn(globalThis, 'fetch').mockImplementation(
      () =>
        new Promise<Response>((_resolve, reject) => {
          rejectFetch = reject;
        })
    );

    render(
      <ChatBox session={{ sessionId: 'session-123456' }} initialMessages={[]} initialTurnCount={0} />
    );

    await user.type(screen.getByPlaceholderText('Ask about a home assessment concern'), 'Check roof');
    await user.click(screen.getByRole('button', { name: 'Send' }));

    await act(async () => {
      rejectFetch(new Error('Connection lost, please retry.'));
    });

    await waitFor(() => {
      expect(screen.queryByText('Check roof')).not.toBeInTheDocument();
    });
    expect(screen.getByText('Connection lost, please retry.')).toBeInTheDocument();
  });
});
