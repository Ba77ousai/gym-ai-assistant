import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getCustomers,
  getCustomerBookings
} from '../frontend/src/customers-api.js';

// Represents public customer and booking responses for frontend communication tests.
const customer = { id: 'customer-001', name: 'Emma Wilson' };
const booking = {
  id: 'booking-001',
  customerId: customer.id,
  eventId: 'event-001',
  status: 'confirmed',
  event: {
    id: 'event-001',
    title: 'Strength Training',
    localStart: '2026-12-19T18:00',
    localEnd: '2026-12-19T19:00',
    timeZone: 'America/Asuncion'
  }
};
const details = {
  status: 'found',
  customer,
  bookings: [booking]
};

// Verifies list loading and valid empty customer results.
test('loads customer lists with uncached requests', async () => {
  const controller = new AbortController();
  const calls = [];

  assert.deepEqual(
    await getCustomers({ signal: controller.signal }, async (...args) => {
      calls.push(args);
      return Response.json({ customers: [customer] });
    }),
    [customer]
  );

  assert.deepEqual(calls, [
    ['/api/customers', {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal
    }]
  ]);

  assert.deepEqual(
    await getCustomers({}, async () => Response.json({ customers: [] })),
    []
  );
});

// Verifies exact customer selection, URL encoding, and existing customers without bookings.
test('loads bookings using a trimmed and encoded customer ID', async () => {
  const calls = [];

  assert.deepEqual(
    await getCustomerBookings(' customer-001 ', {}, async (...args) => {
      calls.push(args);
      return Response.json(details);
    }),
    details
  );

  assert.equal(calls[0][0], '/api/customers/customer-001/bookings');
  assert.deepEqual(calls[0][1], {
    method: 'GET',
    cache: 'no-store',
    signal: undefined
  });

  const encodedId = 'customer/001';
  const empty = {
    status: 'found',
    customer: { ...customer, id: encodedId },
    bookings: []
  };

  assert.deepEqual(
    await getCustomerBookings(encodedId, {}, async (path) => {
      assert.equal(path, '/api/customers/customer%2F001/bookings');
      return Response.json(empty);
    }),
    empty
  );
});

// Verifies invalid identifiers and malformed data cannot reach the customer interface.
test('rejects invalid customer input and inconsistent booking data', async () => {
  let calls = 0;

  for (const id of [null, 42, '', ' ', 'a'.repeat(101)]) {
    await assert.rejects(
      getCustomerBookings(id, {}, async () => {
        calls += 1;
      }),
      { code: 'invalid_customer_id' }
    );
  }

  assert.equal(calls, 0);

  for (const payload of [
    {},
    { customers: null },
    { customers: [{ id: '', name: 'Emma' }] },
    { customers: [{ id: 'customer-001', name: '' }] }
  ]) {
    await assert.rejects(
      getCustomers({}, async () => Response.json(payload)),
      { code: 'invalid_customers' }
    );
  }

  for (const payload of [
    {},
    { ...details, customer: { ...customer, id: 'customer-002' } },
    { ...details, bookings: null },
    ...[
      { customerId: 'customer-002' },
      { status: 'cancelled' },
      { eventId: 'event-999' },
      { event: { ...booking.event, localStart: 'invalid' } },
      { event: { ...booking.event, localEnd: 'invalid' } },
      { event: { ...booking.event, timeZone: '' } }
    ].map((change) => ({
      ...details,
      bookings: [{ ...booking, ...change }]
    }))
  ]) {
    await assert.rejects(
      getCustomerBookings(customer.id, {}, async () => Response.json(payload)),
      { code: 'invalid_bookings' }
    );
  }
});

// Verifies missing customers, HTTP and JSON failures, and cancellation remain distinct.
test('handles customer API failures safely and preserves cancellation', async () => {
  const operations = [
    {
      run: (fetchImpl) => getCustomers({}, fetchImpl),
      loadCode: 'customers_load_failed',
      invalidCode: 'invalid_customers'
    },
    {
      run: (fetchImpl) => getCustomerBookings(customer.id, {}, fetchImpl),
      loadCode: 'bookings_load_failed',
      invalidCode: 'invalid_bookings'
    }
  ];

  for (const { run, loadCode, invalidCode } of operations) {
    await assert.rejects(
      run(async () => {
        throw new Error('Private network details');
      }),
      { code: loadCode }
    );

    await assert.rejects(
      run(async () => new Response('Private server details', { status: 500 })),
      { code: loadCode }
    );

    await assert.rejects(
      run(async () => new Response('invalid-json')),
      { code: invalidCode }
    );

    const cancellation = new DOMException('Aborted', 'AbortError');

    await assert.rejects(
      run(async () => {
        throw cancellation;
      }),
      (error) => error === cancellation
    );
  }

  await assert.rejects(
    getCustomerBookings(customer.id, {}, async () =>
      new Response(null, { status: 404 })
    ),
    { code: 'customer_not_found' }
  );
});
