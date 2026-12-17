import test from 'node:test';
import assert from 'node:assert/strict';
import { queryUpcomingBookingsById } from '../queries/upcoming-bookings-by-id-query.js';
import { queryUpcomingBookingsByName } from '../queries/upcoming-bookings-by-name-query.js';

// Verifies a normalized ID selects the exact customer and preserves input data.
test('executes a valid upcoming bookings query by customer ID', async () => {
  const input = { customerId: ' customer-001 ' };
  const event = {
    id: 'event-001',
    start: '2026-11-18T21:00:00Z'
  };

  assert.deepEqual(
    await queryUpcomingBookingsById(input, [event], '2026-11-18T20:00:00Z'),
    {
      status: 'found',
      customer: { id: 'customer-001', name: 'Emma Wilson' },
      bookings: [
        {
          id: 'booking-001',
          customerId: 'customer-001',
          eventId: 'event-001',
          status: 'confirmed',
          event
        }
      ]
    }
  );
  assert.deepEqual(input, { customerId: ' customer-001 ' });
});

// Verifies a customer without bookings remains distinct from an unknown ID.
test('distinguishes empty booking results from unknown customer IDs', async () => {
  assert.deepEqual(
    await queryUpcomingBookingsById(
      { customerId: 'customer-005' }, [], '2026-11-18T20:00:00Z'
    ),
    {
      status: 'found',
      customer: { id: 'customer-005', name: 'Olivia Bennett' },
      bookings: []
    }
  );
  assert.deepEqual(
    await queryUpcomingBookingsById(
      { customerId: 'customer-missing' }, [], '2026-11-18T20:00:00Z'
    ),
    { status: 'not_found', customerId: 'customer-missing' }
  );
});

// Verifies invalid arguments are rejected before backend context is used.
test('rejects invalid customer ID arguments before executing the service', async () => {
  for (const input of [
    null,
    {},
    { customerId: '   ' },
    { customerId: 42 },
    { customerId: 'a'.repeat(101) },
    { customerId: 'customer-001', name: 'Emma Wilson' },
    { customerId: 'customer-001', events: [] }
  ]) {
    const result = await queryUpcomingBookingsById(input, undefined, 'invalid');

    assert.equal(result.status, 'invalid_arguments');
    assert.ok(result.issues.length > 0);
    assert.ok(result.issues.every(
      (issue) => Array.isArray(issue.path) && typeof issue.message === 'string'
    ));
  }
});

// Verifies backend failures are not converted into customer argument errors.
test('propagates backend failures after customer ID validation', async () => {
  await assert.rejects(
    () => queryUpcomingBookingsById({ customerId: 'customer-001' }, [], 'invalid'),
    RangeError
  );
  await assert.rejects(
    () => queryUpcomingBookingsById(
      { customerId: 'customer-001' }, [], '2026-11-18T20:00:00Z'
    ),
    { message: 'Booking references an unknown event.' }
  );
});

// Verifies a name ambiguity can be resolved by selecting a specific candidate ID.
test('resolves an ambiguous customer name through the ID query', async () => {
  const events = [{ id: 'event-001', start: '2026-11-18T21:00:00Z' }];
  const instant = '2026-11-18T20:00:00Z';
  const ambiguous = await queryUpcomingBookingsByName(
    { name: 'Emma Wilson' }, events, instant
  );

  assert.equal(ambiguous.status, 'ambiguous');
  assert.deepEqual(
    ambiguous.candidates.map((customer) => customer.id),
    ['customer-001', 'customer-002']
  );

  assert.deepEqual(
    await queryUpcomingBookingsById(
      { customerId: ambiguous.candidates[1].id }, events, instant
    ),
    {
      status: 'found',
      customer: { id: 'customer-002', name: 'Emma Wilson' },
      bookings: []
    }
  );
});
