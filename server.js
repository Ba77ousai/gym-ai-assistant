import express from 'express';
import { fileURLToPath } from 'node:url';
import { handleJsonError } from './middleware/handle-json-error.js';
import { readOpenAIConfig } from './config/openai-config.js';
import { createOpenAIClient } from './integrations/openai-client.js';
import { createChatSessionStore } from './services/chat-session-store.js';
import { createChatHandler } from './routes/chat-handler.js';
import { createChatRouter } from './routes/chat-router.js';
import { readChatLimitConfig } from './config/chat-limit-config.js';
import { createChatConsumptionLimits } from './services/chat-consumption-limits.js';
import { createChatRequestDiagnosticsMiddleware } from './middleware/chat-request-diagnostics.js';
import { readServerConfig } from './config/server-config.js';
import { readEventSearchMode } from './config/event-search-config.js';
import { createMcpEventSearch } from './mcp/event-search-client.js';
import { createDemoData } from './services/demo-service.js';
import { createDemoContextHandler } from './routes/demo-context-handler.js';
import { createCustomersRouter } from './routes/customers-router.js';
import { createWaitlistsRouter } from './routes/waitlists-router.js';
import {
  filterEventsByDate,
  filterAvailableEvents,
  filterEventsByName
} from './services/event-service.js';

const { port, secureCookies, trustProxyHops } = readServerConfig();

const app = express();
app.set('trust proxy', trustProxyHops);
app.use('/api/chat', createChatRequestDiagnosticsMiddleware());
app.use(
  '/api/chat',
  express.json({ limit: '8kb' }),
  handleJsonError
);
const demoInstant = Temporal.Now.instant();
app.locals.demoData = await createDemoData(demoInstant);

const openAIConfig = readOpenAIConfig();
const openAIClient = createOpenAIClient(openAIConfig.apiKey);
const chatSessionStore = createChatSessionStore();

const chatLimits = createChatConsumptionLimits(readChatLimitConfig());

const eventSearchMode = readEventSearchMode();
const mcpEventSearch = eventSearchMode === 'mcp'
  ? await createMcpEventSearch(
      demoInstant,
      app.locals.demoData.timeZone
    )
  : null;

const chatHandler = createChatHandler({
  client: chatLimits.wrapClient(openAIClient),
  model: openAIConfig.model,
  store: chatSessionStore,
  demo: app.locals.demoData,
  searchEvents: mcpEventSearch?.searchEvents
});

app.use('/api/chat', createChatRouter(chatHandler, {
  store: chatSessionStore,
  secureCookies,
  limits: chatLimits
}));

// Sends the health status as JSON; the handler returns no value.
app.get('/health', (request, response) => {
  response.json({ status: 'ok' });
});

// Returns proxy diagnostics only when a private diagnostic token is configured.
app.get('/api/proxy-check', (request, response) => {
  const token = process.env.PROXY_CHECK_TOKEN;

  if (!token || request.get('Authorization') !== `Bearer ${token}`) {
    response.sendStatus(404);
    return;
  }

  response.set('Cache-Control', 'no-store');
  response.json({
    trustProxyHops: app.get('trust proxy'),
    socketAddress: request.socket.remoteAddress,
    forwardedFor: request.get('X-Forwarded-For') ?? null,
    resolvedIp: request.ip,
    resolvedIps: request.ips
  });
});

app.get('/api/demo-context', createDemoContextHandler({
  demo: app.locals.demoData
}));

app.use('/api/customers', createCustomersRouter({
  demo: app.locals.demoData
}));

app.use('/api/events', createWaitlistsRouter({
  demo: app.locals.demoData
}));

// Sends demo events, optionally filtered by name, local date, and availability.
app.get('/api/events', (request, response) => {
  const demo = app.locals.demoData;
  const { date, availableOnly, name } = request.query;

  if (
    name !== undefined &&
    (typeof name !== 'string' || name.trim().length === 0)
  ) {
    response.status(400).json({
      error: 'name must be a non-empty string.'
    });
    return;
  }

  if (
    availableOnly !== undefined &&
    availableOnly !== 'true' &&
    availableOnly !== 'false'
  ) {
    response.status(400).json({
      error: 'availableOnly must be true or false.'
    });
    return;
  }

  let events = demo.events;

  if (name !== undefined) {
    events = filterEventsByName(events, name);
  }

  if (availableOnly === 'true') {
    events = filterAvailableEvents(events);
  }

  if (date === undefined) {
    response.json({ ...demo, events });
    return;
  }

  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    response.status(400).json({
      error: 'date must use YYYY-MM-DD format.'
    });
    return;
  }

  let targetDate;

  try {
    targetDate = Temporal.PlainDate.from(date);
  } catch (error) {
    if (!(error instanceof RangeError)) {
      throw error;
    }

    response.status(400).json({
      error: 'date must be a valid calendar date.'
    });
    return;
  }

  response.json({
    ...demo,
    events: filterEventsByDate(events, targetDate, demo.timeZone)
  });
});

const frontendDirectory = fileURLToPath(
  new URL('./frontend/dist/', import.meta.url)
);

app.use(express.static(frontendDirectory));

// Logs the server address and selected event search mode after startup.
const httpServer = app.listen(port, '0.0.0.0', () => {
  console.log(`Server listening on http://localhost:${port}`);
  console.log(`Event search mode: ${eventSearchMode}`);
});

let stopping = false;

// Closes the MCP child process and reports shutdown failures safely.
async function closeMcp() {
  try {
    await mcpEventSearch?.close();
  } catch {
    console.error('MCP shutdown failed.');
    process.exitCode = 1;
  }
}

// Stops accepting HTTP requests and closes the MCP connection.
async function stopServer() {
  if (stopping) {
    return;
  }

  stopping = true;

  const httpClosed = new Promise((resolve) => {
    httpServer.close(resolve);
  });

  await closeMcp();
  await httpClosed;
}

process.once('SIGINT', stopServer);
process.once('SIGTERM', stopServer);

httpServer.once('error', () => {
  console.error('HTTP server failed.');
  process.exitCode = 1;
  void closeMcp();
});
