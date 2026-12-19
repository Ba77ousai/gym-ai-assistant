# Gym AI Assistant

A learning project demonstrating a read-only gym assistant built with
Node.js, Express, and OpenAI function calling.

All gym records are fictional. The application provides an Express backend
API and a bilingual React CRM interface developed with Vite in the same
repository. The Dashboard contains the AI chat; Customers, Events, and
Waitlists provide read-only access to the same demo records. The interface
opens on About this demo, with a Try the assistant button leading to the
Dashboard and a separate link to the source code.

Event searches support direct execution or a local stdio MCP server.

The demo is deployed on Render, including the bilingual CRM and About page:
[Open the live demo](https://gym-ai-assistant-k9b7.onrender.com).

For a short Spanish presentation walkthrough, see [DEMO.md](DEMO.md).

For deployment settings and hosting checks, see [RENDER.md](RENDER.md).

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
- Switch interface labels between English and Spanish; English is the default.
- Browse and filter class schedules and availability.
- Search customers by name or ID and inspect upcoming confirmed bookings.
- Select a class to inspect waitlist counts, positions, customer names, and IDs.
- Render assistant replies with supported Markdown formatting.
- Inspect localized tool labels, execution status, arguments, and result counts.
- Introduce the project, architecture, and limitations on a bilingual About page.
- Explain the demo scope for unsupported questions and answer supported parts
  of mixed requests.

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

The initial view is About this demo / Acerca de esta demo. Select
Try the assistant / Probar el asistente to open the Dashboard chat.
The sidebar also provides direct access to all views.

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

Assistant replies render supported Markdown, including bold text and lists.
Raw HTML and external media are not rendered.

The expandable tool panel displays friendly labels, technical tool names,
execution status, arguments, and summarized result counts.

Changing the interface language updates labels, suggestions, and error
messages. It preserves the draft and previous conversation messages;
existing replies are not translated automatically.

The Dashboard preserves its conversation and draft while navigating to
other CRM views. List views reload their records when reopened.

Customers, Events, and Waitlists use read-only HTTP endpoints without
calling OpenAI. Waitlists matches customer IDs against GET /api/customers
to display names. If names cannot be loaded or matched, it displays a
localized fallback while retaining positions and IDs.

New conversation sends DELETE /api/chat and clears the messages and draft
only after the backend confirms success. Reset does not call OpenAI.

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
session continuity.

On the tested Render deployment path, TRUST_PROXY_HOPS=3 resolved the
visitor IP and ignored an extra client-supplied forwarded prefix. This
value describes the observed hosting path and must be verified again if
the proxy topology changes.

The optional proxy diagnostics endpoint is enabled through
PROXY_CHECK_TOKEN. Remove that variable to disable it.

## HTTP API

| Method and path | Behavior |
| --- | --- |
| `GET /health` | Returns `{ "status": "ok" }` without calling OpenAI. |
| `GET /api/demo-context` | Returns the current local date, fixture base date, and reference time zone without calling OpenAI. |
| `GET /api/events` | Returns generated demo events without calling OpenAI. |
| `GET /api/customers` | Returns fictional customer IDs and names without calling OpenAI. |
| `GET /api/customers/:customerId/bookings` | Returns upcoming confirmed bookings for one customer. |
| `GET /api/events/:eventId/waitlist` | Returns the selected event, waitlist count, and ordered customer IDs and positions. |
| `GET /api/proxy-check` | Returns proxy diagnostics only when enabled with PROXY_CHECK_TOKEN and a matching Bearer token; otherwise returns 404. |
| `POST /api/chat` | Processes a validated message and continues its cookie-based session. |
| `DELETE /api/chat` | Deletes the current session, clears its cookie, and returns 204. |

Customer-booking and waitlist detail endpoints return 200 for valid empty
results, 404 for unknown records, and 400 for invalid identifiers.

The waitlist endpoint returns customer IDs rather than names. Names are
added by the CRM interface using the customer endpoint.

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
- `frontend/`: bilingual React CRM views, chat, Markdown rendering, tool panels,
  browser API helpers, and styles.
- `vite.config.js`: React development server, API proxy, and frontend build settings.
- `config/`: validated runtime settings and session constants.
- `routes/`: chat, reset, customer-booking, and event-waitlist HTTP routes.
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

Verified locally on 2026-12-18:

- All 300 automated tests passed and the frontend production build succeeded.
- The bilingual CRM includes Dashboard, Customers, Events, and Waitlists.
- Event name/date filters, availability, and empty results were checked.
- Customer searches and upcoming confirmed bookings were checked.
- Waitlists displayed ordered positions, customer names, and IDs.
- English/Spanish labels and mobile layouts were checked.
- Dashboard drafts were preserved across navigation.
- A real chat response rendered bold text and a bulleted list, with an
  expandable localized tool panel.

An earlier MVP deployment was verified on Render on 2026-12-17:

- Health, a two-turn booking conversation, and conversation reset worked.
- Event search succeeded with MCP enabled.
- A temporary one-message visitor quota rejected the next request with
  HTTP 429, zero model calls, and zero tokens.
- Proxy diagnostics verified the observed three-hop forwarding path.

On 2026-12-19, all 300 automated tests and the frontend production build
passed after adding the bilingual About page and making it the initial view.
The page and its navigation to the assistant were manually checked locally.

The CRM deployment build was confirmed in Render logs, with MCP enabled.
The project owner subsequently confirmed deployment of the scope instructions
and the About landing page as well. These deployment records do not imply
that every local test case was repeated against the public service.

Automated tests cover additional scenarios with simulated model clients
and local HTTP servers.

The CLI can run one real turn:

```powershell
node --env-file=.env scripts/chat-demo.js "¿Qué clases tienen lugares disponibles mañana?"
```

This command consumes API credit. Each CLI invocation starts a separate
conversation and does not use the HTTP session middleware or HTTP consumption limits.

## Current scope and limitations

- Read-only fictional records; no reservation writes, cancellations,
  payments, or customer authentication.
- Event searches support one date, without date ranges.
- Model-visible booking tools return upcoming confirmed bookings.
- Only search_events supports MCP; booking and waitlist tools execute directly.
- Interface labels support English and Spanish. Previous conversation
  messages retain their original language.
- CRM record views do not call the model.
- Sessions and usage counters are stored in memory for one backend process.
- No runtime mock mode or demo access-code protection is implemented.
- The bilingual CRM, demo scope instructions, and About landing page are deployed
  on Render.

With EVENT_SEARCH_MODE=mcp, HTTP chat event searches execute through a
local stdio MCP child process. The backend and MCP server share the same
demo reference instant and time zone. MCP failures do not silently fall
back to direct execution.
