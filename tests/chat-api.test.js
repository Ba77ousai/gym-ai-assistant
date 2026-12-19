import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { sendChatMessage } from '../frontend/src/chat-api.js';

// Verifies a trimmed message is sent with session cookies and public data is returned.
test('sends frontend chat messages with same-origin credentials', async () => {
  const payload = { reply: 'Hello', tools: [] };
  const fetchImpl = mock.fn(async () =>
    new Response(JSON.stringify(payload), { status: 200 })
  );

  assert.deepEqual(
    await sendChatMessage('  Hello  ', fetchImpl),
    payload
  );
  assert.equal(fetchImpl.mock.callCount(), 1);
  assert.deepEqual(fetchImpl.mock.calls[0].arguments, [
    '/api/chat',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: '{"message":"Hello"}'
    }
  ]);
});

// Verifies invalid messages are rejected without making HTTP requests.
test('rejects invalid frontend messages before fetching', async () => {
  const fetchImpl = mock.fn();

  for (const message of [null, 42, '', ' ', 'a'.repeat(1001)]) {
    await assert.rejects(
      () => sendChatMessage(message, fetchImpl),
      { message: 'invalid_message' }
    );
  }

  assert.equal(fetchImpl.mock.callCount(), 0);
});

// Verifies HTTP errors expose safe messages and retain the request identifier.
test('handles frontend HTTP errors without exposing server details', async () => {
  for (const [status, code] of [
    [400, 'invalid_message'],
    [409, 'conversation_conflict'],
    [413, 'message_too_large'],
    [422, 'processing_limit'],
    [429, 'rate_limit'],
    [500, 'request_failed'],
    [502, 'request_failed'],
    [503, 'service_busy']
  ]) {
    const fetchImpl = mock.fn(async () =>
      new Response('{"error":"Private server details"}', {
        status,
        headers: { 'X-Request-Id': 'request-test' }
      })
    );

    await assert.rejects(
      () => sendChatMessage('Hello', fetchImpl),
      (error) =>
        error.code === code &&
        error.message === code &&
        error.requestId === 'request-test' &&
        !error.message.includes('Private server details')
    );
    assert.equal(fetchImpl.mock.callCount(), 1);
  }
});

// Verifies malformed successful responses are not displayed as assistant replies.
test('rejects malformed frontend chat responses', async () => {
  for (const body of [
    'invalid-json',
    '{}',
    '{"reply":"","tools":[]}',
    '{"reply":"Hello","tools":null}'
  ]) {
    const fetchImpl = mock.fn(async () => new Response(body, {
      status: 200,
      headers: { 'X-Request-Id': 'request-invalid' }
    }));

    await assert.rejects(
      () => sendChatMessage('Hello', fetchImpl),
      (error) =>
        error.message === 'invalid_response' &&
        error.requestId === 'request-invalid'
    );
  }
});

// Verifies network failures produce a safe error without automatic retries.
test('reports frontend connection failures without retrying', async () => {
  const fetchImpl = mock.fn(async () => {
    throw new Error('Private network details');
  });

  await assert.rejects(
    () => sendChatMessage('Hello', fetchImpl),
    {
      message: 'chat_connection_failed',
      requestId: null
    }
  );
  assert.equal(fetchImpl.mock.callCount(), 1);
});
