import test from 'node:test';
import assert from 'node:assert/strict';
import { functionCallSchema } from '../validation/function-call-schema.js';

const call = {
  type: 'function_call',
  call_id: 'call-001',
  name: 'get_upcoming_bookings_by_name',
  arguments: ' { "name": "James Parker" } '
};

// Verifies provider metadata is discarded without changing required fields or input.
test('validates function calls and discards unrelated metadata', () => {
  const input = {
    ...call,
    id: 'provider-item-001',
    status: 'completed'
  };
  const originalInput = structuredClone(input);

  assert.deepEqual(functionCallSchema.safeParse(input), {
    success: true,
    data: call
  });
  assert.deepEqual(input, originalInput);
});

// Verifies every required function-call field must be present.
test('rejects missing function-call fields', () => {
  for (const field of ['type', 'call_id', 'name', 'arguments']) {
    const input = { ...call };
    delete input[field];

    assert.equal(functionCallSchema.safeParse(input).success, false);
  }
});

// Verifies incorrect types, empty identifiers, and non-object calls are rejected.
test('rejects invalid function-call structures', () => {
  for (const input of [
    null,
    undefined,
    [],
    'function_call',
    { ...call, type: 'message' },
    { ...call, call_id: '' },
    { ...call, call_id: 42 },
    { ...call, name: '' },
    { ...call, name: null },
    { ...call, arguments: {} }
  ]) {
    assert.equal(functionCallSchema.safeParse(input).success, false);
  }
});

// Verifies identifier and tool-name length limits are inclusive.
test('enforces function-call identifier and name length limits', () => {
  assert.equal(
    functionCallSchema.safeParse({
      ...call,
      call_id: 'a'.repeat(200),
      name: 'a'.repeat(100)
    }).success,
    true
  );

  for (const input of [
    { ...call, call_id: 'a'.repeat(201) },
    { ...call, name: 'a'.repeat(101) }
  ]) {
    assert.equal(functionCallSchema.safeParse(input).success, false);
  }
});

// Verifies JSON syntax and size checks remain the argument parser's responsibility.
test('preserves argument text without interpreting its JSON', () => {
  for (const raw of ['', '{"name":}', 'null', 'a'.repeat(10001)]) {
    const result = functionCallSchema.safeParse({
      ...call,
      arguments: raw
    });

    assert.equal(result.success, true);
    assert.equal(result.data.arguments, raw);
  }
});
