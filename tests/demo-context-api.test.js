import assert from 'node:assert/strict';
import test from 'node:test';
import { getDemoContext } from '../frontend/src/demo-context-api.js';

// Verifies the request options and selection of public temporal fields.
test('loads public demo context without caching', async () => {
  const controller = new AbortController();
  const context = {
    currentDate: '2026-12-11',
    baseDate: '2026-12-10',
    timeZone: 'America/Asuncion'
  };
  const calls = [];

  const result = await getDemoContext(
    { signal: controller.signal },
    async (...args) => {
      calls.push(args);
      return Response.json({ ...context, events: [] });
    }
  );

  assert.deepEqual(result, context);
  assert.deepEqual(calls, [
    ['/api/demo-context', {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal
    }]
  ]);
});

// Verifies network, HTTP, JSON, and missing-field errors remain understandable.
test('rejects failed or invalid demo context responses', async () => {
  await assert.rejects(
    getDemoContext({}, async () => {
      throw new Error('Private network details');
    }),
    { message: 'context_load_failed' }
  );

  await assert.rejects(
    getDemoContext({}, async () =>
      new Response('Private details', { status: 500 })
    ),
    { message: 'context_load_failed' }
  );

  for (const body of [
    'invalid-json',
    '{}',
    '{"currentDate":"invalid","baseDate":"2026-12-10","timeZone":"America/Asuncion"}',
    '{"currentDate":"2026-12-11","baseDate":"invalid","timeZone":"America/Asuncion"}',
    '{"currentDate":"2026-12-11","baseDate":"2026-12-10","timeZone":""}'
  ]) {
    await assert.rejects(
      getDemoContext({}, async () => new Response(body)),
      { message: 'invalid_context' }
    );
  }
});

// Verifies cancellation is preserved for component cleanup.
test('preserves demo context request cancellation', async () => {
  const cancellation = new DOMException('Aborted', 'AbortError');

  await assert.rejects(
    getDemoContext({}, async () => {
      throw cancellation;
    }),
    (error) => error === cancellation
  );
});
