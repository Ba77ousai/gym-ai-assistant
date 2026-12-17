import test from 'node:test';
import assert from 'node:assert/strict';
import { customerNameQuerySchema } from '../validation/customer-name-query-schema.js';

// Verifies valid names are trimmed without changing the original input.
test('validates and trims a customer name query', () => {
  const input = { name: ' Emma Wilson ' };

  assert.deepEqual(customerNameQuerySchema.safeParse(input), {
    success: true,
    data: { name: 'Emma Wilson' }
  });
  assert.deepEqual(input, { name: ' Emma Wilson ' });
});

// Verifies both allowed name length boundaries are accepted.
test('accepts customer names at the length boundaries', () => {
  for (const length of [1, 100]) {
    assert.equal(
      customerNameQuerySchema.safeParse({
        name: 'a'.repeat(length)
      }).success,
      true
    );
  }
});

// Verifies missing, empty, oversized, and incorrectly typed names are rejected.
test('rejects invalid customer name fields', () => {
  for (const input of [
    {},
    { name: '' },
    { name: '   ' },
    { name: 'a'.repeat(101) },
    { name: 42 },
    { name: null },
    { name: ['Emma Wilson'] }
  ]) {
    const result = customerNameQuerySchema.safeParse(input);

    assert.equal(result.success, false);
    assert.ok(result.error.issues.some(
      (issue) => issue.path[0] === 'name'
    ));
  }
});

// Verifies unexpected fields are rejected instead of silently discarded.
test('rejects unknown customer query fields', () => {
  const result = customerNameQuerySchema.safeParse({
    name: 'Emma Wilson',
    extra: true
  });

  assert.equal(result.success, false);
  assert.ok(result.error.issues.some(
    (issue) => issue.code === 'unrecognized_keys'
  ));
});

// Verifies the query itself must be an object.
test('rejects non-object customer queries', () => {
  for (const input of [null, undefined, 'Emma Wilson', 42, []]) {
    assert.equal(
      customerNameQuerySchema.safeParse(input).success,
      false
    );
  }
});
