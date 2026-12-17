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
    { message: 'No se pudo cargar la referencia temporal del servidor.' }
  );

  await assert.rejects(
    getDemoContext({}, async () =>
      new Response('Private details', { status: 500 })
    ),
    { message: 'No se pudo cargar la referencia temporal del servidor.' }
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
      { message: 'El servidor devolvió una referencia temporal inválida.' }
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
