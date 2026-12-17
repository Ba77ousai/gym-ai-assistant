import test from 'node:test';
import assert from 'node:assert/strict';
import { queryWaitlistByEventId } from '../queries/waitlist-by-event-id-query.js';
import { queryWaitlistBySchedule } from '../queries/waitlist-by-schedule-query.js';

// Verifies normalized IDs select an event and preserve input data.
test('queries an event waitlist by its exact ID', async () => {
  const event = {
    id: 'event-002',
    start: '2026-11-18T21:00:00Z'
  };
  const demo = { events: [event], timeZone: 'America/Asuncion' };
  const originalDemo = structuredClone(demo);
  const input = { eventId: ' event-002 ' };

  assert.deepEqual(await queryWaitlistByEventId(input, demo), {
    status: 'found',
    event,
    count: 2,
    entries: [
      { id: 'waitlist-001', customerId: 'customer-001', position: 1 },
      { id: 'waitlist-002', customerId: 'customer-002', position: 2 }
    ]
  });
  assert.deepEqual(input, { eventId: ' event-002 ' });
  assert.deepEqual(demo, originalDemo);
});

// Verifies an empty waitlist remains distinct from an unknown event.
test('distinguishes empty waitlists from unknown event IDs', async () => {
  const event = { id: 'event-003', start: '2026-11-19T12:00:00Z' };
  const demo = { events: [event] };

  assert.deepEqual(
    await queryWaitlistByEventId({ eventId: 'event-003' }, demo),
    { status: 'found', event, count: 0, entries: [] }
  );
  assert.deepEqual(
    await queryWaitlistByEventId({ eventId: ' event-missing ' }, demo),
    { status: 'not_found', eventId: 'event-missing' }
  );
});

// Verifies invalid arguments are rejected before accessing backend context.
test('rejects invalid waitlist IDs before using demo data', async () => {
  for (const input of [
    null,
    {},
    { eventId: '   ' },
    { eventId: 42 },
    { eventId: 'a'.repeat(101) },
    { eventId: 'event-002', events: [] }
  ]) {
    const result = await queryWaitlistByEventId(input, undefined);

    assert.equal(result.status, 'invalid_arguments');
    assert.ok(result.issues.length > 0);
    assert.ok(result.issues.every(
      (issue) => Array.isArray(issue.path) && typeof issue.message === 'string'
    ));
  }
});

// Verifies a schedule ambiguity can be resolved by selecting a candidate ID.
test('resolves an ambiguous waitlist schedule through an event ID', async () => {
  const events = [
    { id: 'event-001', start: '2026-11-18T21:00:00Z' },
    { id: 'event-002', start: '2026-11-18T21:00:00Z' }
  ];
  const demo = { events, timeZone: 'America/Asuncion' };
  const ambiguous = await queryWaitlistBySchedule(
    { date: '2026-11-18', time: '18:00' },
    demo
  );

  assert.equal(ambiguous.status, 'ambiguous');
  assert.deepEqual(
    ambiguous.candidates.map((event) => event.id),
    ['event-001', 'event-002']
  );

  assert.deepEqual(
    await queryWaitlistByEventId(
      { eventId: ambiguous.candidates[1].id },
      demo
    ),
    {
      status: 'found',
      event: events[1],
      count: 2,
      entries: [
        { id: 'waitlist-001', customerId: 'customer-001', position: 1 },
        { id: 'waitlist-002', customerId: 'customer-002', position: 2 }
      ]
    }
  );
});
