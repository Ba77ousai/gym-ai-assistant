# Render deployment

## Deployment status

The application has been verified locally. A public Render deployment
has not yet been created or verified.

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

| Variable | Initial value |
| --- | --- |
| NODE_ENV | production |
| OPENAI_API_KEY | Set privately in Render |
| OPENAI_MODEL | gpt-6-luna, or another verified accessible model |
| EVENT_SEARCH_MODE | direct |
| TRUST_PROXY_HOPS | 0 until the actual proxy path is verified |
| CHAT_MESSAGES_PER_MINUTE | 5 |
| OPENAI_REQUESTS_PER_HOUR | 60 |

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

Do not assume a proxy count or enable unrestricted trust. Before sharing
the demo, verify the actual forwarding path and configure the appropriate
count. Confirm that:

- Separate visitors are identified as expected.
- A caller-supplied X-Forwarded-For prefix cannot select an arbitrary
  rate-limit identity.
- The per-visitor quota and global model quota behave as intended.

This verification is pending. Do not describe deployed per-visitor
limits as verified until it has been completed.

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
- Open the HTTPS root URL and verify JavaScript, CSS, and temporal context.
- Complete the proxy verification before sharing the demo.
- With separate approval for API usage, send a chat question, continue
  the conversation, inspect the tool panel, and reset the session.
- Verify the reset returns 204 and does not call OpenAI.
- Review request diagnostics and token usage.
- Test at mobile width.
- Record the actual deployment URL and verified results.

## MCP mode

Start with direct mode to verify the deployment.

To demonstrate MCP, change EVENT_SEARCH_MODE to mcp and restart or
redeploy the service. The backend starts a local stdio child process;
no public MCP endpoint or second service is required.

Verify a real event-search question after this change. Only search_events
uses MCP; booking and waitlist tools remain direct.

MCP behavior on Render has not yet been verified.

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
