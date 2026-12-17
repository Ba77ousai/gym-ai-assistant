import assert from 'node:assert/strict';
import test from 'node:test';
import { resetChatSession } from '../frontend/src/chat-api.js';

// Verifies a successful reset sends one DELETE request with session cookies.
test('resets the chat session using DELETE', async () => {
  const calls = [];

  const result = await resetChatSession(async (...args) => {
    calls.push(args);
    return new Response(null, { status: 204 });
  });

  assert.equal(result, undefined);
  assert.deepEqual(calls, [
    ['/api/chat', {
      method: 'DELETE',
      credentials: 'same-origin'
    }]
  ]);
});

// Verifies unexpected responses produce safe errors with request references.
test('rejects unexpected reset responses without exposing their bodies', async () => {
  for (const status of [200, 400, 409, 429, 500, 503]) {
    let calls = 0;

    await assert.rejects(
      resetChatSession(async () => {
        calls += 1;
        return new Response('Private details', {
          status,
          headers: { 'X-Request-Id': 'reset-test' }
        });
      }),
      {
        message: 'No se pudo reiniciar la conversación. Intentá nuevamente.',
        requestId: 'reset-test'
      }
    );

    assert.equal(calls, 1);
  }
});

// Verifies connection failures produce a safe error without automatic retries.
test('handles reset connection failures without retrying', async () => {
  let calls = 0;

  await assert.rejects(
    resetChatSession(async () => {
      calls += 1;
      throw new Error('Private network details');
    }),
    {
      message: 'No se pudo conectar con el servidor para reiniciar la conversación.',
      requestId: null
    }
  );

  assert.equal(calls, 1);
});
