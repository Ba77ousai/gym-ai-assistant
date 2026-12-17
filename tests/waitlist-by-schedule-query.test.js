import test from 'node:test';
import assert from 'node:assert/strict';
import { queryWaitlistBySchedule } from '../queries/waitlist-by-schedule-query.js';

// Verifies a valid query uses the backend time zone and returns ordered entries.
test('executes a validated waitlist schedule query', async () => {
  const event = {
    id: 'event-002',
    start: '2026-11-18T21:00:00Z'
  };
  const demo = { events: [event], timeZone: 'UTC' };
  const originalDemo = structuredClone(demo);
  const input = { date: '2026-11-18', time: '21:00' };

  assert.deepEqual(await queryWaitlistBySchedule(input, demo), {
    status: 'found',
    event,
    count: 2,
    entries: [
      { id: 'waitlist-001', customerId: 'customer-001', position: 1 },
      { id: 'waitlist-002', customerId: 'customer-002', position: 2 }
    ]
  });
  assert.deepEqual(demo, originalDemo);
  assert.deepEqual(input, { date: '2026-11-18', time: '21:00' });
});

// Verifies shared schedules preserve ambiguity instead of selecting an event.
test('preserves ambiguity in validated waitlist queries', async () => {
  const events = [
    { id: 'event-001', start: '2026-11-18T21:00:00Z' },
    { id: 'event-002', start: '2026-11-18T21:00:00Z' }
  ];

  assert.deepEqual(
    await queryWaitlistBySchedule(
      { date: '2026-11-18', time: '18:00' },
      { events, timeZone: 'America/Asuncion' }
    ),
    { status: 'ambiguous', candidates: events }
  );
});

// Verifies an empty waitlist remains distinct from an unmatched event schedule.
test('distinguishes empty waitlists from missing event schedules', async () => {
  const event = {
    id: 'event-003',
    start: '2026-11-19T12:00:00Z'
  };
  const demo = {
    events: [event],
    timeZone: 'America/Asuncion'
  };

  assert.deepEqual(
    await queryWaitlistBySchedule(
      { date: '2026-11-19', time: '09:00' }, demo
    ),
    { status: 'found', event, count: 0, entries: [] }
  );
  assert.deepEqual(
    await queryWaitlistBySchedule(
      { date: '2026-11-19', time: '10:00' }, demo
    ),
    { status: 'not_found' }
  );
});

// Verifies invalid arguments are rejected before accessing backend context.
test('rejects invalid waitlist arguments before using demo data', async () => {
  for (const input of [
    null,
    {},
    { date: '2026-11-18' },
    { date: '2026-02-30', time: '18:00' },
    { date: '2026-11-18', time: '25:00' },
    { date: '2026-11-18', time: '18:00', timeZone: 'UTC' },
    { date: '2026-11-18', time: '18:00', events: [] }
  ]) {
    const result = await queryWaitlistBySchedule(input, undefined);

    assert.equal(result.status, 'invalid_arguments');
    assert.ok(result.issues.length > 0);
    assert.ok(result.issues.every(
      (issue) => Array.isArray(issue.path) && typeof issue.message === 'string'
    ));
  }
});

// Verifies backend timestamp failures are not mislabeled as argument errors.
test('propagates backend errors in validated waitlist queries', async () => {
  await assert.rejects(
    () => queryWaitlistBySchedule(
      { date: '2026-11-18', time: '18:00' },
      {
        events: [{ start: 'invalid' }],
        timeZone: 'America/Asuncion'
      }
    ),
    RangeError
  );
});
