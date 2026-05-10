import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { ChatBox } from '@/components/ChatBox';
import { fetchBackendHistory } from '@/lib/backend';
import { SESSION_COOKIE_NAME } from '@/lib/session-cookie';

export default async function Page() {
  const cookieStore = await cookies();
  const sessionId = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (!sessionId) {
    redirect('/api/session?next=/');
  }

  const historyResult = await fetchBackendHistory(sessionId);

  if (historyResult.expired || !historyResult.history) {
    redirect('/api/session?next=/');
  }

  return (
    <main className="min-h-screen bg-field">
      <section className="mx-auto flex min-h-screen w-full max-w-5xl flex-col px-4 py-5 sm:px-6 lg:px-8">
        <header className="mb-5 flex flex-col gap-3 border-b border-slateInk/10 pb-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-medium uppercase text-moss">
              Home Assessment
            </p>
            <h1 className="mt-1 text-3xl font-semibold text-slateInk sm:text-4xl">
              Home Assessment Advisor
            </h1>
          </div>
          <p className="max-w-xl text-sm leading-6 text-slateInk/70">
            Ask about maintenance priorities, inspection preparation, visible safety concerns, and
            room-by-room checks.
          </p>
        </header>

        <ChatBox
          session={{ sessionId }}
          initialMessages={historyResult.history.messages}
          initialTurnCount={historyResult.history.turnCount}
        />
      </section>
    </main>
  );
}
