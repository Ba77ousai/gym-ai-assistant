import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import express from 'express';
import { createCustomersRouter } from '../routes/customers-router.js';
import { createDemoData } from '../services/demo-service.js';

// Starts an isolated customer API with a fixed clock and automatic cleanup.
async function startCustomerApi(t, overrides = {}) {
  const instant = Temporal.Instant.from('2026-12-18T12:00:00Z');
  const demo = await createDemoData(instant);
  const app = express();

  app.use('/api/customers', createCustomersRouter({
    demo,
    getInstant: () => instant,
    ...overrides
  }));

  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');

  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => {
      if (error) {
        reject(error);
      } else {
        resolve();
      }
    });
  }));

  return `http://127.0.0.1:${server.address().port}`;
}

// Verifies listing, exact customer selection, and existing customers without bookings.
test('serves customers and their upcoming confirmed bookings', async (t) => {
  const origin = await startCustomerApi(t);

  const listResponse = await fetch(`${origin}/api/customers`);
  assert.equal(listResponse.status, 200);

  const { customers } = await listResponse.json();
  assert.equal(customers.length, 5);
  assert.equal(
    customers.filter((customer) => customer.name === 'Emma Wilson').length,
    2
  );

  const bookingsResponse = await fetch(
    `${origin}/api/customers/customer-001/bookings`
  );
  assert.equal(bookingsResponse.status, 200);

  const bookings = await bookingsResponse.json();
  assert.equal(bookings.status, 'found');
  assert.equal(bookings.customer.id, 'customer-001');
  assert.deepEqual(
    bookings.bookings.map((booking) => booking.id),
    ['booking-001']
  );

  const emptyResponse = await fetch(
    `${origin}/api/customers/customer-005/bookings`
  );
  assert.equal(emptyResponse.status, 200);

  const empty = await emptyResponse.json();
  assert.equal(empty.status, 'found');
  assert.equal(empty.customer.id, 'customer-005');
  assert.deepEqual(empty.bookings, []);
});

// Verifies nonexistent customers and invalid IDs have distinct HTTP responses.
test('distinguishes unknown customers from invalid identifiers', async (t) => {
  const origin = await startCustomerApi(t);

  const missingResponse = await fetch(
    `${origin}/api/customers/customer-999/bookings`
  );
  assert.equal(missingResponse.status, 404);
  assert.equal((await missingResponse.json()).status, 'not_found');

  for (const id of [' ', 'a'.repeat(101)]) {
    const response = await fetch(
      `${origin}/api/customers/${encodeURIComponent(id)}/bookings`
    );

    assert.equal(response.status, 400);
    assert.equal((await response.json()).status, 'invalid_arguments');
  }
});

// Verifies failures in either read operation do not expose internal details.
test('returns safe customer API failures', async (t) => {
  // Simulates a data-access failure without contacting external services.
  async function fail() {
    throw new Error('Private data-access details');
  }

  const origin = await startCustomerApi(t, {
    listCustomers: fail,
    queryBookings: fail
  });

  for (const path of [
    '/api/customers',
    '/api/customers/customer-001/bookings'
  ]) {
    const response = await fetch(`${origin}${path}`);
    assert.equal(response.status, 500);
    assert.deepEqual(await response.json(), {
      error: 'Unable to load customer data.'
    });
  }
});
