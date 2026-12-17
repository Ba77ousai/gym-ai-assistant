import test from 'node:test';
import assert from 'node:assert/strict';
import { queryEvents } from '../queries/events-query.js';

const demo = {
  baseDate: '2026-11-17',
  timeZone: 'America/Asuncion',
  events: [
    {
      id: 'evening-yoga',
      title: 'Evening Yoga',
      start: '2026-11-18T01:00:00Z',
      availableSpots: 2
    },
    {
      id: 'strength',
      title: 'Strength Training',
      start: '2026-11-18T21:00:00Z',
      availableSpots: 2
    },
    {
      id: 'yoga',
      title: 'Yoga',
      start: '2026-11-18T21:00:00Z',
      availableSpots: 0
    }
  ]
};

// Verifies omitted filters and explicit false preserve all events and metadata.
test('returns all events when availability filtering is disabled', () => {
  for (const input of [{}, { availableOnly: false }]) {
    assert.deepEqual(queryEvents(input, demo), {
      status: 'success',
      ...demo
    });
  }
});

// Verifies combined filters use local dates and preserve the original data.
test('combines validated event filters without changing inputs', () => {
  const originalDemo = structuredClone(demo);
  const input = {
    name: ' TRAINING ',
    date: '2026-11-18',
    availableOnly: true
  };

  assert.deepEqual(queryEvents(input, demo), {
    status: 'success',
    baseDate: demo.baseDate,
    timeZone: demo.timeZone,
    events: [demo.events[1]]
  });
  assert.deepEqual(
    queryEvents({ date: '2026-11-17' }, demo).events,
    [demo.events[0]]
  );
  assert.equal(input.name, ' TRAINING ');
  assert.deepEqual(demo, originalDemo);
});

// Verifies unmatched filters are successful queries with empty results.
test('returns success when no events match', () => {
  for (const input of [
    { name: 'Unknown' },
    { date: '2026-11-20' },
    { name: 'Yoga', date: '2026-11-18', availableOnly: true }
  ]) {
    assert.deepEqual(queryEvents(input, demo), {
      status: 'success',
      baseDate: demo.baseDate,
      timeZone: demo.timeZone,
      events: []
    });
  }
});

// Verifies invalid arguments are rejected before accessing backend data.
test('rejects invalid event arguments before using demo data', () => {
  for (const input of [
    null,
    { name: '   ' },
    { date: '2026-02-30' },
    { availableOnly: 'true' },
    { timeZone: 'UTC' },
    { events: [] },
    { baseDate: '2026-11-17' }
  ]) {
    const result = queryEvents(input, undefined);

    assert.equal(result.status, 'invalid_arguments');
    assert.ok(result.issues.length > 0);
    assert.ok(result.issues.every(
      (issue) => Array.isArray(issue.path) && typeof issue.message === 'string'
    ));
  }
});

// Verifies invalid backend timestamps are not reported as user argument errors.
test('propagates backend event timestamp errors', () => {
  assert.throws(
    () => queryEvents(
      { date: '2026-11-18' },
      { ...demo, events: [{ start: 'invalid' }] }
    ),
    RangeError
  );
});
