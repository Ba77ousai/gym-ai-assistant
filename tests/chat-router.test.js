import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import express from 'express';
import { createChatRouter } from '../routes/chat-router.js';
import { handleJsonError } from '../middleware/handle-json-error.js';
import { createChatSessionStore } from '../services/chat-session-store.js';
import { createChatHandler } from '../routes/chat-handler.js';
import { createDemoData } from '../services/demo-service.js';
import { chatSessionConfig } from '../config/chat-session-config.js';
import { createChatConsumptionLimits } from '../services/chat-consumption-limits.js';
import { createChatRequestDiagnosticsMiddleware } from '../middleware/chat-request-diagnostics.js';
import { createMcpEventSearch } from '../mcp/event-search-client.js';
import { queryEventsFromTool } from '../queries/events-tool-query.js';

// Starts an isolated local HTTP server and schedules its automatic shutdown.
async function startTestServer(t, handler, options = {}) {
  const app = express();

  app.use(
    '/api/chat',
    createChatRequestDiagnosticsMiddleware({
      log: options.log ?? (() => {})
    }),
    express.json({ limit: '8kb' }),
    handleJsonError,
    createChatRouter(handler, options)
  );

  const server = app.listen(0, '127.0.0.1');

  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => {
      if (error) {
        reject(error);
      } else {
        resolve();
      }
    });
  }));

  await once(server, 'listening');

  return `http://127.0.0.1:${server.address().port}/api/chat`;
}

// Verifies a valid HTTP request reaches the handler with a normalized message.
test('routes valid chat messages to the supplied handler', async (t) => {
  const handler = mock.fn((request, response) => {
    response.json({ message: response.locals.chatMessage });
  });
  const url = await startTestServer(t, handler);

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: '  Hello  ' })
  });

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { message: 'Hello' });
  assert.equal(handler.mock.callCount(), 1);
});

// Verifies invalid HTTP bodies are rejected before the chat handler executes.
test('blocks invalid chat requests before invoking the handler', async (t) => {
  const handler = mock.fn((request, response) => {
    response.json({ unexpected: true });
  });
  const url = await startTestServer(t, handler);
  const cases = [
    { body: '{}', status: 400 },
    { body: '{"message":" "}', status: 400 },
    { body: '{"message":"Hello","history":[]}', status: 400 },
    { body: '{"message":}', status: 400 },
    {
      body: JSON.stringify({ message: 'a'.repeat(9000) }),
      status: 413
    }
  ];

  for (const { body, status } of cases) {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body
    });
    const payload = await response.json();

    assert.equal(response.status, status);
    assert.equal(typeof payload.error, 'string');
  }

  assert.equal(handler.mock.callCount(), 0);
});

// Verifies cookie-based conversation continuity and isolation between visitors.
test('preserves chat sessions without mixing visitor histories', async (t) => {
  const store = createChatSessionStore(() => 1000);
  const handler = (request, response) => {
    const session = response.locals.chatSession;
    const history = [
      ...session.history,
      { role: 'user', content: response.locals.chatMessage }
    ];
    const saved = store.saveSessionHistory(session.id, history);

    assert.equal(saved.status, 'success');
    response.json({
      messages: history.map((item) => item.content)
    });
  };
  const url = await startTestServer(t, handler, { store });

  const first = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: 'First message' })
  });

  assert.equal(first.status, 200);
  assert.deepEqual(await first.json(), {
    messages: ['First message']
  });

  const firstCookie = first.headers.get('set-cookie');

  assert.ok(firstCookie);
  assert.match(firstCookie, /HttpOnly/);
  assert.match(firstCookie, /SameSite=Strict/);
  assert.match(firstCookie, /Path=\/api\/chat/);

  const cookie = firstCookie.split(';')[0];
  const continued = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: cookie
    },
    body: JSON.stringify({ message: 'Second message' })
  });

  assert.equal(continued.status, 200);
  assert.deepEqual(await continued.json(), {
    messages: ['First message', 'Second message']
  });
  assert.equal(
    continued.headers.get('set-cookie').split(';')[0],
    cookie
  );

  const otherVisitor = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: 'Another visitor' })
  });

  assert.equal(otherVisitor.status, 200);
  assert.deepEqual(await otherVisitor.json(), {
    messages: ['Another visitor']
  });
  assert.notEqual(
    otherVisitor.headers.get('set-cookie').split(';')[0],
    cookie
  );
});

// Verifies asynchronous handler failures produce a safe HTTP error response.
test('handles asynchronous chat failures without exposing details', async (t) => {
  const handler = mock.fn(async () => {
    throw Object.assign(new Error('Private provider details'), {
      apiKey: 'fake-secret',
      history: [{ role: 'user', content: 'Private message' }]
    });
  });
  const url = await startTestServer(t, handler);

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: 'Hello' })
  });

  assert.equal(response.status, 500);
  assert.deepEqual(await response.json(), {
    error: 'The chat request could not be completed.'
  });
  assert.equal(handler.mock.callCount(), 1);
});

// Creates a simulated completed Responses API message for integration tests.
function createMockAssistantResponse(text, id) {
  return {
    status: 'completed',
    output_text: text,
    output: [{
      type: 'message',
      id,
      role: 'assistant',
      status: 'completed',
      content: [{
        type: 'output_text',
        text,
        annotations: []
      }]
    }]
  };
}

// Verifies the full HTTP chat flow, session isolation, and recovery after failure.
test('integrates HTTP chat with tools and isolated conversation histories', async (t) => {
  const demo = await createDemoData('2026-12-04T12:00:00Z');
  const store = createChatSessionStore(() => 1000);
  const providerFailure = new Error('Private simulated provider failure');
  const responses = [
    {
      status: 'completed',
      output: [{
        type: 'function_call',
        call_id: 'call-http-bookings',
        name: 'get_upcoming_bookings_by_name',
        arguments: '{"name":"James Parker"}'
      }]
    },
    createMockAssistantResponse('James Parker tiene una reserva de Yoga.', 'msg-1'),
    createMockAssistantResponse('La clase empieza a las 18:00.', 'msg-2'),
    createMockAssistantResponse('Hello!', 'msg-3'),
    providerFailure,
    createMockAssistantResponse('Continuamos con tu consulta de Yoga.', 'msg-4')
  ];
  const create = mock.fn(async () => {
    const response = responses.shift();

    if (response instanceof Error) {
      throw response;
    }

    assert.ok(response);
    return response;
  });
  const handler = createChatHandler({
    client: { responses: { create } },
    model: 'test-model',
    store,
    demo,
    getInstant: () => '2026-12-04T12:00:00Z'
  });
  const url = await startTestServer(t, handler, { store });

  // Sends a local chat request with an optional visitor cookie.
  async function sendMessage(message, cookie) {
    const headers = { 'Content-Type': 'application/json' };

    if (cookie) {
      headers.Cookie = cookie;
    }

    return fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({ message })
    });
  }

  const first = await sendMessage('¿Qué reservas tiene James Parker?');

  assert.equal(first.status, 200);
  assert.deepEqual(await first.json(), {
    reply: 'James Parker tiene una reserva de Yoga.',
    tools: [{
      callId: 'call-http-bookings',
      name: 'get_upcoming_bookings_by_name',
      arguments: { name: 'James Parker' },
      result: { status: 'found', bookingCount: 1 }
    }]
  });

  const cookie = first.headers.get('set-cookie').split(';')[0];
  const toolOutput = create.mock.calls[1].arguments[0].input.find(
    (item) => item.type === 'function_call_output'
  );

  assert.ok(toolOutput);
  assert.equal(toolOutput.call_id, 'call-http-bookings');

  const bookings = JSON.parse(toolOutput.output);

  assert.equal(bookings.status, 'found');
  assert.equal(bookings.customer.id, 'customer-004');
  assert.deepEqual(
    bookings.bookings.map((booking) => booking.id),
    ['booking-004']
  );
  assert.equal(
    bookings.bookings[0].event.localStart,
    '2026-12-05T18:00'
  );
  assert.equal(
    bookings.bookings[0].event.localEnd,
    '2026-12-05T19:00'
  );

  const followUp = await sendMessage('¿A qué hora?', cookie);

  assert.equal(followUp.status, 200);
  assert.deepEqual(await followUp.json(), {
    reply: 'La clase empieza a las 18:00.',
    tools: []
  });
  assert.ok(
    create.mock.calls[2].arguments[0].input.some(
      (item) =>
        item.type === 'function_call_output' &&
        item.call_id === 'call-http-bookings'
    )
  );

  const otherVisitor = await sendMessage('Hello');

  assert.equal(otherVisitor.status, 200);
  assert.deepEqual(await otherVisitor.json(), { reply: 'Hello!', tools: [] });
  assert.notEqual(
    otherVisitor.headers.get('set-cookie').split(';')[0],
    cookie
  );
  assert.deepEqual(create.mock.calls[3].arguments[0].input, [
    { role: 'user', content: 'Hello' }
  ]);

  const failed = await sendMessage('Fail this turn', cookie);

  assert.equal(failed.status, 500);
  assert.deepEqual(await failed.json(), {
    error: 'The chat request could not be completed.'
  });

  const recovered = await sendMessage('Continuemos', cookie);

  assert.equal(recovered.status, 200);
  assert.deepEqual(await recovered.json(), {
    reply: 'Continuamos con tu consulta de Yoga.',
    tools: []
  });
  assert.deepEqual(
    create.mock.calls[5].arguments[0].input
      .filter((item) => item.role === 'user')
      .map((item) => item.content),
    ['¿Qué reservas tiene James Parker?', '¿A qué hora?', 'Continuemos']
  );
  assert.equal(create.mock.callCount(), 6);
  assert.equal(responses.length, 0);
});

// Verifies reset deletes only the current session and later messages start fresh.
test('resets one conversation without affecting another visitor', async (t) => {
  const store = createChatSessionStore(() => 1000);
  const firstSession = store.createSession();
  const otherSession = store.createSession();
  const history = [{ role: 'user', content: 'Previous message' }];

  store.saveSessionHistory(firstSession.id, history);
  store.saveSessionHistory(otherSession.id, history);

  const handler = mock.fn((request, response) => {
    response.json({
      historyLength: response.locals.chatSession.history.length
    });
  });
  const url = await startTestServer(t, handler, { store });
  const cookie = `${chatSessionConfig.cookieName}=${firstSession.id}`;

  const reset = await fetch(url, {
    method: 'DELETE',
    headers: { Cookie: cookie }
  });

  assert.equal(reset.status, 204);
  assert.equal(await reset.text(), '');
  assert.ok(
    reset.headers.get('set-cookie').startsWith(
      `${chatSessionConfig.cookieName}=;`
    )
  );
  assert.match(reset.headers.get('set-cookie'), /Expires=Thu, 01 Jan 1970/);
  assert.equal(store.getSession(firstSession.id), null);
  assert.deepEqual(store.getSession(otherSession.id).history, history);
  assert.equal(handler.mock.callCount(), 0);

  const restarted = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: cookie
    },
    body: JSON.stringify({ message: 'Start again' })
  });

  assert.equal(restarted.status, 200);
  assert.deepEqual(await restarted.json(), { historyLength: 0 });
  assert.notEqual(
    restarted.headers.get('set-cookie').split(';')[0],
    cookie
  );
  assert.equal(handler.mock.callCount(), 1);
});

// Verifies reset remains successful without a valid cookie and creates no sessions.
test('resets absent or invalid sessions without allocating new ones', async (t) => {
  const store = {
    createSession: mock.fn(),
    getSession: mock.fn(),
    deleteSession: mock.fn()
  };
  const handler = mock.fn();
  const url = await startTestServer(t, handler, {
    store,
    secureCookies: true
  });

  for (const cookie of [
    undefined,
    `${chatSessionConfig.cookieName}=invalid`
  ]) {
    const headers = cookie ? { Cookie: cookie } : {};
    const response = await fetch(url, {
      method: 'DELETE',
      headers
    });

    assert.equal(response.status, 204);
    assert.equal(await response.text(), '');
    assert.match(response.headers.get('set-cookie'), /HttpOnly/);
    assert.match(response.headers.get('set-cookie'), /SameSite=Strict/);
    assert.match(response.headers.get('set-cookie'), /Secure/);
    assert.match(response.headers.get('set-cookie'), /Path=\/api\/chat/);
  }

  assert.equal(store.createSession.mock.callCount(), 0);
  assert.equal(store.getSession.mock.callCount(), 0);
  assert.equal(store.deleteSession.mock.callCount(), 0);
  assert.equal(handler.mock.callCount(), 0);
});

// Verifies HTTP message limits run after validation and leave reset available.
test('limits HTTP chat messages without blocking conversation reset', async (t) => {
  let currentTime = 0;
  const limits = createChatConsumptionLimits({
    messagesPerMinute: 1,
    requestsPerHour: 60,
    now: () => currentTime
  });
  const handler = mock.fn((request, response) => {
    response.json({ reply: 'Hello' });
  });
  const url = await startTestServer(t, handler, { limits });

  const invalid = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}'
  });

  assert.equal(invalid.status, 400);
  await invalid.json();

  for (const expectedStatus of [200, 429]) {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"message":"Hello"}'
    });

    assert.equal(response.status, expectedStatus);

    if (expectedStatus === 429) {
      assert.equal(response.headers.get('retry-after'), '60');
      assert.equal(response.headers.get('set-cookie'), null);
      assert.deepEqual(await response.json(), {
        error: 'Request limit reached. Try again later.'
      });
    } else {
      await response.json();
    }
  }

  assert.equal(handler.mock.callCount(), 1);

  const reset = await fetch(url, { method: 'DELETE' });

  assert.equal(reset.status, 204);

  currentTime = 60000;

  const retried = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{"message":"Hello again"}'
  });

  assert.equal(retried.status, 200);
  await retried.json();
  assert.equal(handler.mock.callCount(), 2);
});

// Verifies global exhaustion stops a tool cycle before another provider request.
test('stops HTTP tool cycles when global model quota is exhausted', async (t) => {
  let currentTime = 0;
  const limits = createChatConsumptionLimits({
    messagesPerMinute: 5,
    requestsPerHour: 1,
    now: () => currentTime
  });
  const responses = [
    {
      status: 'completed',
      output: [{
        type: 'function_call',
        call_id: 'call-limited-bookings',
        name: 'get_upcoming_bookings_by_name',
        arguments: '{"name":"James Parker"}'
      }]
    },
    createMockAssistantResponse('Welcome back.', 'msg-after-limit')
  ];
  const create = mock.fn(async () => {
    const response = responses.shift();
    assert.ok(response);
    return response;
  });
  const store = createChatSessionStore(() => 1000);
  const handler = createChatHandler({
    client: limits.wrapClient({ responses: { create } }),
    model: 'test-model',
    store,
    demo: await createDemoData('2026-12-04T12:00:00Z'),
    getInstant: () => '2026-12-04T12:00:00Z'
  });
  const url = await startTestServer(t, handler, { store, limits });

  const exhausted = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{"message":"What bookings does James Parker have?"}'
  });

  assert.equal(exhausted.status, 429);
  assert.equal(exhausted.headers.get('retry-after'), '3600');
  assert.deepEqual(await exhausted.json(), {
    error: 'Request limit reached. Try again later.'
  });
  assert.equal(create.mock.callCount(), 1);

  const cookie = exhausted.headers.get('set-cookie').split(';')[0];
  const sessionId = cookie.slice(cookie.indexOf('=') + 1);

  assert.deepEqual(store.getSession(sessionId).history, []);

  currentTime = 3600000;

  const recovered = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: cookie
    },
    body: '{"message":"Hello again"}'
  });

  assert.equal(recovered.status, 200);
  assert.deepEqual(await recovered.json(), { reply: 'Welcome back.', tools: [] });
  assert.equal(create.mock.callCount(), 2);
  assert.deepEqual(create.mock.calls[1].arguments[0].input, [
    { role: 'user', content: 'Hello again' }
  ]);
});

// Verifies HTTP diagnostics correlate requests and exclude private conversation data.
test('logs safe HTTP diagnostics for success, provider failure, and validation', async (t) => {
  const records = [];
  const responses = [
    {
      status: 'completed',
      output: [{
        type: 'function_call',
        call_id: 'call-diagnostics',
        name: 'get_upcoming_bookings_by_name',
        arguments: '{"name":"James Parker"}'
      }],
      usage: {
        input_tokens: 100,
        output_tokens: 10,
        total_tokens: 110,
        input_tokens_details: { cached_tokens: 0 }
      }
    },
    {
      ...createMockAssistantResponse('Private reply', 'msg-diagnostics'),
      usage: {
        input_tokens: 50,
        output_tokens: 5,
        total_tokens: 55,
        input_tokens_details: { cached_tokens: 20 }
      }
    },
    new Error('fake-secret Private provider failure')
  ];
  const create = mock.fn(async () => {
    const response = responses.shift();

    if (response instanceof Error) {
      throw response;
    }

    assert.ok(response);
    return response;
  });
  const store = createChatSessionStore(() => 1000);
  const handler = createChatHandler({
    client: { responses: { create } },
    model: 'test-model',
    store,
    demo: await createDemoData('2026-12-04T12:00:00Z'),
    getInstant: () => '2026-12-04T12:00:00Z'
  });
  const url = await startTestServer(t, handler, {
    store,
    log: (record) => records.push(JSON.parse(record))
  });

  for (const [body, expectedStatus] of [
    ['{"message":"Request-private"}', 200],
    ['{"message":"Another-private-message"}', 500],
    ['{}', 400]
  ]) {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body
    });

    assert.equal(response.status, expectedStatus);
    await response.json();

    const record = records.at(-1);

    assert.equal(record.requestId, response.headers.get('x-request-id'));
    assert.equal(record.statusCode, expectedStatus);
    assert.ok(Number.isInteger(record.durationMs));
    assert.ok(record.durationMs >= 0);
    assert.deepEqual(Object.keys(record).sort(), [
      'durationMs',
      'modelRequests',
      'requestId',
      'statusCode',
      'toolNames',
      'usage'
    ]);
  }

  assert.equal(records.length, 3);
  assert.equal(new Set(records.map((record) => record.requestId)).size, 3);
  assert.equal(records[0].modelRequests, 2);
  assert.deepEqual(records[0].toolNames, [
    'get_upcoming_bookings_by_name'
  ]);
  assert.deepEqual(records[0].usage, {
    inputTokens: 150,
    outputTokens: 15,
    totalTokens: 165,
    cachedInputTokens: 20
  });
  assert.equal(records[1].modelRequests, 1);
  assert.equal(records[1].usage.totalTokens, null);
  assert.equal(records[2].modelRequests, 0);
  assert.equal(records[2].usage.totalTokens, 0);

  const serialized = JSON.stringify(records);

  for (const privateValue of [
    'Request-private',
    'Another-private-message',
    'Private reply',
    'fake-secret',
    'James Parker'
  ]) {
    assert.equal(serialized.includes(privateValue), false);
  }
});

// Verifies HTTP tool calls use MCP and fail without silently switching to direct queries.
test('routes HTTP event searches through MCP without a direct fallback', {
  timeout: 30000
}, async (t) => {
  const instant = '2026-12-07T12:00:00Z';
  const demo = await createDemoData(instant);
  const adapter = await createMcpEventSearch(instant, demo.timeZone);

  t.after(adapter.close);

  const input = {
    name: null,
    date: '2026-12-08',
    availableOnly: true
  };
  const call = {
    type: 'function_call',
    call_id: 'call-http-mcp',
    name: 'search_events',
    arguments: JSON.stringify(input)
  };
  const responses = [
    { status: 'completed', output: [call] },
    createMockAssistantResponse('Strength Training has available spots.', 'msg-mcp'),
    {
      status: 'completed',
      output: [{ ...call, call_id: 'call-mcp-closed' }]
    }
  ];
  const create = mock.fn(async () => {
    const response = responses.shift();
    assert.ok(response);
    return response;
  });
  const store = createChatSessionStore(() => 1000);
  const handler = createChatHandler({
    client: { responses: { create } },
    model: 'test-model',
    store,
    demo,
    searchEvents: adapter.searchEvents,
    getInstant: () => instant
  });
  const url = await startTestServer(t, handler, { store });

  const first = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{"message":"Find available classes tomorrow"}'
  });

  assert.equal(first.status, 200);
  assert.deepEqual(await first.json(), {
    reply: 'Strength Training has available spots.',
    tools: [{
      callId: 'call-http-mcp',
      name: 'search_events',
      arguments: input,
      result: { status: 'success', eventCount: 1 }
    }]
  });

  const output = create.mock.calls[1].arguments[0].input.find(
    (item) => item.type === 'function_call_output'
  );

  assert.deepEqual(
    JSON.parse(output.output),
    queryEventsFromTool(input, demo)
  );

  const cookie = first.headers.get('set-cookie').split(';')[0];
  const sessionId = cookie.slice(cookie.indexOf('=') + 1);
  const savedHistory = store.getSession(sessionId).history;

  await adapter.close();

  const failed = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: cookie
    },
    body: '{"message":"Find more classes"}'
  });

  assert.equal(failed.status, 500);
  assert.deepEqual(await failed.json(), {
    error: 'The chat request could not be completed.'
  });
  assert.equal(create.mock.callCount(), 3);
  assert.deepEqual(store.getSession(sessionId).history, savedHistory);
});
