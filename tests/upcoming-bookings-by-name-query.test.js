import test from 'node:test';
import assert from 'node:assert/strict';
import { queryUpcomingBookingsByName } from '../queries/upcoming-bookings-by-name-query.js';

// Verifies valid arguments are normalized and passed to the booking service.
test('executes a valid upcoming bookings query', async () => {
  const input = { name: ' james parker ' };
  const event = {
    id: 'event-002',
    start: '2026-11-18T21:00:00Z'
  };

  const result = await queryUpcomingBookingsByName(
    input, [event], '2026-11-18T20:00:00Z'
  );

  assert.equal(result.status, 'found');
  assert.equal(result.customer.id, 'customer-004');
  assert.equal(result.bookings.length, 1);
  assert.equal(result.bookings[0].id, 'booking-004');
  assert.deepEqual(result.bookings[0].event, event);
  assert.deepEqual(input, { name: ' james parker ' });
});

// Verifies valid but ambiguous names preserve all candidates.
test('preserves ambiguity in a validated query', async () => {
  assert.deepEqual(
    await queryUpcomingBookingsByName(
      { name: 'Emma Wilson' }, [], '2026-11-18T20:00:00Z'
    ),
    {
      status: 'ambiguous',
      candidates: [
        { id: 'customer-001', name: 'Emma Wilson' },
        { id: 'customer-002', name: 'Emma Wilson' }
      ]
    }
  );
});

// Verifies no bookings and no matching customer remain distinct outcomes.
test('distinguishes empty bookings from an unknown customer', async () => {
  assert.deepEqual(
    await queryUpcomingBookingsByName(
      { name: 'Olivia Bennett' }, [], '2026-11-18T20:00:00Z'
    ),
    {
      status: 'found',
      customer: { id: 'customer-005', name: 'Olivia Bennett' },
      bookings: []
    }
  );
  assert.deepEqual(
    await queryUpcomingBookingsByName(
      { name: 'Unknown' }, [], '2026-11-18T20:00:00Z'
    ),
    { status: 'not_found' }
  );
});

// Verifies invalid arguments return structured errors before using backend context.
test('rejects invalid arguments before executing the service', async () => {
  for (const input of [
    null,
    {},
    { name: '   ' },
    { name: 42 },
    { name: 'a'.repeat(101) },
    { name: 'James Parker', events: [] }
  ]) {
    const result = await queryUpcomingBookingsByName(
      input, undefined, 'invalid'
    );

    assert.equal(result.status, 'invalid_arguments');
    assert.ok(result.issues.length > 0);
    assert.ok(result.issues.every(
      (issue) => Array.isArray(issue.path) && typeof issue.message === 'string'
    ));
  }
});

// Verifies backend failures are propagated instead of mislabeled as argument errors.
test('propagates backend errors after successful argument validation', async () => {
  await assert.rejects(
    () => queryUpcomingBookingsByName(
      { name: 'James Parker' }, [], 'invalid'
    ),
    RangeError
  );
  await assert.rejects(
    () => queryUpcomingBookingsByName(
      { name: 'James Parker' }, [], '2026-11-18T20:00:00Z'
    ),
    { message: 'Booking references an unknown event.' }
  );
});
