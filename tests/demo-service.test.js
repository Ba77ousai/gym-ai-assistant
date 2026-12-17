import test from 'node:test';
import assert from 'node:assert/strict';
import { createDemoData } from '../services/demo-service.js';

// Verifies all events use the reference date in Asuncion and retain availability.
test('creates demo data from a fixed reference instant', async () => {
  const demo = await createDemoData('2026-11-18T01:00:00Z');

  assert.equal(demo.baseDate, '2026-11-17');
  assert.equal(demo.timeZone, 'America/Asuncion');
  assert.deepEqual(
    demo.events.map(({ id, start, availableSpots }) => ({
      id,
      start,
      availableSpots
    })),
    [
      {
        id: 'event-001',
        start: '2026-11-18T21:00:00Z',
        availableSpots: 2
      },
      {
        id: 'event-002',
        start: '2026-11-18T21:00:00Z',
        availableSpots: 0
      },
      {
        id: 'event-003',
        start: '2026-11-19T12:00:00Z',
        availableSpots: 5
      }
    ]
  );
});

// Verifies a new invocation after local midnight generates events from the new day.
test('uses the new base date after local midnight', async () => {
  const demo = await createDemoData('2026-11-18T03:00:00Z');

  assert.equal(demo.baseDate, '2026-11-18');
  assert.equal(demo.events.length, 3);
  assert.equal(demo.events[0].start, '2026-11-19T21:00:00Z');
});

// Verifies invalid reference instants prevent demo generation.
test('rejects an invalid instant when creating demo data', async () => {
  await assert.rejects(() => createDemoData('invalid'), RangeError);
});
