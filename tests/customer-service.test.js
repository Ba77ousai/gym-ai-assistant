import test from 'node:test';
import assert from 'node:assert/strict';
import {
  searchCustomersByName,
  findCustomerById,
  resolveCustomerByName
} from '../services/customer-service.js';

// Verifies ambiguous names preserve both candidates; resolves when the assertion passes.
test('returns both customers with the same name', async () => {
  const customers = await searchCustomersByName(' emma wilson ');

  assert.deepEqual(
    // Returns each matching customer's ID for comparison.
    customers.map((customer) => customer.id),
    ['customer-001', 'customer-002']
  );
});

// Verifies invalid names reject with the expected error; resolves when all assertions pass.
test('rejects empty names and non-string values', async () => {
  for (const name of ['', '   ', null, 42]) {
    await assert.rejects(
      // Returns the search promise so the assertion can check its rejection.
      () => searchCustomersByName(name),
      { message: 'Customer name must be a non-empty string.' }
    );
  }
});

// Verifies unmatched names return an empty array; resolves when the assertion passes.
test('returns an empty array when no customers match', async () => {
  const customers = await searchCustomersByName('Unknown');

  assert.deepEqual(customers, []);
});

// Verifies an exact ID selects the correct customer despite identical names.
test('finds a customer by ID and trims surrounding spaces', async () => {
  assert.deepEqual(await findCustomerById(' customer-002 '), {
    id: 'customer-002',
    name: 'Emma Wilson'
  });
});

// Verifies an unknown customer ID returns an explicit absence.
test('returns null when the customer ID does not exist', async () => {
  assert.equal(await findCustomerById('customer-missing'), null);
});

// Verifies empty and non-string customer identifiers are rejected.
test('rejects invalid IDs when finding a customer', async () => {
  for (const customerId of ['', '   ', null, 42]) {
    await assert.rejects(
      () => findCustomerById(customerId),
      { message: 'Customer ID must be a non-empty string.' }
    );
  }
});

// Verifies identical and partially matching names return all ambiguity candidates.
test('returns candidates when a customer name is ambiguous', async () => {
  for (const [name, expectedIds] of [
    ['Emma Wilson', ['customer-001', 'customer-002']],
    ['Emma', ['customer-001', 'customer-002', 'customer-003']]
  ]) {
    const result = await resolveCustomerByName(name);

    assert.equal(result.status, 'ambiguous');
    assert.deepEqual(
      result.candidates.map((customer) => customer.id),
      expectedIds
    );
    assert.equal(Object.hasOwn(result, 'customer'), false);
  }
});

// Verifies a unique match returns the corresponding customer.
test('resolves a unique customer name', async () => {
  assert.deepEqual(await resolveCustomerByName(' olivia bennett '), {
    status: 'found',
    customer: {
      id: 'customer-005',
      name: 'Olivia Bennett'
    }
  });
});

// Verifies an unmatched name returns not_found.
test('returns not_found when no customer names match', async () => {
  assert.deepEqual(await resolveCustomerByName('Unknown'), {
    status: 'not_found'
  });
});

// Verifies name resolution preserves the existing input validation.
test('rejects invalid names during customer resolution', async () => {
  for (const name of ['', '   ', null, 42]) {
    await assert.rejects(
      () => resolveCustomerByName(name),
      { message: 'Customer name must be a non-empty string.' }
    );
  }
});
