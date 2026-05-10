# Home Assessment Advisor

Home Assessment Advisor is a multi-turn chat application with a NestJS backend and a Next.js App Router frontend. The assistant is designed with a practical home-assessment personality: it is strongest at maintenance priorities, visible safety concerns, inspection preparation, and room-by-room checks, while still being able to answer general questions in a grounded, action-oriented way.

The backend stores sessions in memory, streams assistant responses with SSE, integrates with Gemini when an API key is available, and includes a wired tool-calling loop for home assessment guidance. The frontend bootstraps the session from an HTTP-only cookie, loads the initial history in a Server Component, and proxies chat traffic through a Next.js BFF route so backend configuration and secrets never reach the browser.

## Stack

- NestJS + TypeScript
- Next.js App Router
- React `useOptimistic`
- Tailwind CSS
- Google Gemini streaming API
- Jest + Testing Library
- Docker Compose

## Quick Start

```bash
npm install
cp env.example .env
npm run dev
```

The frontend runs at:

```text
http://localhost:3000
```

The backend runs at:

```text
http://localhost:3001
```

The backend health endpoint is:

```text
http://localhost:3001/health
```

## Running The App

From the repository root, install dependencies once:

```bash
npm install
```

Create the local environment file:

```bash
cp env.example .env
```

Run both apps together:

```bash
npm run dev
```

Or run each app in a separate terminal:

```bash
npm run dev -w @home-assessment/backend
```

```bash
npm run dev -w @home-assessment/frontend
```

Open the frontend:

```text
http://localhost:3000
```

Check that the backend is alive:

```bash
curl http://localhost:3001/health
```

Expected response:

```json
{"status":"ok"}
```

Create a backend session manually:

```bash
curl -X POST http://localhost:3001/chat/session
```

Send a message directly to the NestJS SSE endpoint:

```bash
curl -N -X POST http://localhost:3001/chat/YOUR_SESSION_ID/message \
  -H "Content-Type: application/json" \
  -d '{"message":"What should I check before buying a house with an older roof?"}'
```

The expected shape is:

```text
data: {"token":"..."}

data: {"done":true,"turnIndex":1}
```

Run the full test suite:

```bash
npm test
```

Run type checks:

```bash
npm run lint -w @home-assessment/backend
npm run lint -w @home-assessment/frontend
```

Build both applications:

```bash
npm run build -w @home-assessment/backend
npm run build -w @home-assessment/frontend
```

Useful root scripts:

```bash
npm run dev
npm run build
npm run test
npm run lint
```

## Environment Variables

Create a `.env` file at the repository root:

```bash
cp env.example .env
```

Use this shape:

```env
LLM_API_KEY=
LLM_MODEL=gemini-2.0-flash
NESTJS_BASE_URL=http://localhost:3001
BACKEND_PORT=3001
FRONTEND_PORT=3000
NEXT_PUBLIC_APP_NAME=Home Assessment Advisor
```

Only the root `.env` is needed:

```text
/.env
```

Do not create or commit extra environment files inside `apps/` or `apps/backend/src/`. The `.env` file is ignored by Git and should never be committed.

## Getting A Gemini API Key

1. Go to Google AI Studio:

```text
https://aistudio.google.com/app/apikey
```

2. Sign in with a Google account.
3. Click **Create API key**.
4. Select an existing project or create a new one.
5. Copy the generated key.
6. Paste it into the root `.env` file:

```env
LLM_API_KEY=your_api_key_here
LLM_MODEL=gemini-2.0-flash
```

Restart the backend after changing `.env`:

```bash
npm run dev -w @home-assessment/backend
```

If Gemini returns `429 RESOURCE_EXHAUSTED`, the integration is reaching Google correctly, but the selected project has no quota available for that model. In that case, check Google AI Studio usage, rate limits, and billing for the selected project.

## Changing Models

The model is controlled with `LLM_MODEL`:

```env
LLM_MODEL=gemini-2.0-flash
```

You can try a lighter model if the default model has quota limits:

```env
LLM_MODEL=gemini-2.0-flash-lite
```

After changing the model, restart the backend.

## Behavior With And Without An API Key

With `LLM_API_KEY`:

- The backend calls Gemini.
- Responses are streamed through SSE.
- The assistant uses the full conversation history.
- The tool-calling loop can run before streaming the final response.
- The browser never sees the Gemini key or the NestJS URL.

Without `LLM_API_KEY`:

- The app still works.
- Sessions, history, optimistic UI, BFF proxy, and SSE flow remain testable.
- A local fallback advisor returns practical home-assessment guidance.

If `LLM_API_KEY` is present but Gemini is unavailable, over quota, or returns an error, the NestJS SSE endpoint emits:

```text
data: {"error":"LLM unavailable"}
```

The backend terminal logs the provider error details so the issue can be diagnosed without exposing secrets to the browser.

## Assistant Personality

The assistant is named **Home Assessment Advisor**.

Its primary focus is:

- Home maintenance priorities
- Visible safety concerns
- Inspection preparation
- Room-by-room assessment
- Practical next steps for homeowners

It can answer broader questions, but it keeps a practical risk-first tone. For high-stakes areas such as legal, medical, financial, electrical, structural, or safety-critical decisions, it gives general guidance and recommends confirming with a qualified professional.

## Questions To Try

Use these prompts to test the experience:

1. `What should I check before buying a house with an older roof?`
2. `I am worried about a basement before a pre-purchase inspection. What should I look for?`
3. `Give me important advice about making a house safer for children.`
4. `What should I know before installing new lights in my kitchen?`
5. `Help me plan my week, but use a practical risk-first approach.`

The second prompt is a good tool-calling scenario because it asks for room-specific guidance.

## Sample Q&A

### 1. Roof assessment

**Q:** What should I check before buying a house with an older roof?

**A:** Start with visible roof age indicators: curled shingles, missing tabs, damaged flashing, and uneven roof planes. Then check the attic for moisture stains, daylight around penetrations, damp insulation, and staining around penetrations such as chimneys, valleys, skylights, and vent boots. If there are active leaks or soft decking, prioritize a roofing contractor before cosmetic repairs.

### 2. Tool call example

**Q:** I am worried about a basement before a pre-purchase inspection. What should I look for?

**A:** The assistant can call `get_room_assessment_guidance` with `{ "room": "basement", "concern": "pre-purchase inspection" }`. The tool returns checkpoints, red flags, and next steps. The final answer should cover foundation cracks, moisture signs, sump pump operation, exposed plumbing, electrical panels, active water intrusion, mineral deposits, unsafe wiring near damp areas, and temporary structural supports.

### 3. General question with home-focused personality

**Q:** Help me plan my week.

**A:** Yes, I can help you plan. My main specialty is home assessment, so I use a practical risk-first approach: list what matters, separate urgent from optional, block time for the highest-impact tasks, and leave a short buffer for surprises. If this is a home project plan, start with safety, water, electrical, and structural items before finishes.

## Docker

```bash
cp env.example .env
docker compose up --build
```

This starts:

- Frontend: `http://localhost:3000`
- Backend: `http://localhost:3001`
- Health check: `http://localhost:3001/health`

## Architecture Notes

The browser never calls NestJS directly. `app/api/chat/route.ts` reads the HTTP-only session cookie, applies a per-session rate limit, calls the NestJS SSE endpoint, and streams the backend response to the browser. This keeps backend URLs and provider secrets out of the browser network tab.

`app/page.tsx` is a Server Component. It reads the session cookie with `cookies()`, fetches the initial history server-side, and passes `initialMessages` to `ChatBox`. There is no client-side bootstrap effect and no `localStorage`.

`ChatBox` is a Client Component. It owns the input, send button, live message list, optimistic user bubble, streaming assistant bubble, turn counter, auto-scroll, and error states.

The backend is split by responsibility:

- `SessionModule`: session lifecycle, in-memory history, idle expiration
- `ChatModule`: routes and SSE orchestration
- `LlmModule`: Gemini calls, streaming, fallback behavior, finish-reason handling
- `ToolModule`: home assessment tool handlers
- `HealthModule`: health endpoint

Session expiration uses an injectable clock so it can be tested deterministically.

## Testing

Run all tests:

```bash
npm test
```

Run type checks:

```bash
npm run lint -w @home-assessment/backend
npm run lint -w @home-assessment/frontend
```

Build both apps:

```bash
npm run build -w @home-assessment/backend
npm run build -w @home-assessment/frontend
```

Backend coverage includes session lifecycle, idle expiration, LLM streaming, tool calling, and controller behavior. Frontend coverage includes initial rendering, optimistic UI rollback, and the BFF streaming proxy.

## Bonus Items Included

- Health endpoint
- Backend IP rate-limit guard
- Docker Compose
- Edge runtime for `app/api/chat/route.ts`
- Per-session BFF rate limit with `Retry-After`
- Auto-scroll
- Disabled send button while in-flight
- Enter to submit
- Relative timestamps

The BFF chat route uses the Edge Runtime with:

```ts
export const runtime = 'edge';
```

This keeps the streaming proxy lightweight and close to the browser while still hiding the NestJS URL and provider credentials. The route reads the HTTP-only cookie, calls NestJS with `cache: 'no-store'`, and returns the backend `ReadableStream` directly.
