import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getCustomerBookings,
  getCustomerBookingsByName,
  attachEventsToBookings,
  filterBookingsByStatus,
  filterUpcomingBookings,
  getUpcomingCustomerBookings,
  getUpcomingCustomerBookingsByName
} from '../services/booking-service.js';

// Verifies filtering preserves the customer's bookings, including cancellations.
test('returns only the requested customer bookings', () => {
  const bookings = [
    {
      id: 'booking-001',
      customerId: 'customer-001',
      eventId: 'event-001',
      status: 'confirmed'
    },
    {
      id: 'booking-002',
      customerId: 'customer-002',
      eventId: 'event-001',
      status: 'confirmed'
    },
    {
      id: 'booking-003',
      customerId: 'customer-001',
      eventId: 'event-002',
      status: 'cancelled'
    }
  ];
  const originalBookings = structuredClone(bookings);

  assert.deepEqual(getCustomerBookings(' customer-001 ', bookings), [
    bookings[0],
    bookings[2]
  ]);
  assert.deepEqual(bookings, originalBookings);
});

// Verifies an empty result for both absent bookings and unrelated bookings.
test('returns an empty array when no bookings match', () => {
  assert.deepEqual(getCustomerBookings('customer-001', []), []);
  assert.deepEqual(
    getCustomerBookings('customer-001', [
      { customerId: 'customer-002', status: 'confirmed' }
    ]),
    []
  );
});

// Verifies empty and non-string customer identifiers are rejected.
test('rejects invalid customer identifiers', () => {
  for (const customerId of ['', '   ', null, 42]) {
    assert.throws(
      () => getCustomerBookings(customerId, []),
      { message: 'Customer ID must be a non-empty string.' }
    );
  }
});

// Verifies ambiguous names return candidates without booking details.
test('returns candidates for ambiguous booking queries', async () => {
  assert.deepEqual(await getCustomerBookingsByName('Emma Wilson'), {
    status: 'ambiguous',
    candidates: [
      { id: 'customer-001', name: 'Emma Wilson' },
      { id: 'customer-002', name: 'Emma Wilson' }
    ]
  });
});

// Verifies a unique name returns only that customer's bookings.
test('returns bookings for a unique customer name', async () => {
  assert.deepEqual(await getCustomerBookingsByName(' james parker '), {
    status: 'found',
    customer: { id: 'customer-004', name: 'James Parker' },
    bookings: [
      {
        id: 'booking-004',
        customerId: 'customer-004',
        eventId: 'event-002',
        status: 'confirmed'
      }
    ]
  });
});

// Verifies an existing customer without bookings is still found.
test('finds a customer with no bookings by name', async () => {
  assert.deepEqual(await getCustomerBookingsByName('Olivia Bennett'), {
    status: 'found',
    customer: { id: 'customer-005', name: 'Olivia Bennett' },
    bookings: []
  });
});

// Verifies an unmatched name returns not_found.
test('returns not_found for an unknown booking customer', async () => {
  assert.deepEqual(await getCustomerBookingsByName('Unknown'), {
    status: 'not_found'
  });
});

// Verifies booking queries preserve customer name validation.
test('rejects invalid names in booking queries', async () => {
  for (const name of ['', '   ', null, 42]) {
    await assert.rejects(
      () => getCustomerBookingsByName(name),
      { message: 'Customer name must be a non-empty string.' }
    );
  }
});

// Verifies bookings receive their matching events without changing input data.
test('attaches the correct event to each booking', () => {
  const events = [
    { id: 'event-001', title: 'Yoga' },
    { id: 'event-002', title: 'Pilates' }
  ];
  const bookings = [
    { id: 'booking-001', eventId: 'event-002', status: 'confirmed' },
    { id: 'booking-002', eventId: 'event-001', status: 'cancelled' }
  ];
  const originalBookings = structuredClone(bookings);
  const originalEvents = structuredClone(events);

  const result = attachEventsToBookings(bookings, events);

  assert.deepEqual(result, [
    { ...bookings[0], event: events[1] },
    { ...bookings[1], event: events[0] }
  ]);
  assert.notStrictEqual(result[0], bookings[0]);
  assert.notStrictEqual(result[1], bookings[1]);
  assert.deepEqual(bookings, originalBookings);
  assert.deepEqual(events, originalEvents);
});

// Verifies an empty booking list produces an empty result.
test('returns no enriched bookings when there are no bookings', () => {
  assert.deepEqual(attachEventsToBookings([], []), []);
});

// Verifies broken event references produce an explicit data error.
test('rejects bookings referencing unknown events', () => {
  assert.throws(
    () => attachEventsToBookings(
      [{ id: 'booking-001', eventId: 'event-missing' }],
      [{ id: 'event-001', title: 'Yoga' }]
    ),
    { message: 'Booking references an unknown event.' }
  );
});

// Verifies each supported status selects the matching bookings without changing input data.
test('filters bookings by confirmed or cancelled status', () => {
  const bookings = [
    { id: 'booking-001', status: 'confirmed' },
    { id: 'booking-002', status: 'cancelled' },
    { id: 'booking-003', status: 'confirmed' }
  ];
  const originalBookings = structuredClone(bookings);

  assert.deepEqual(
    filterBookingsByStatus(bookings, 'confirmed'),
    [bookings[0], bookings[2]]
  );
  assert.deepEqual(
    filterBookingsByStatus(bookings, 'cancelled'),
    [bookings[1]]
  );
  assert.deepEqual(bookings, originalBookings);
});

// Verifies empty inputs and absent statuses produce an empty result.
test('returns no bookings when the requested status has no matches', () => {
  assert.deepEqual(filterBookingsByStatus([], 'confirmed'), []);
  assert.deepEqual(
    filterBookingsByStatus(
      [{ id: 'booking-001', status: 'cancelled' }],
      'confirmed'
    ),
    []
  );
});

// Verifies unsupported status values are rejected even with no bookings.
test('rejects unsupported booking statuses', () => {
  for (const status of ['pending', 'CONFIRMED', '', null, 42]) {
    assert.throws(
      () => filterBookingsByStatus([], status),
      { message: 'Booking status must be confirmed or cancelled.' }
    );
  }
});

// Verifies the inclusive start boundary and preserves input data.
test('returns bookings starting at or after the reference instant', () => {
  const bookings = [
    {
      id: 'past',
      event: {
        start: '2026-11-18T17:59:59Z',
        end: '2026-11-18T19:00:00Z'
      }
    },
    { id: 'exact', event: { start: '2026-11-18T18:00:00Z' } },
    { id: 'future', event: { start: '2026-11-18T18:00:01Z' } }
  ];
  const originalBookings = structuredClone(bookings);

  assert.deepEqual(
    filterUpcomingBookings(bookings, '2026-11-18T18:00:00Z'),
    [bookings[1], bookings[2]]
  );
  assert.deepEqual(bookings, originalBookings);
});

// Verifies different UTC offsets representing the same instant compare equally.
test('compares booking starts as instants rather than text', () => {
  const bookings = [
    { id: 'exact', event: { start: '2026-11-18T15:00:00-03:00' } }
  ];

  assert.deepEqual(
    filterUpcomingBookings(bookings, '2026-11-18T18:00:00Z'),
    bookings
  );
});

// Verifies empty inputs and past-only bookings return an empty result.
test('returns no upcoming bookings when none qualify', () => {
  assert.deepEqual(
    filterUpcomingBookings([], '2026-11-18T18:00:00Z'),
    []
  );
  assert.deepEqual(
    filterUpcomingBookings(
      [{ event: { start: '2026-11-17T18:00:00Z' } }],
      '2026-11-18T18:00:00Z'
    ),
    []
  );
});

// Verifies invalid reference instants are rejected even without bookings.
test('rejects an invalid instant in upcoming booking queries', () => {
  assert.throws(
    () => filterUpcomingBookings([], 'invalid'),
    RangeError
  );
});

// Verifies a confirmed booking starting exactly at the reference instant is included.
test('returns upcoming confirmed bookings with event details', async () => {
  const event = {
    id: 'event-001',
    title: 'Strength Training',
    start: '2026-11-18T21:00:00Z'
  };

  assert.deepEqual(
    await getUpcomingCustomerBookings(
      'customer-001',
      [event],
      '2026-11-18T21:00:00Z'
    ),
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
});

// Verifies past bookings, cancellations, and absent bookings produce empty results.
test('finds customers even when no upcoming confirmed bookings qualify', async () => {
  const events = [
    { id: 'event-001', start: '2026-11-18T21:00:00Z' }
  ];

  for (const [customerId, instant] of [
    ['customer-001', '2026-11-18T22:00:00Z'],
    ['customer-002', '2026-11-18T20:00:00Z'],
    ['customer-005', '2026-11-18T20:00:00Z']
  ]) {
    const result = await getUpcomingCustomerBookings(
      customerId, events, instant
    );

    assert.equal(result.status, 'found');
    assert.equal(result.customer.id, customerId);
    assert.deepEqual(result.bookings, []);
  }
});

// Verifies missing customers remain distinguishable from empty booking results.
test('returns not_found for an unknown upcoming booking customer', async () => {
  assert.deepEqual(
    await getUpcomingCustomerBookings(
      'customer-missing', [], '2026-11-18T20:00:00Z'
    ),
    { status: 'not_found', customerId: 'customer-missing' }
  );
});

// Verifies invalid customer identifiers and reference instants are rejected.
test('rejects invalid inputs in upcoming customer booking queries', async () => {
  for (const customerId of ['', '   ', null, 42]) {
    await assert.rejects(
      () => getUpcomingCustomerBookings(
        customerId, [], '2026-11-18T20:00:00Z'
      ),
      { message: 'Customer ID must be a non-empty string.' }
    );
  }

  await assert.rejects(
    () => getUpcomingCustomerBookings('customer-001', [], 'invalid'),
    RangeError
  );
});

// Verifies missing event details are reported as a data inconsistency.
test('rejects unknown event references in upcoming customer bookings', async () => {
  await assert.rejects(
    () => getUpcomingCustomerBookings(
      'customer-001', [], '2026-11-18T20:00:00Z'
    ),
    { message: 'Booking references an unknown event.' }
  );
});

// Verifies ambiguous names return candidates without requiring event details.
test('preserves ambiguity in upcoming bookings by name', async () => {
  assert.deepEqual(
    await getUpcomingCustomerBookingsByName(
      'Emma Wilson', [], '2026-11-18T20:00:00Z'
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

// Verifies a unique name returns upcoming confirmed bookings with event details.
test('finds upcoming bookings for a unique customer name', async () => {
  const event = {
    id: 'event-002',
    title: 'Yoga',
    start: '2026-11-18T21:00:00Z'
  };

  assert.deepEqual(
    await getUpcomingCustomerBookingsByName(
      ' james parker ', [event], '2026-11-18T20:00:00Z'
    ),
    {
      status: 'found',
      customer: { id: 'customer-004', name: 'James Parker' },
      bookings: [
        {
          id: 'booking-004',
          customerId: 'customer-004',
          eventId: 'event-002',
          status: 'confirmed',
          event
        }
      ]
    }
  );
});

// Verifies customers remain found when bookings are absent or already started.
test('returns empty upcoming bookings for resolved customers', async () => {
  const events = [
    { id: 'event-002', start: '2026-11-18T21:00:00Z' }
  ];

  for (const name of ['James Parker', 'Olivia Bennett']) {
    const result = await getUpcomingCustomerBookingsByName(
      name, events, '2026-11-18T22:00:00Z'
    );

    assert.equal(result.status, 'found');
    assert.equal(result.customer.name, name);
    assert.deepEqual(result.bookings, []);
  }
});

// Verifies an unknown name returns not_found.
test('returns not_found for an unknown upcoming booking name', async () => {
  assert.deepEqual(
    await getUpcomingCustomerBookingsByName(
      'Unknown', [], '2026-11-18T20:00:00Z'
    ),
    { status: 'not_found' }
  );
});

// Verifies invalid names and reference instants are rejected.
test('rejects invalid inputs in upcoming bookings by name', async () => {
  for (const name of ['', '   ', null, 42]) {
    await assert.rejects(
      () => getUpcomingCustomerBookingsByName(
        name, [], '2026-11-18T20:00:00Z'
      ),
      { message: 'Customer name must be a non-empty string.' }
    );
  }

  await assert.rejects(
    () => getUpcomingCustomerBookingsByName('James Parker', [], 'invalid'),
    RangeError
  );
});
