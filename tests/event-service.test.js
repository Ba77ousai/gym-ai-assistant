import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createEventFromTemplate,
  searchEventsByName,
  filterEventsByDate,
  getAvailableEventsByDate,
  resolveEventByDateAndTime
} from '../services/event-service.js';

// Verifies event dates, UTC conversion, and preserved fields; returns no value.
test('creates an event using the base date and template time zone', () => {
  const template = {
    id: 'event-test-001',
    title: 'Strength Training',
    dayOffset: 1,
    startTime: '18:00',
    endTime: '19:00',
    capacity: 3,
    timeZone: 'America/Asuncion'
  };

  const event = createEventFromTemplate(template, '2026-11-17');

  assert.deepEqual(event, {
    id: 'event-test-001',
    title: 'Strength Training',
    start: '2026-11-18T21:00:00Z',
    end: '2026-11-18T22:00:00Z',
    localStart: '2026-11-18T18:00',
    localEnd: '2026-11-18T19:00',
    capacity: 3,
    timeZone: 'America/Asuncion'
  });
});

// Verifies zero-length and reversed intervals throw the expected error; returns no value.
test('rejects events whose end is not after their start', () => {
  for (const endTime of ['18:00', '17:00']) {
    const template = {
      id: 'event-test-invalid',
      title: 'Strength Training',
      dayOffset: 1,
      startTime: '18:00',
      endTime,
      capacity: 3,
      timeZone: 'America/Asuncion'
    };

    assert.throws(
      // Attempts conversion so the assertion can check the thrown error.
      () => createEventFromTemplate(template, '2026-11-17'),
      { message: 'Event end must be after its start.' }
    );
  }
});

// Verifies case-insensitive matching, trimmed input, and preservation of full events.
test('finds a fully booked event by name', async () => {
  assert.deepEqual(await searchEventsByName(' yoga ', '2026-11-17'), [
    {
      id: 'event-002',
      title: 'Yoga',
      start: '2026-11-18T21:00:00Z',
      end: '2026-11-18T22:00:00Z',
      localStart: '2026-11-18T18:00',
      localEnd: '2026-11-18T19:00',
      capacity: 2,
      timeZone: 'America/Asuncion',
      activeBookings: 2,
      availableSpots: 0
    }
  ]);
});

// Verifies a partial title returns the matching event with its availability.
test('finds events by a partial title', async () => {
  const events = await searchEventsByName('training', '2026-11-17');

  assert.equal(events.length, 1);
  assert.equal(events[0].id, 'event-001');
  assert.equal(events[0].availableSpots, 2);
});

// Verifies an unmatched title returns an empty array.
test('returns no events for an unknown name', async () => {
  assert.deepEqual(
    await searchEventsByName('Unknown', '2026-11-17'),
    []
  );
});

// Verifies empty and non-string event names are rejected.
test('rejects invalid event names', async () => {
  for (const name of ['', '   ', null, 42]) {
    await assert.rejects(
      () => searchEventsByName(name, '2026-11-17'),
      { message: 'Event name must be a non-empty string.' }
    );
  }
});

// Verifies local day boundaries and preserves the original event list.
test('filters events by their local calendar date', () => {
  const events = [
    { id: 'before', start: '2026-11-18T02:59:59Z' },
    { id: 'first', start: '2026-11-18T03:00:00Z' },
    { id: 'last', start: '2026-11-19T02:59:59Z' },
    { id: 'after', start: '2026-11-19T03:00:00Z' }
  ];
  const originalEvents = structuredClone(events);

  assert.deepEqual(
    filterEventsByDate(events, '2026-11-18'),
    [events[1], events[2]]
  );
  assert.deepEqual(events, originalEvents);
});

// Verifies the caller's reference time zone controls the date comparison.
test('uses the supplied reference time zone', () => {
  const events = [
    { id: 'event-001', start: '2026-11-18T01:00:00Z' }
  ];

  assert.deepEqual(
    filterEventsByDate(events, '2026-11-18', 'UTC'),
    events
  );
  assert.deepEqual(
    filterEventsByDate(events, '2026-11-18', 'America/Asuncion'),
    []
  );
});

// Verifies empty inputs and dates without matching events return an empty array.
test('returns no events when the requested date has no matches', () => {
  assert.deepEqual(filterEventsByDate([], '2026-11-18'), []);
  assert.deepEqual(
    filterEventsByDate(
      [{ start: '2026-11-19T12:00:00Z' }],
      '2026-11-18'
    ),
    []
  );
});

// Verifies impossible calendar dates are rejected even when there are no events.
test('rejects an impossible calendar date', () => {
  assert.throws(
    () => filterEventsByDate([], '2026-02-30'),
    RangeError
  );
});

// Verifies full classes are excluded while available event details are preserved.
test('returns only available events on the requested date', async () => {
  assert.deepEqual(
    await getAvailableEventsByDate('2026-11-18', '2026-11-17'),
    [
      {
        id: 'event-001',
        title: 'Strength Training',
        start: '2026-11-18T21:00:00Z',
        end: '2026-11-18T22:00:00Z',
        localStart: '2026-11-18T18:00',
        localEnd: '2026-11-18T19:00',
        capacity: 3,
        timeZone: 'America/Asuncion',
        activeBookings: 1,
        availableSpots: 2
      }
    ]
  );
});

// Verifies the requested date selects the corresponding available class.
test('returns available events on a different date', async () => {
  const events = await getAvailableEventsByDate(
    '2026-11-19',
    '2026-11-17'
  );

  assert.equal(events.length, 1);
  assert.equal(events[0].id, 'event-003');
  assert.equal(events[0].availableSpots, 5);
});

// Verifies dates without events produce an empty result.
test('returns no available events when the date has no classes', async () => {
  assert.deepEqual(
    await getAvailableEventsByDate('2026-11-20', '2026-11-17'),
    []
  );
});

// Verifies impossible dates remain rejected through the combined query.
test('rejects impossible dates in available event queries', async () => {
  await assert.rejects(
    () => getAvailableEventsByDate('2026-02-30', '2026-11-17'),
    RangeError
  );
});

// Verifies shared schedules return all candidates without changing input data.
test('returns candidates when multiple events share a schedule', () => {
  const events = [
    { id: 'event-001', start: '2026-11-18T21:00:00Z' },
    { id: 'event-002', start: '2026-11-18T21:00:00Z' }
  ];
  const originalEvents = structuredClone(events);

  assert.deepEqual(
    resolveEventByDateAndTime(events, '2026-11-18', '18:00'),
    { status: 'ambiguous', candidates: events }
  );
  assert.deepEqual(events, originalEvents);
});

// Verifies a unique local schedule selects the matching event.
test('resolves a unique event by date and time', () => {
  const event = {
    id: 'event-003',
    start: '2026-11-19T12:00:00Z'
  };

  assert.deepEqual(
    resolveEventByDateAndTime([event], '2026-11-19', '09:00'),
    { status: 'found', event }
  );
});

// Verifies empty inputs, different dates, and different times return not_found.
test('returns not_found when no event schedule matches', () => {
  const events = [
    { id: 'event-001', start: '2026-11-18T21:00:00Z' }
  ];

  for (const [input, date, time] of [
    [[], '2026-11-18', '18:00'],
    [events, '2026-11-19', '18:00'],
    [events, '2026-11-18', '10:00']
  ]) {
    assert.deepEqual(
      resolveEventByDateAndTime(input, date, time),
      { status: 'not_found' }
    );
  }
});

// Verifies the reference zone determines both the local date and time.
test('resolves event schedules in the supplied time zone', () => {
  const event = {
    id: 'event-001',
    start: '2026-11-18T01:00:00Z'
  };

  assert.deepEqual(
    resolveEventByDateAndTime([event], '2026-11-17', '22:00'),
    { status: 'found', event }
  );
  assert.deepEqual(
    resolveEventByDateAndTime([event], '2026-11-18', '01:00', 'UTC'),
    { status: 'found', event }
  );
});

// Verifies malformed and non-string times are rejected.
test('rejects event times outside the required format', () => {
  for (const time of ['', '9:00', '18:00:00', null, 42]) {
    assert.throws(
      () => resolveEventByDateAndTime([], '2026-11-18', time),
      { message: 'Event time must use HH:mm format.' }
    );
  }
});

// Verifies impossible dates and times are rejected even without events.
test('rejects impossible event dates and times', () => {
  assert.throws(
    () => resolveEventByDateAndTime([], '2026-11-18', '25:00'),
    RangeError
  );
  assert.throws(
    () => resolveEventByDateAndTime([], '2026-02-30', '18:00'),
    RangeError
  );
});

// Verifies local schedules remain unchanged while UTC conversion follows zone rules.
test('preserves local schedules across seasonal time zone offsets', () => {
  const template = {
    id: 'event-seasonal',
    title: 'Evening Class',
    dayOffset: 0,
    startTime: '18:00',
    endTime: '19:00',
    capacity: 5,
    timeZone: 'Europe/London'
  };

  for (const [date, expectedStart, expectedEnd] of [
    ['2026-01-15', '2026-01-15T18:00:00Z', '2026-01-15T19:00:00Z'],
    ['2026-07-15', '2026-07-15T17:00:00Z', '2026-07-15T18:00:00Z']
  ]) {
    const event = createEventFromTemplate(template, date);

    assert.equal(event.start, expectedStart);
    assert.equal(event.end, expectedEnd);
    assert.equal(event.localStart, `${date}T18:00`);
    assert.equal(event.localEnd, `${date}T19:00`);
    assert.equal(event.timeZone, 'Europe/London');
  }
});

// Verifies local display dates are preserved when UTC falls on the following day.
test('preserves local calendar dates across UTC midnight', () => {
  const event = createEventFromTemplate({
    id: 'event-late',
    title: 'Late Class',
    dayOffset: 0,
    startTime: '23:30',
    endTime: '23:59',
    capacity: 5,
    timeZone: 'America/Asuncion'
  }, '2026-12-08');

  assert.equal(event.start, '2026-12-09T02:30:00Z');
  assert.equal(event.end, '2026-12-09T02:59:00Z');
  assert.equal(event.localStart, '2026-12-08T23:30');
  assert.equal(event.localEnd, '2026-12-08T23:59');
});
