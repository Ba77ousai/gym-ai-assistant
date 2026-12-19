# Render deployment

## Deployment status

The application is deployed at:
[Open the live demo](https://gym-ai-assistant-k9b7.onrender.com).

The bilingual CRM, assistant scope instructions, and About landing page have
been deployed. The project owner confirmed deployment through commit 1e8a679.
The interface opens on About this demo; Try the assistant leads to the Dashboard.

The initial deployment was verified with health, conversation continuity,
reset, MCP event search, visitor quota rejection, and proxy diagnostics.
These checks cover the tested scenarios, not every possible deployment path.

Use one Node Web Service to serve the Express API and the compiled
React interface. A separate frontend service is not required.

## Service settings

| Setting | Value |
| --- | --- |
| Source repository | https://github.com/Ba77ousai/gym-ai-assistant |
| Branch | main |
| Root directory | Repository root |
| Runtime | Node |
| Instance type | Free |
| Build command | npm ci --include=dev && npm run build:frontend |
| Start command | npm start |
| Health check path | /health |

The .node-version file selects Node 26.13.1. Remove conflicting
NODE_VERSION settings if the service should use this file.

The build installs development dependencies because Vite and its React
plugin are required to compile the interface. Express serves the generated
frontend/dist directory at runtime.

Do not run the Vite development server on Render.

## Environment variables

Configure these values in the Render service:

| Variable | Deployment guidance |
| --- | --- |
| NODE_ENV | production |
| OPENAI_API_KEY | Set privately in Render |
| OPENAI_MODEL | gpt-6-luna, or another verified accessible model |
| EVENT_SEARCH_MODE | mcp for the demonstrated MCP event search; direct is also supported |
| TRUST_PROXY_HOPS | 3 on the tested Render forwarding path; verify again if the topology changes |
| CHAT_MESSAGES_PER_MINUTE | 5 |
| OPENAI_REQUESTS_PER_HOUR | 60 |
| PROXY_CHECK_TOKEN | Optional private token for proxy diagnostics; omit to disable the endpoint |

The quota values above are the normal demo settings, not a live readback of
the Render environment. A temporary one-message quota was used during testing;
restore the normal setting after any such test.

Use Render's PORT environment variable. The application listens on
0.0.0.0 and validates the supplied port.

Do not upload .env or place the API key in frontend variables.
The start command reads the service environment without loading .env.

Production mode enables Secure session cookies. Verify conversations
through the public HTTPS URL.

## Proxy verification

TRUST_PROXY_HOPS defaults to 0 and accepts integers from 0 through 5.
It controls Express's trust proxy setting.

With 0, Express uses the socket address. Behind Render, visitors may
therefore share a proxy address and the same message quota.

On the tested Render path, TRUST_PROXY_HOPS=3 resolved the same visitor IP
with and without an extra client-supplied X-Forwarded-For prefix. The prefix
did not change the resolved rate-limit identity. This does not establish the
correct count for a different proxy topology.

GET /api/proxy-check returns diagnostics only when PROXY_CHECK_TOKEN is set
and Authorization contains the matching Bearer token. Otherwise it returns
404. Remove the variable to disable diagnostics when they are not needed.

Do not assume a proxy count or enable unrestricted trust. If the hosting path
changes, verify the forwarding path again. Further checks can confirm that:

- Separate visitors are identified as expected.
- A caller-supplied X-Forwarded-For prefix cannot select an arbitrary
  rate-limit identity.
- The per-visitor quota and global model quota behave as intended.

A live test with a temporary one-message visitor quota returned 200 for the
first chat request and 429 for the next, with zero model calls and zero tokens
on rejection. Global model quota enforcement is covered by automated tests;
it was not separately exhausted on Render. Separate-visitor isolation was not
established by the single-visitor proxy-prefix test.

## Verification checklist

Before deployment:

- Run npm test and npm run build:frontend.
- Review the files included in the commit.
- Confirm .env, node_modules, and frontend/dist are ignored by Git.
- Commit and push only after explicit approval.
- Confirm the Free instance selection and review workspace usage limits.

After deployment:

- Confirm the expected Node version and successful frontend build.
- Confirm GET /health returns 200 with {"status":"ok"}.
- Open the HTTPS root URL, confirm About this demo appears, and use
  Try the assistant to verify the Dashboard and temporal context.
- Verify Customers, Events, Waitlists, EN/ES labels, and the GitHub link.
- Repeat proxy verification if the hosting path has changed.
- With separate approval for API usage, send a chat question, continue
  the conversation, inspect the tool panel, and reset the session.
- Verify the reset returns 204 and does not call OpenAI.
- Review request diagnostics and token usage.
- Test at mobile width.
- Record the actual deployment URL and verified results.

## MCP mode

The demonstrated deployment uses EVENT_SEARCH_MODE=mcp. Direct mode remains
available for comparison or initial verification of a new service.

To demonstrate MCP, change EVENT_SEARCH_MODE to mcp and restart or
redeploy the service. The backend starts a local stdio child process;
no public MCP endpoint or second service is required.

Verify a real event-search question after this change. Only search_events
uses MCP; booking and waitlist tools remain direct.

MCP event search was verified on Render: the startup log reported mcp and a
real availability question completed successfully using search_events.

## Free instance limitations

Render Free services can suspend after inactivity and take time to
reactivate. Instance hours, bandwidth, and build usage have limits.
Review the current documentation and workspace billing settings.

The filesystem is ephemeral. This project reads packaged JSON fixtures
and does not require persistent filesystem writes.

Sessions, quotas, and counters are stored in memory and reset when the
process restarts. Demo event dates are regenerated at startup.

OpenAI API usage is billed separately. Application quotas do not
guarantee a strict monetary spending cap.

## Official references

- https://render.com/docs/deploy-node-express-app
- https://render.com/docs/node-version
- https://render.com/docs/web-services
- https://render.com/docs/free
- https://expressjs.com/en/guide/behind-proxies/
