import assert from 'node:assert/strict';
import test from 'node:test';
import { getEvents } from '../frontend/src/events-api.js';

// Represents a generated event response used by frontend communication tests.
const payload = {
  baseDate: '2026-12-18',
  timeZone: 'America/Asuncion',
  events: [{
    id: 'event-001',
    title: 'Strength Training',
    localStart: '2026-12-19T18:00',
    localEnd: '2026-12-19T19:00',
    timeZone: 'America/Asuncion',
    capacity: 3,
    availableSpots: 2
  }]
};

// Verifies event loading preserves backend availability and supports empty results.
test('loads event data without caching or changing availability', async () => {
  const controller = new AbortController();
  const calls = [];

  const result = await getEvents(
    { signal: controller.signal },
    async (...args) => {
      calls.push(args);
      return Response.json(payload);
    }
  );

  assert.deepEqual(result, payload);
  assert.deepEqual(calls, [
    ['/api/events', {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal
    }]
  ]);

  assert.deepEqual(
    await getEvents({}, async () =>
      Response.json({ ...payload, events: [] })
    ),
    { ...payload, events: [] }
  );
});

// Verifies network and HTTP failures do not expose server details.
test('reports event loading failures safely', async () => {
  await assert.rejects(
    getEvents({}, async () => {
      throw new Error('Private network details');
    }),
    { code: 'events_load_failed' }
  );

  await assert.rejects(
    getEvents({}, async () =>
      new Response('Private server details', { status: 500 })
    ),
    { code: 'events_load_failed' }
  );
});

// Verifies malformed responses cannot reach the Events table.
test('rejects malformed event data and inconsistent availability', async () => {
  const event = payload.events[0];

  const invalidPayloads = [
    {},
    { ...payload, baseDate: 'invalid' },
    { ...payload, timeZone: '' },
    { ...payload, events: null },
    ...[
      { id: '' },
      { title: '' },
      { localStart: 'invalid' },
      { localEnd: 'invalid' },
      { timeZone: '' },
      { capacity: -1 },
      { capacity: 1.5 },
      { availableSpots: -1 },
      { availableSpots: 4 },
      { availableSpots: '2' }
    ].map((change) => ({
      ...payload,
      events: [{ ...event, ...change }]
    }))
  ];

  for (const value of invalidPayloads) {
    await assert.rejects(
      getEvents({}, async () => Response.json(value)),
      { code: 'invalid_events' }
    );
  }

  await assert.rejects(
    getEvents({}, async () => new Response('invalid-json')),
    { code: 'invalid_events' }
  );
});

// Verifies component cleanup can cancel event loading.
test('preserves event request cancellation', async () => {
  const cancellation = new DOMException('Aborted', 'AbortError');

  await assert.rejects(
    getEvents({}, async () => {
      throw cancellation;
    }),
    (error) => error === cancellation
  );
});
