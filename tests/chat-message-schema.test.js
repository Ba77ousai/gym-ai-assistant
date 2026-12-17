import test from 'node:test';
import assert from 'node:assert/strict';
import { chatMessageSchema } from '../validation/chat-message-schema.js';

// Verifies valid messages are trimmed without modifying the original input.
test('validates and trims chat messages', () => {
  const input = { message: '  ¿Qué clases hay mañana?  ' };

  assert.deepEqual(chatMessageSchema.parse(input), {
    message: '¿Qué clases hay mañana?'
  });
  assert.equal(input.message, '  ¿Qué clases hay mañana?  ');
});

// Verifies message length limits apply after trimming.
test('enforces chat message length boundaries', () => {
  for (const length of [1, 1000]) {
    assert.equal(
      chatMessageSchema.safeParse({
        message: `  ${'a'.repeat(length)}  `
      }).success,
      true
    );
  }

  for (const message of ['', '   ', 'a'.repeat(1001)]) {
    assert.equal(
      chatMessageSchema.safeParse({ message }).success,
      false
    );
  }
});

// Verifies invalid bodies, message types, and unexpected fields are rejected.
test('rejects invalid chat request structures', () => {
  const invalidInputs = [
    null,
    [],
    'hello',
    {},
    { message: null },
    { message: 42 },
    { message: true },
    { message: [] },
    { message: {} },
    { message: 'Hello', history: [] },
    { message: 'Hello', model: 'another-model' }
  ];

  for (const input of invalidInputs) {
    assert.equal(chatMessageSchema.safeParse(input).success, false);
  }
});
