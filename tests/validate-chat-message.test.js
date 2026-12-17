import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { validateChatMessage } from '../middleware/validate-chat-message.js';

// Verifies valid messages are normalized and passed to the next handler.
test('passes a valid chat message to the next handler', () => {
  const request = {
    body: { message: '  Hello  ' }
  };
  const response = {
    locals: {},
    status: mock.fn(),
    json: mock.fn()
  };
  const next = mock.fn();

  validateChatMessage(request, response, next);

  assert.equal(response.locals.chatMessage, 'Hello');
  assert.equal(next.mock.callCount(), 1);
  assert.equal(next.mock.calls[0].arguments.length, 0);
  assert.equal(response.status.mock.callCount(), 0);
  assert.equal(response.json.mock.callCount(), 0);
  assert.deepEqual(request.body, { message: '  Hello  ' });
});

// Verifies invalid requests receive HTTP 400 without continuing processing.
test('rejects invalid chat messages without calling the next handler', () => {
  const invalidBodies = [
    undefined,
    null,
    {},
    { message: ' ' },
    { message: 42 },
    { message: 'a'.repeat(1001) },
    { message: 'Hello', history: [] }
  ];

  for (const body of invalidBodies) {
    const response = {
      locals: {},
      json: mock.fn()
    };
    response.status = mock.fn(() => response);
    const next = mock.fn();

    validateChatMessage({ body }, response, next);

    assert.equal(response.status.mock.callCount(), 1);
    assert.deepEqual(
      response.status.mock.calls[0].arguments,
      [400]
    );
    assert.equal(response.json.mock.callCount(), 1);

    const payload = response.json.mock.calls[0].arguments[0];

    assert.equal(payload.error, 'Invalid chat message.');
    assert.ok(payload.issues.length > 0);
    assert.deepEqual(
      Object.keys(payload.issues[0]).sort(),
      ['message', 'path']
    );
    assert.equal(next.mock.callCount(), 0);
    assert.equal(
      Object.hasOwn(response.locals, 'chatMessage'),
      false
    );
  }
});
