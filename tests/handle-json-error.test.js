import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { handleJsonError } from '../middleware/handle-json-error.js';

// Verifies JSON parser failures produce safe responses without continuing.
test('returns safe responses for known JSON parser errors', () => {
  const cases = [
    {
      type: 'entity.parse.failed',
      status: 400,
      message: 'Request body must contain valid JSON.'
    },
    {
      type: 'entity.too.large',
      status: 413,
      message: 'Request body exceeds the allowed size.'
    }
  ];

  for (const { type, status, message } of cases) {
    const error = Object.assign(new Error('Internal details'), {
      type,
      body: 'Private request content'
    });
    const response = {
      json: mock.fn()
    };
    response.status = mock.fn(() => response);
    const next = mock.fn();

    handleJsonError(error, {}, response, next);

    assert.equal(response.status.mock.callCount(), 1);
    assert.deepEqual(
      response.status.mock.calls[0].arguments,
      [status]
    );
    assert.equal(response.json.mock.callCount(), 1);
    assert.deepEqual(
      response.json.mock.calls[0].arguments,
      [{ error: message }]
    );
    assert.equal(next.mock.callCount(), 0);
  }
});

// Verifies unrelated errors reach the next handler without sending a response.
test('forwards unrelated errors unchanged', () => {
  const error = new Error('Unexpected failure');
  const response = {
    status: mock.fn(),
    json: mock.fn()
  };
  const next = mock.fn();

  handleJsonError(error, {}, response, next);

  assert.equal(next.mock.callCount(), 1);
  assert.equal(next.mock.calls[0].arguments.length, 1);
  assert.equal(next.mock.calls[0].arguments[0], error);
  assert.equal(response.status.mock.callCount(), 0);
  assert.equal(response.json.mock.callCount(), 0);
});
