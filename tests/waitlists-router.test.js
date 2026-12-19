import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import express from 'express';
import { createWaitlistsRouter } from '../routes/waitlists-router.js';
import { createDemoData } from '../services/demo-service.js';

// Starts an isolated waitlist API with fixed demo dates and automatic cleanup.
async function startWaitlistApi(t, overrides = {}) {
  const demo = await createDemoData(
    Temporal.Instant.from('2026-12-18T12:00:00Z')
  );
  const app = express();

  app.use('/api/events', createWaitlistsRouter({
    demo,
    ...overrides
  }));

  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');

  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => {
      if (error) {
        reject(error);
      } else {
        resolve();
      }
    });
  }));

  return `http://127.0.0.1:${server.address().port}`;
}

// Verifies populated and empty waitlists preserve calculated positions.
test('serves ordered event waitlists and valid empty results', async (t) => {
  const origin = await startWaitlistApi(t);

  const response = await fetch(
    `${origin}/api/events/event-002/waitlist`
  );
  assert.equal(response.status, 200);

  const result = await response.json();
  assert.equal(result.status, 'found');
  assert.equal(result.event.id, 'event-002');
  assert.equal(result.count, 2);
  assert.deepEqual(
    result.entries.map(({ customerId, position }) => ({
      customerId,
      position
    })),
    [
      { customerId: 'customer-001', position: 1 },
      { customerId: 'customer-002', position: 2 }
    ]
  );

  const emptyResponse = await fetch(
    `${origin}/api/events/event-001/waitlist`
  );
  assert.equal(emptyResponse.status, 200);

  const empty = await emptyResponse.json();
  assert.equal(empty.status, 'found');
  assert.equal(empty.count, 0);
  assert.deepEqual(empty.entries, []);
});

// Verifies unknown events and invalid IDs produce distinct HTTP responses.
test('distinguishes unknown events from invalid waitlist identifiers', async (t) => {
  const origin = await startWaitlistApi(t);

  const missingResponse = await fetch(
    `${origin}/api/events/event-999/waitlist`
  );
  assert.equal(missingResponse.status, 404);
  assert.equal((await missingResponse.json()).status, 'not_found');

  for (const id of [' ', 'a'.repeat(101)]) {
    const response = await fetch(
      `${origin}/api/events/${encodeURIComponent(id)}/waitlist`
    );

    assert.equal(response.status, 400);
    assert.equal((await response.json()).status, 'invalid_arguments');
  }
});

// Verifies waitlist failures do not expose internal exception details.
test('returns safe waitlist API failures', async (t) => {
  const origin = await startWaitlistApi(t, {
    queryWaitlist: async () => {
      throw new Error('Private waitlist details');
    }
  });

  const response = await fetch(
    `${origin}/api/events/event-002/waitlist`
  );

  assert.equal(response.status, 500);
  assert.deepEqual(await response.json(), {
    error: 'Unable to load waitlist data.'
  });
});
