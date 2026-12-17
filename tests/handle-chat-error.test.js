import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { handleChatError } from '../middleware/handle-chat-error.js';

// Verifies unexpected errors produce only a generic HTTP 500 response.
test('returns a generic chat error without exposing internal details', () => {
  const error = Object.assign(new Error('Private provider details'), {
    apiKey: 'fake-secret',
    history: [{ role: 'user', content: 'Private message' }]
  });
  const response = {
    headersSent: false,
    json: mock.fn()
  };
  response.status = mock.fn(() => response);
  const next = mock.fn();

  handleChatError(error, {}, response, next);

  assert.equal(response.status.mock.callCount(), 1);
  assert.deepEqual(response.status.mock.calls[0].arguments, [500]);
  assert.equal(response.json.mock.callCount(), 1);
  assert.deepEqual(response.json.mock.calls[0].arguments, [{
    error: 'The chat request could not be completed.'
  }]);
  assert.equal(next.mock.callCount(), 0);
});

// Verifies errors are delegated when the response has already started.
test('forwards chat errors after response headers have been sent', () => {
  const error = new Error('Unexpected failure');
  const response = {
    headersSent: true,
    status: mock.fn(),
    json: mock.fn()
  };
  const next = mock.fn();

  handleChatError(error, {}, response, next);

  assert.equal(next.mock.callCount(), 1);
  assert.equal(next.mock.calls[0].arguments.length, 1);
  assert.equal(next.mock.calls[0].arguments[0], error);
  assert.equal(response.status.mock.callCount(), 0);
  assert.equal(response.json.mock.callCount(), 0);
});
