import test from 'node:test';
import assert from 'node:assert/strict';
import { customerIdQuerySchema } from '../validation/customer-id-query-schema.js';

// Verifies valid identifiers are trimmed without changing the original input.
test('validates and trims a customer ID query', () => {
  const input = { customerId: ' customer-001 ' };

  assert.deepEqual(customerIdQuerySchema.safeParse(input), {
    success: true,
    data: { customerId: 'customer-001' }
  });
  assert.deepEqual(input, { customerId: ' customer-001 ' });
});

// Verifies length boundaries and identifiers without the demo prefix are accepted.
test('accepts customer IDs at the length boundaries without requiring a prefix', () => {
  for (const customerId of ['a', 'a'.repeat(100), 'external-id']) {
    assert.equal(
      customerIdQuerySchema.safeParse({ customerId }).success,
      true
    );
  }
});

// Verifies missing, empty, oversized, and incorrectly typed identifiers are rejected.
test('rejects invalid customer ID fields', () => {
  for (const input of [
    {},
    { customerId: '' },
    { customerId: '   ' },
    { customerId: 'a'.repeat(101) },
    { customerId: 42 },
    { customerId: null },
    { customerId: ['customer-001'] }
  ]) {
    const result = customerIdQuerySchema.safeParse(input);

    assert.equal(result.success, false);
    assert.ok(result.error.issues.some(
      (issue) => issue.path[0] === 'customerId'
    ));
  }
});

// Verifies additional fields, including a simultaneous name, are rejected.
test('rejects unknown fields in customer ID queries', () => {
  const result = customerIdQuerySchema.safeParse({
    customerId: 'customer-001',
    name: 'Emma Wilson'
  });

  assert.equal(result.success, false);
  assert.ok(result.error.issues.some(
    (issue) => issue.code === 'unrecognized_keys'
  ));
});

// Verifies a customer ID query must be an object.
test('rejects non-object customer ID queries', () => {
  for (const input of [null, undefined, 'customer-001', 42, []]) {
    assert.equal(customerIdQuerySchema.safeParse(input).success, false);
  }
});
