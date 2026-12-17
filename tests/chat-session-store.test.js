import test from 'node:test';
import assert from 'node:assert/strict';
import { createChatSessionStore } from '../services/chat-session-store.js';
import { chatSessionConfig } from '../config/chat-session-config.js';

// Verifies sessions have distinct IDs, isolated stores, and independent snapshots.
test('creates isolated sessions and returns independent copies', () => {
  const store = createChatSessionStore(() => 1000);
  const otherStore = createChatSessionStore(() => 1000);
  const first = store.createSession();
  const second = store.createSession();

  assert.equal(typeof first.id, 'string');
  assert.ok(first.id.length > 0);
  assert.notEqual(first.id, second.id);
  assert.deepEqual(first.history, []);
  assert.equal(first.lastAccessAt, 1000);

  first.history.push({ role: 'user', content: 'Hello' });
  assert.deepEqual(store.getSession(first.id).history, []);

  const retrieved = store.getSession(first.id);
  retrieved.history.push({ role: 'user', content: 'Changed' });
  assert.deepEqual(store.getSession(first.id).history, []);

  assert.equal(otherStore.getSession(first.id), null);
  assert.equal(store.getSession('unknown-session'), null);
});

// Verifies a session expires exactly at the inactivity boundary.
test('expires sessions at the configured inactivity limit', () => {
  let currentTime = 1000;
  const store = createChatSessionStore(() => currentTime);
  const session = store.createSession();

  currentTime += chatSessionConfig.idleTimeoutMs;

  assert.equal(store.getSession(session.id), null);
});

// Verifies successful retrieval renews the inactivity period.
test('renews the inactivity period when a session is retrieved', () => {
  let currentTime = 1000;
  const store = createChatSessionStore(() => currentTime);
  const session = store.createSession();
  const timeout = chatSessionConfig.idleTimeoutMs;

  currentTime += timeout - 1;
  const retrieved = store.getSession(session.id);

  assert.ok(retrieved);
  assert.equal(retrieved.lastAccessAt, currentTime);

  currentTime += 1;
  assert.ok(store.getSession(session.id));

  currentTime += timeout;
  assert.equal(store.getSession(session.id), null);
});

// Verifies capacity is enforced and expired sessions release their slots.
test('enforces capacity and reclaims expired session slots', () => {
  let currentTime = 1000;
  const store = createChatSessionStore(() => currentTime);
  const sessions = [];

  for (let index = 0; index < chatSessionConfig.maxSessions; index++) {
    const session = store.createSession();
    assert.ok(session);
    sessions.push(session);
  }

  assert.equal(store.createSession(), null);
  assert.ok(store.getSession(sessions[0].id));

  currentTime += chatSessionConfig.idleTimeoutMs;

  assert.ok(store.createSession());
  assert.equal(store.getSession(sessions[0].id), null);
});

// Verifies saving copies the history and refreshes the last access time.
test('saves an independent history copy and refreshes session access', () => {
  let currentTime = 1000;
  const store = createChatSessionStore(() => currentTime);
  const session = store.createSession();
  const history = [{ role: 'user', content: 'Hello' }];

  currentTime = 2000;

  assert.deepEqual(store.saveSessionHistory(session.id, history), {
    status: 'success'
  });

  history[0].content = 'Changed';

  const saved = store.getSession(session.id);

  assert.deepEqual(saved.history, [{ role: 'user', content: 'Hello' }]);
  assert.equal(saved.lastAccessAt, 2000);
});

// Verifies missing and expired sessions cannot be recreated by saving history.
test('rejects history updates for missing or expired sessions', () => {
  let currentTime = 1000;
  const store = createChatSessionStore(() => currentTime);
  const session = store.createSession();

  assert.deepEqual(store.saveSessionHistory('unknown-session', []), {
    status: 'not_found'
  });

  currentTime += chatSessionConfig.idleTimeoutMs;

  assert.deepEqual(store.saveSessionHistory(session.id, []), {
    status: 'not_found'
  });
  assert.equal(store.getSession(session.id), null);
});

// Verifies non-array histories are rejected without changing stored data.
test('rejects non-array session histories', () => {
  const store = createChatSessionStore(() => 1000);
  const session = store.createSession();

  for (const history of [undefined, null, {}, 'Hello', 42]) {
    assert.throws(
      () => store.saveSessionHistory(session.id, history),
      {
        name: 'TypeError',
        message: 'Session history must be an array.'
      }
    );
  }

  assert.deepEqual(store.getSession(session.id).history, []);
});

// Verifies the item limit is inclusive and rejected updates preserve history.
test('enforces the stored history item limit', () => {
  const store = createChatSessionStore(() => 1000);
  const session = store.createSession();
  const history = Array.from(
    { length: 40 },
    () => ({ role: 'user', content: 'Hello' })
  );

  assert.deepEqual(store.saveSessionHistory(session.id, history), {
    status: 'success'
  });

  assert.deepEqual(
    store.saveSessionHistory(session.id, [
      ...history,
      { role: 'user', content: 'Extra' }
    ]),
    { status: 'limit_exceeded', reason: 'context_items' }
  );

  assert.deepEqual(store.getSession(session.id).history, history);
});

// Verifies the character limit is inclusive and rejected updates preserve history.
test('enforces the stored history character limit', () => {
  const store = createChatSessionStore(() => 1000);
  const session = store.createSession();
  const overhead = JSON.stringify([{ role: 'user', content: '' }]).length;
  const history = [{
    role: 'user',
    content: 'a'.repeat(30000 - overhead)
  }];

  assert.equal(JSON.stringify(history).length, 30000);
  assert.deepEqual(store.saveSessionHistory(session.id, history), {
    status: 'success'
  });

  const excessive = [{
    role: 'user',
    content: history[0].content + 'a'
  }];

  assert.deepEqual(
    store.saveSessionHistory(session.id, excessive),
    { status: 'limit_exceeded', reason: 'context_characters' }
  );
  assert.deepEqual(store.getSession(session.id).history, history);
});
