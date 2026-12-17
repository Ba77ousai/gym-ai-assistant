import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { createChatSessionMiddleware } from '../middleware/chat-session.js';
import { createChatSessionStore } from '../services/chat-session-store.js';
import { chatSessionConfig } from '../config/chat-session-config.js';

// Creates a response double that records cookies and HTTP responses.
function createResponse() {
  const response = {
    locals: {},
    cookie: mock.fn(),
    json: mock.fn()
  };

  response.status = mock.fn(() => response);

  return response;
}

// Verifies missing, invalid, or unknown cookies receive a new session.
test('creates sessions and sends cookies when no active session exists', () => {
  const unknownId = '550e8400-e29b-41d4-a716-446655440000';
  const headers = [
    undefined,
    `${chatSessionConfig.cookieName}=invalid`,
    `${chatSessionConfig.cookieName}=${unknownId}`
  ];

  for (const cookie of headers) {
    const store = createChatSessionStore(() => 1000);
    const middleware = createChatSessionMiddleware(store);
    const response = createResponse();
    const next = mock.fn();

    middleware({ headers: { cookie } }, response, next);

    const session = response.locals.chatSession;

    assert.ok(session);
    assert.notEqual(session.id, unknownId);
    assert.deepEqual(session.history, []);
    assert.ok(store.getSession(session.id));
    assert.equal(response.cookie.mock.callCount(), 1);
    assert.deepEqual(response.cookie.mock.calls[0].arguments, [
      chatSessionConfig.cookieName,
      session.id,
      {
        httpOnly: true,
        sameSite: 'strict',
        secure: false,
        path: '/api/chat',
        maxAge: chatSessionConfig.idleTimeoutMs
      }
    ]);
    assert.equal(next.mock.callCount(), 1);
    assert.equal(response.status.mock.callCount(), 0);
    assert.equal(response.json.mock.callCount(), 0);
  }
});

// Verifies an active session retains its history and supports secure cookies.
test('reuses an existing session and supports secure cookies', () => {
  const store = createChatSessionStore(() => 1000);
  const session = store.createSession();
  const history = [{ role: 'user', content: 'Hello' }];
  store.saveSessionHistory(session.id, history);

  const middleware = createChatSessionMiddleware(store, {
    secureCookies: true
  });
  const response = createResponse();
  const next = mock.fn();

  middleware({
    headers: {
      cookie: `${chatSessionConfig.cookieName}=${session.id}`
    }
  }, response, next);

  assert.equal(response.locals.chatSession.id, session.id);
  assert.deepEqual(response.locals.chatSession.history, history);
  assert.equal(response.cookie.mock.callCount(), 1);
  assert.equal(response.cookie.mock.calls[0].arguments[1], session.id);
  assert.equal(response.cookie.mock.calls[0].arguments[2].secure, true);
  assert.equal(next.mock.callCount(), 1);
  assert.equal(response.status.mock.callCount(), 0);
});

// Verifies exhausted capacity returns HTTP 503 without cookies or continuation.
test('stops processing when session capacity is exhausted', () => {
  const store = {
    getSession: mock.fn(),
    createSession: mock.fn(() => null)
  };
  const middleware = createChatSessionMiddleware(store);
  const response = createResponse();
  const next = mock.fn();

  middleware({ headers: {} }, response, next);

  assert.equal(store.getSession.mock.callCount(), 0);
  assert.equal(store.createSession.mock.callCount(), 1);
  assert.deepEqual(response.status.mock.calls[0].arguments, [503]);
  assert.deepEqual(response.json.mock.calls[0].arguments, [{
    error: 'Chat session capacity reached. Try again later.'
  }]);
  assert.equal(response.cookie.mock.callCount(), 0);
  assert.equal(next.mock.callCount(), 0);
  assert.deepEqual(response.locals, {});
});
