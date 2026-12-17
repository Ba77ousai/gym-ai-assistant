import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getEventWaitlist,
  getEventWaitlistByDateAndTime
} from '../services/waitlist-service.js';

// Verifies filtering, ordering, consecutive positions, and preservation of input data.
test('returns ordered waitlist entries without changing the input', () => {
  const entries = [
    {
      id: 'waitlist-002',
      customerId: 'customer-002',
      eventId: 'event-001',
      order: 30
    },
    {
      id: 'waitlist-other',
      customerId: 'customer-003',
      eventId: 'event-002',
      order: 1
    },
    {
      id: 'waitlist-001',
      customerId: 'customer-001',
      eventId: 'event-001',
      order: 10
    }
  ];
  const originalEntries = structuredClone(entries);

  assert.deepEqual(getEventWaitlist(' event-001 ', entries), {
    count: 2,
    entries: [
      {
        id: 'waitlist-001',
        customerId: 'customer-001',
        position: 1
      },
      {
        id: 'waitlist-002',
        customerId: 'customer-002',
        position: 2
      }
    ]
  });
  assert.deepEqual(entries, originalEntries);
});

// Verifies an event without waitlist entries returns an empty result.
test('returns an empty waitlist when no entries match', () => {
  assert.deepEqual(getEventWaitlist('event-001', []), {
    count: 0,
    entries: []
  });
});

// Verifies empty and non-string event identifiers are rejected.
test('rejects invalid event identifiers', () => {
  for (const eventId of ['', '   ', null, 42]) {
    assert.throws(
      () => getEventWaitlist(eventId, []),
      { message: 'Event ID must be a non-empty string.' }
    );
  }
});

// Verifies shared schedules return candidates without selecting a waitlist.
test('preserves ambiguity when querying waitlists by schedule', async () => {
  const events = [
    { id: 'event-001', start: '2026-11-18T21:00:00Z' },
    { id: 'event-002', start: '2026-11-18T21:00:00Z' }
  ];

  assert.deepEqual(
    await getEventWaitlistByDateAndTime(events, '2026-11-18', '18:00'),
    { status: 'ambiguous', candidates: events }
  );
});

// Verifies a unique event returns its waitlist in either reference time zone.
test('returns the waitlist for a unique event schedule', async () => {
  const event = {
    id: 'event-002',
    start: '2026-11-18T21:00:00Z'
  };

  for (const [time, timeZone] of [
    ['18:00', 'America/Asuncion'],
    ['21:00', 'UTC']
  ]) {
    assert.deepEqual(
      await getEventWaitlistByDateAndTime(
        [event], '2026-11-18', time, timeZone
      ),
      {
        status: 'found',
        event,
        count: 2,
        entries: [
          { id: 'waitlist-001', customerId: 'customer-001', position: 1 },
          { id: 'waitlist-002', customerId: 'customer-002', position: 2 }
        ]
      }
    );
  }
});

// Verifies an existing event without waitlist entries remains found.
test('finds an event whose waitlist is empty', async () => {
  const event = {
    id: 'event-003',
    start: '2026-11-19T12:00:00Z'
  };

  assert.deepEqual(
    await getEventWaitlistByDateAndTime([event], '2026-11-19', '09:00'),
    { status: 'found', event, count: 0, entries: [] }
  );
});

// Verifies an unmatched schedule returns not_found.
test('returns not_found when no waitlist event schedule matches', async () => {
  assert.deepEqual(
    await getEventWaitlistByDateAndTime([], '2026-11-18', '18:00'),
    { status: 'not_found' }
  );
});

// Verifies schedule validation is preserved by the integrated query.
test('rejects invalid schedules in waitlist queries', async () => {
  for (const time of ['', '9:00', null, 42]) {
    await assert.rejects(
      () => getEventWaitlistByDateAndTime([], '2026-11-18', time),
      { message: 'Event time must use HH:mm format.' }
    );
  }

  await assert.rejects(
    () => getEventWaitlistByDateAndTime([], '2026-11-18', '25:00'),
    RangeError
  );
  await assert.rejects(
    () => getEventWaitlistByDateAndTime([], '2026-02-30', '18:00'),
    RangeError
  );
});
