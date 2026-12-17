# Gym AI Assistant

A learning project demonstrating a read-only gym assistant built with
Node.js, Express, and OpenAI function calling.

All gym records are fictional. The application provides an Express backend
API and a React web interface developed with Vite in the same repository.
Event searches support direct execution or a local stdio MCP server.
Deployment remains pending.

For a short Spanish presentation walkthrough, see [DEMO.md](DEMO.md).

For deployment settings and pending hosting checks, see [RENDER.md](RENDER.md).

## Implemented capabilities

- Search classes by partial name, one local calendar date, and availability.
- Query upcoming confirmed bookings by customer name or ID.
- Return candidates when customer names or class schedules are ambiguous.
- Query waitlist counts and positions by class schedule or event ID.
- Continue conversations using isolated, in-memory sessions.
- Reset a conversation without affecting other visitors.
- Return public summaries of tools used during the current successful turn.
- Enforce request size, message length, context, iteration, and usage limits.
- Log request diagnostics and provider-reported token usage.
- Send messages through a React chat interface with pending and error states.
- Fill the message draft from example questions without sending automatically.
- Inspect tool names, arguments, and summarized results for each assistant reply.
- Start a new conversation from the interface.

The model interprets messages and writes replies. Backend services calculate
availability and waitlist positions and query the fictional records.

## Requirements

- Node.js 26, using native Temporal and built-in environment-file support.
- npm.
- An OpenAI API key with Responses API access and available API credit.

The project uses JavaScript modules. Dependencies are pinned in
`package.json`, with installation resolved by `package-lock.json`.

## Local setup on Windows

From the project directory, install the locked dependencies:

```powershell
npm.cmd ci
```

Create the local environment file only if it does not already exist:

```powershell
Copy-Item .env.example .env
```

Edit `.env` locally and replace the placeholder API key.
Never share the key, commit `.env`, or place credentials in frontend code.

Start the local server:

```powershell
npm.cmd run start:local
```

The default address is `http://localhost:3000`.

Stop the server with Ctrl+C.

When environment variables are supplied by the execution environment, use:

```powershell
npm.cmd start
```

This command does not load `.env` automatically.

## Web interface

The frontend and backend share the root package.json and dependency installation.

Start the backend:

```powershell
npm.cmd run start:local
```

In a separate terminal, start the frontend:

```powershell
npm.cmd run dev:frontend
```

Open http://localhost:5173. Vite proxies /api requests to the backend at
http://localhost:3000. Keep the backend on port 3000 when using this proxy
configuration.

The browser sends the session cookie with chat and reset requests.
OpenAI credentials remain in the backend.

Selecting an example fills the draft without submitting it.
The interface disables message submission and reset controls while an
operation is pending. Failed message requests restore the draft.
Failed reset requests preserve the displayed conversation.

Assistant messages can include an expandable tool panel showing the tool
name, arguments, and summarized result.

New conversation sends DELETE /api/chat and clears the messages and draft
only after the backend confirms success. Reset does not call OpenAI.

Replies currently render as plain text. Markdown markers such as ** may
remain visible.

To test event searches through MCP, start the backend with a temporary
PowerShell environment variable:

```powershell
$env:EVENT_SEARCH_MODE = 'mcp'
npm.cmd run start:local
```

After stopping the backend, remove the temporary variable in that terminal:

```powershell
Remove-Item Env:EVENT_SEARCH_MODE
```

This does not modify .env. The frontend command is the same in both modes.

Stop each development server with Ctrl+C.

If Vite reports an existing process but the frontend is unreachable,
verify the reported process and listening port before bypassing the lock.
After confirming a stale lock, start Vite with:

```powershell
npm.cmd run dev:frontend -- --bypass-lock
```

Build the frontend:

```powershell
npm.cmd run build:frontend
```

The build is generated in frontend/dist, which Git ignores.
Express serves frontend/dist after the API routes. After building, start
the backend and open http://localhost:3000 to use the compiled interface
without Vite. This flow was manually verified locally.

Sending a chat message uses OpenAI API credit. Starting the development
servers, building the frontend, and resetting a conversation do not call
OpenAI.

## Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | HTTP listening port, from 1 through 65535. |
| `TRUST_PROXY_HOPS` | `0` | Trusted proxy hop count, from 0 through 5; verify the hosting path before changing it. |
| `NODE_ENV` | `development` | `development`, `test`, or `production`. |
| `OPENAI_API_KEY` | None | Required non-placeholder API key. |
| `OPENAI_MODEL` | None | Required model ID; the example uses `gpt-6-luna`. |
| `EVENT_SEARCH_MODE` | `direct` | Event search execution: `direct` or `mcp`. |
| `CHAT_MESSAGES_PER_MINUTE` | `5` | Validated POST messages per IP per fixed minute window. |
| `OPENAI_REQUESTS_PER_HOUR` | `60` | Provider request attempts per process per fixed hour window. |

Production mode enables Secure cookies and requires HTTPS for browser
session continuity. Proxy trust is configurable through TRUST_PROXY_HOPS;
the appropriate Render value and deployed visitor-IP behavior remain
unverified. See RENDER.md before sharing the deployment.

## HTTP API

| Method and path | Behavior |
| --- | --- |
| `GET /health` | Returns `{ "status": "ok" }` without calling OpenAI. |
| `GET /api/demo-context` | Returns the current local date, fixture base date, and reference time zone without calling OpenAI. |
| `GET /api/events` | Returns generated demo events without calling OpenAI. |
| `POST /api/chat` | Processes a validated message and continues its cookie-based session. |
| `DELETE /api/chat` | Deletes the current session, clears its cookie, and returns 204. |

`GET /api/events` supports these optional query parameters:

- `name`: non-empty partial class title.
- `date`: valid local calendar date in `YYYY-MM-DD` format.
- `availableOnly`: `true` or `false`.

A chat request contains only a message:

```json
{
  "message": "¿Qué clases tienen lugares disponibles mañana?"
}
```

Successful chat responses contain:

```json
{
  "reply": "Assistant reply based on the available data.",
  "tools": []
}
```

When tools are used, each `tools` entry contains `callId`, `name`,
`arguments`, and a summarized `result`. Previous turns are not reported as
new executions. Internal history and model reasoning are not returned.

The browser must retain and send the session cookie for follow-up messages.
The HTTP client must also retain cookies when testing conversations manually.

Errors include invalid input (400), oversized bodies (413), conversation
conflicts (409), execution or context limits (422), rate limits (429),
capacity exhaustion (503), incomplete assistant responses (502), and
unexpected failures (500).

Local rate and capacity rejections include `Retry-After`.

## Sessions and limits

Sessions use the `gym_chat_session` cookie with HttpOnly, SameSite=Strict,
and Path=/api/chat. Secure is enabled in production.

- Sessions expire after 30 minutes of inactivity.
- At most 100 sessions are stored.
- One turn may run at a time for each session.
- JSON request bodies are limited to 8 KB.
- Messages contain 1 through 1000 characters after trimming.
- Each turn allows at most 4 model requests and 3 tool calls.
- Context is limited to 40 items and 30000 JavaScript string units when serialized.
- Each model request sets a maximum output of 1024 tokens.
- The OpenAI client has a 15-second request timeout and disables automatic retries.
- At most 1000 visitor IP entries are tracked by the message limiter.

Message and model quotas use fixed windows beginning with their first
permitted attempt. Rejected attempts do not extend the window.
Provider attempts still count when the provider returns an error.

All sessions and counters are in memory and reset with the process.
Limits apply to a single process and do not guarantee a strict monetary budget.

Resetting a conversation does not cancel a provider request already in progress.
A turn whose session was deleted cannot save its history.

## Demo data and time

Read-only JSON fixtures are described in [data/README.md](data/README.md).

The server generates event dates once at startup from a reference base date.
The initial reference time zone is `America/Asuncion`.
The chat and event endpoint share this generated event snapshot.

Events expose `start` and `end` as UTC instants, and `localStart` and
`localEnd` as local date-time strings in each event's `timeZone`.
Event schedules should be displayed using the local fields without
converting them again.

Current time is supplied by the backend for each chat turn.
Restart the server to regenerate demo event dates after the snapshot becomes old.

## Architecture

- `server.js`: application startup and HTTP wiring.
- `frontend/`: React chat interface, browser API helpers, and styles.
- `vite.config.js`: React development server, API proxy, and frontend build settings.
- `config/`: validated runtime settings and session constants.
- `routes/`: chat routing, turn handling, and reset handling.
- `middleware/`: HTTP validation, sessions, errors, and diagnostics.
- `integrations/`: OpenAI client and bounded function-calling cycle.
- `mcp/`: stdio MCP event server and the backend's MCP client adapter.
- `tools/`: model-visible definitions, dispatch, execution, and public traces.
- `queries/`: validated query entry points.
- `services/`: business rules, session storage, and consumption limits.
- `repositories/`: read-only access to JSON fixtures.
- `validation/`: Zod schemas.
- `tests/`: automated tests using simulated model responses and local HTTP servers.

Model tools dispatch to backend queries. With `EVENT_SEARCH_MODE=mcp`,
event searches use the MCP server; other tools execute directly.
Tools do not call `GET /api/events`.

Functions have brief English comments. JSON fixture descriptions are kept
in `data/README.md`.

## Diagnostics

Completed chat HTTP responses generate a JSON log containing:

- Server-generated request ID, also returned as `X-Request-Id`.
- Duration in milliseconds and HTTP status.
- Provider request attempt count.
- Names of tool queries that returned supported results.
- Accumulated input, output, total, and cached input tokens.

A token field is `null` when any provider attempt lacks a valid value for
that field. Requests that never call the provider report zero usage.
Local quota rejections are excluded from provider request counts.

Logs do not include API keys, cookies, prompts, replies, arguments, or full records.
They do not estimate monetary charges.

## Tests and verification status

Run the automated suite:

```powershell
npm.cmd test
```

Automated tests use simulated model clients and local HTTP servers.
They do not call OpenAI or require an API key. Test servers close automatically.

Verified during development:

- Business queries, validation, availability, and waitlist ordering.
- Function-call execution and bounded assistant cycles.
- HTTP conversation continuity, session isolation, and reset.
- Safe error responses, quota enforcement, tool summaries, and diagnostics.
- Real OpenAI requests from the CLI for bookings, availability, and waitlists.
- Server health and rejection of an invalid chat request.

On 2026-12-07, a real two-turn HTTP conversation was verified using
`npm.cmd run start:local`:

- The booking query returned Yoga from 18:00 to 19:00 in America/Asuncion.
- A follow-up question retained the conversation and confirmed the start time.
- Tool summaries included only executions from the current turn.
- Conversation reset returned HTTP 204.
- Request diagnostics reported provider calls and token usage.
- The server was stopped after verification.

This verifies the tested scenario with real OpenAI responses.
Automated tests cover additional cases using simulated model clients.

The automated suite passed all 267 tests after adding the frontend reset
API tests. The frontend production build also completed successfully.

On 2026-12-11, the React interface was manually verified with real OpenAI
responses in both direct and MCP event-search modes:

- An availability question returned Strength Training for December 12,
  from 18:00 to 19:00 in America/Asuncion, with two available spots.
- The tool panel displayed search_events, its arguments, and a successful
  result with eventCount equal to 1.
- New conversation cleared the interface and returned HTTP 204.
- Two direct-mode queries used 3837 tokens in total.
- One MCP-mode query used 1924 tokens in total.
- Reset requests reported zero model calls and zero tokens.
- Development servers were stopped after verification.

These token totals describe the tested requests, not a fixed cost per query.

Additional local MVP checks completed on 2026-12-11:

- The interface displayed the server date, fixture base date, and time zone
  at desktop and mobile widths.
- Ambiguous customer names prompted clarification; a follow-up selected
  the customer by ID and returned the correct booking.
- Ambiguous class schedules prompted clarification; a follow-up selected
  Yoga and returned two waitlist entries.
- Waitlist positions 1 and 2 were displayed using customer identifiers
  without inventing names.
- Olivia Bennett was found with no upcoming confirmed bookings.
- An unknown event ID returned not_found.
- Conversation reset returned HTTP 204 without model calls.
- The latest automated run passed 271 tests, and the frontend build succeeded.

The temporal context is loaded when the page opens and refreshed when it
regains focus. Each chat turn independently uses the backend's current time.
The mobile check covered the initial interface; tool panels with populated
conversation content were not separately verified at mobile width.

On 2026-12-15, the automated suite passed all 274 tests after adding
proxy configuration and request-IP tests. Express was configured to
listen explicitly on 0.0.0.0. The Render deployment remains pending.

The CLI can run one real turn:

```powershell
node --env-file=.env scripts/chat-demo.js "¿Qué clases tienen lugares disponibles mañana?"
```

This command consumes API credit. Each CLI invocation starts a separate
conversation and does not use the HTTP session middleware or HTTP consumption limits.

## Current scope and pending work

- Event searches support one date, not date ranges.
- Model-visible booking tools return upcoming confirmed bookings; broader
  temporal and status filters remain pending.
- The React interface supports chat, example questions, tool inspection,
  and conversation reset.
- Replies render as plain text; Markdown formatting remains pending.
- No runtime mock mode is implemented.
- Only `search_events` supports MCP; booking and waitlist tools execute directly.
- Deployment, proxy configuration, and optional demo access-code protection are pending.
- No reservation writes, cancellations, payments, or customer authentication are provided.
- No public deployment URL is available.

With `EVENT_SEARCH_MODE=mcp`, HTTP chat event searches execute through a
local stdio MCP child process. Booking and waitlist tools remain direct.

The backend and MCP server share the same demo reference instant and time zone.
The MCP client closes when the HTTP server shuts down. MCP failures do not
silently fall back to direct execution.

The HTTP-to-MCP flow is tested with a simulated model and a real MCP transport.
On 2026-12-07, HTTP chat was verified with real OpenAI and MCP using
`EVENT_SEARCH_MODE=mcp`. The `search_events` tool returned Strength Training
on December 8 from 18:00 to 19:00 in America/Asuncion, with two available spots.
Conversation reset returned HTTP 204, and the MCP child process was confirmed
to have terminated after server shutdown.

This real verification covers event searches; booking and waitlist tools
remain direct.
