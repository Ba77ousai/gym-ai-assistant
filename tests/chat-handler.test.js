import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { createChatHandler } from '../routes/chat-handler.js';

// Creates a response double with a validated message and session.
function createResponse() {
  const response = {
    locals: {
      chatMessage: 'Hello',
      chatSession: {
        id: 'session-test',
        history: [{ role: 'user', content: 'Earlier' }]
      }
    },
    json: mock.fn()
  };

  response.status = mock.fn(() => response);

  return response;
}

// Verifies the handler passes context, saves history, and exposes only the reply.
test('runs a chat turn and saves history before replying', async () => {
  const client = {};
  const demo = { events: [] };
  const instant = '2026-12-03T12:00:00Z';
  const history = [
    { role: 'user', content: 'Earlier' },
    { role: 'user', content: 'Hello' },
    { role: 'assistant', content: 'Welcome' }
  ];
  const runTurn = mock.fn(async () => ({
    status: 'success',
    text: 'Welcome',
    history
  }));
  const store = {
    saveSessionHistory: mock.fn(() => ({ status: 'success' }))
  };
  const handler = createChatHandler({
    client,
    model: 'test-model',
    store,
    demo,
    runTurn,
    getInstant: () => instant
  });
  const response = createResponse();

  await handler({}, response);

  assert.equal(runTurn.mock.callCount(), 1);
  assert.deepEqual(runTurn.mock.calls[0].arguments, [
    client,
    'test-model',
    history.slice(0, 2),
    { demo, instant }
  ]);
  assert.equal(store.saveSessionHistory.mock.callCount(), 1);
  assert.deepEqual(
    store.saveSessionHistory.mock.calls[0].arguments,
    ['session-test', history]
  );
  assert.equal(response.status.mock.callCount(), 0);
  assert.equal(response.json.mock.callCount(), 1);
  assert.deepEqual(response.json.mock.calls[0].arguments, [
    { reply: 'Welcome', tools: [] }
  ]);
});

// Verifies unsuccessful turns do not attempt to save conversation history.
test('reports unsuccessful turns without saving history', async () => {
  for (const [status, httpStatus] of [
    ['limit_exceeded', 422],
    ['response_not_completed', 502],
    ['empty_response', 502]
  ]) {
    const store = { saveSessionHistory: mock.fn() };
    const handler = createChatHandler({
      store,
      runTurn: async () => ({ status }),
      getInstant: () => '2026-12-03T12:00:00Z'
    });
    const response = createResponse();

    await handler({}, response);

    assert.equal(store.saveSessionHistory.mock.callCount(), 0);
    assert.deepEqual(
      response.status.mock.calls[0].arguments,
      [httpStatus]
    );
    assert.deepEqual(response.json.mock.calls[0].arguments, [{
      error: 'The assistant could not complete this turn.',
      status
    }]);
  }
});

// Verifies failed history updates do not produce a successful reply.
test('reports missing sessions and history storage limits', async () => {
  for (const [status, httpStatus] of [
    ['not_found', 409],
    ['limit_exceeded', 422]
  ]) {
    const handler = createChatHandler({
      store: {
        saveSessionHistory: mock.fn(() => ({ status }))
      },
      runTurn: async () => ({
        status: 'success',
        text: 'Welcome',
        history: []
      }),
      getInstant: () => '2026-12-03T12:00:00Z'
    });
    const response = createResponse();

    await handler({}, response);

    assert.deepEqual(
      response.status.mock.calls[0].arguments,
      [httpStatus]
    );
    assert.equal(response.json.mock.callCount(), 1);
    assert.deepEqual(response.json.mock.calls[0].arguments, [{
      error: 'The conversation could not be saved.',
      status
    }]);
  }
});

// Verifies unexpected turn errors propagate without saving or sending a reply.
test('propagates turn exceptions without reporting success', async () => {
  const error = new Error('Simulated provider failure');
  const store = { saveSessionHistory: mock.fn() };
  const handler = createChatHandler({
    store,
    runTurn: async () => { throw error; },
    getInstant: () => '2026-12-03T12:00:00Z'
  });
  const response = createResponse();

  await assert.rejects(
    () => handler({}, response),
    (received) => received === error
  );

  assert.equal(store.saveSessionHistory.mock.callCount(), 0);
  assert.equal(response.status.mock.callCount(), 0);
  assert.equal(response.json.mock.callCount(), 0);
});

// Verifies overlapping turns are rejected only for the active session.
test('blocks overlapping session turns and releases completed turns', async () => {
  const result = {
    status: 'success',
    text: 'Welcome',
    history: []
  };
  const pending = Promise.withResolvers();
  let turnCount = 0;
  const runTurn = mock.fn(async () => {
    turnCount++;

    if (turnCount === 1) {
      return pending.promise;
    }

    return result;
  });
  const store = {
    saveSessionHistory: mock.fn(() => ({ status: 'success' }))
  };
  const handler = createChatHandler({
    store,
    runTurn,
    getInstant: () => '2026-12-04T12:00:00Z'
  });

  const firstResponse = createResponse();
  const firstTurn = handler({}, firstResponse);

  try {
    const overlapping = createResponse();
    await handler({}, overlapping);

    assert.deepEqual(overlapping.status.mock.calls[0].arguments, [409]);
    assert.deepEqual(overlapping.json.mock.calls[0].arguments, [{
      error: 'A chat turn is already in progress for this session.'
    }]);
    assert.equal(runTurn.mock.callCount(), 1);
    assert.equal(store.saveSessionHistory.mock.callCount(), 0);

    const otherSession = createResponse();
    otherSession.locals.chatSession.id = 'another-session';

    await handler({}, otherSession);

    assert.equal(otherSession.status.mock.callCount(), 0);
    assert.deepEqual(otherSession.json.mock.calls[0].arguments, [
      { reply: 'Welcome', tools: [] }
    ]);
    assert.equal(runTurn.mock.callCount(), 2);
  } finally {
    pending.resolve(result);
    await firstTurn;
  }

  const nextTurn = createResponse();
  await handler({}, nextTurn);

  assert.equal(nextTurn.status.mock.callCount(), 0);
  assert.deepEqual(nextTurn.json.mock.calls[0].arguments, [
    { reply: 'Welcome', tools: [] }
  ]);
  assert.equal(runTurn.mock.callCount(), 3);
  assert.equal(store.saveSessionHistory.mock.callCount(), 3);
});

// Verifies turn and storage exceptions release the session for later requests.
test('releases session locks after turn or storage exceptions', async () => {
  for (const source of ['turn', 'storage']) {
    const error = new Error('Simulated failure');
    let failed = false;
    const runTurn = mock.fn(async () => {
      if (source === 'turn' && !failed) {
        failed = true;
        throw error;
      }

      return { status: 'success', text: 'Welcome', history: [] };
    });
    const store = {
      saveSessionHistory: mock.fn(() => {
        if (source === 'storage' && !failed) {
          failed = true;
          throw error;
        }

        return { status: 'success' };
      })
    };
    const handler = createChatHandler({
      store,
      runTurn,
      getInstant: () => '2026-12-04T12:00:00Z'
    });

    await assert.rejects(
      () => handler({}, createResponse()),
      (received) => received === error
    );

    const response = createResponse();
    await handler({}, response);

    assert.equal(response.status.mock.callCount(), 0);
    assert.deepEqual(response.json.mock.calls[0].arguments, [
      { reply: 'Welcome', tools: [] }
    ]);
  }
});
