import assert from 'node:assert/strict';
import test from 'node:test';
import { getWaitlist } from '../frontend/src/waitlists-api.js';

// Represents a public event waitlist with positions supplied by the backend.
const payload = {
  status: 'found',
  event: {
    id: 'event-002',
    title: 'Yoga',
    localStart: '2026-12-19T18:00',
    localEnd: '2026-12-19T19:00',
    timeZone: 'America/Asuncion'
  },
  count: 2,
  entries: [
    { id: 'waitlist-001', customerId: 'customer-001', position: 1 },
    { id: 'waitlist-002', customerId: 'customer-002', position: 2 }
  ]
};

// Verifies loading preserves backend positions and accepts an empty waitlist.
test('loads ordered waitlists with uncached requests', async () => {
  const controller = new AbortController();
  const calls = [];

  assert.deepEqual(
    await getWaitlist(
      ' event-002 ',
      { signal: controller.signal },
      async (...args) => {
        calls.push(args);
        return Response.json(payload);
      }
    ),
    payload
  );

  assert.deepEqual(calls, [
    ['/api/events/event-002/waitlist', {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal
    }]
  ]);

  const empty = { ...payload, count: 0, entries: [] };

  assert.deepEqual(
    await getWaitlist('event-002', {}, async () => Response.json(empty)),
    empty
  );
});

// Verifies invalid IDs never trigger a request and valid IDs are URL encoded.
test('validates and encodes waitlist event identifiers', async () => {
  let calls = 0;

  for (const id of [null, 42, '', ' ', 'a'.repeat(101)]) {
    await assert.rejects(
      getWaitlist(id, {}, async () => {
        calls += 1;
      }),
      { code: 'invalid_event_id' }
    );
  }

  assert.equal(calls, 0);

  const encoded = {
    ...payload,
    event: { ...payload.event, id: 'event/002' }
  };

  assert.deepEqual(
    await getWaitlist('event/002', {}, async (path) => {
      assert.equal(path, '/api/events/event%2F002/waitlist');
      return Response.json(encoded);
    }),
    encoded
  );
});

// Verifies malformed data, wrong events, and inconsistent positions are rejected.
test('rejects invalid waitlist responses without repairing their data', async () => {
  const invalidPayloads = [
    {},
    { ...payload, status: 'not_found' },
    { ...payload, event: { ...payload.event, id: 'event-001' } },
    { ...payload, event: { ...payload.event, localStart: 'invalid' } },
    { ...payload, event: { ...payload.event, timeZone: '' } },
    { ...payload, count: 1 },
    { ...payload, count: -1 },
    { ...payload, entries: null },
    {
      ...payload,
      entries: [
        { ...payload.entries[0], position: 2 },
        payload.entries[1]
      ]
    },
    {
      ...payload,
      entries: [
        { ...payload.entries[0], customerId: '' },
        payload.entries[1]
      ]
    }
  ];

  for (const value of invalidPayloads) {
    await assert.rejects(
      getWaitlist('event-002', {}, async () => Response.json(value)),
      { code: 'invalid_waitlist' }
    );
  }

  await assert.rejects(
    getWaitlist('event-002', {}, async () => new Response('invalid-json')),
    { code: 'invalid_waitlist' }
  );
});

// Verifies missing events, server failures, and cancellation remain distinct.
test('handles waitlist failures safely and preserves cancellation', async () => {
  await assert.rejects(
    getWaitlist('event-002', {}, async () => {
      throw new Error('Private network details');
    }),
    { code: 'waitlist_load_failed' }
  );

  for (const [status, code] of [
    [404, 'event_not_found'],
    [500, 'waitlist_load_failed']
  ]) {
    await assert.rejects(
      getWaitlist('event-002', {}, async () =>
        new Response('Private server details', {
          status,
          headers: { 'X-Request-Id': 'waitlist-test' }
        })
      ),
      { code, requestId: 'waitlist-test' }
    );
  }

  const cancellation = new DOMException('Aborted', 'AbortError');

  await assert.rejects(
    getWaitlist('event-002', {}, async () => {
      throw cancellation;
    }),
    (error) => error === cancellation
  );
});
