import test from 'node:test';
import assert from 'node:assert/strict';
import { waitlistEventIdQuerySchema } from '../validation/waitlist-event-id-query-schema.js';

// Verifies event identifiers are trimmed without changing the original input.
test('validates and trims a waitlist event ID', () => {
  const input = { eventId: ' event-002 ' };

  assert.deepEqual(waitlistEventIdQuerySchema.safeParse(input), {
    success: true,
    data: { eventId: 'event-002' }
  });
  assert.deepEqual(input, { eventId: ' event-002 ' });
});

// Verifies length boundaries without requiring the demo ID prefix.
test('accepts valid event ID lengths and formats', () => {
  for (const eventId of ['a', 'a'.repeat(100), 'external-id']) {
    assert.equal(
      waitlistEventIdQuerySchema.safeParse({ eventId }).success,
      true
    );
  }
});

// Verifies missing, empty, oversized, and incorrectly typed identifiers are rejected.
test('rejects invalid waitlist event ID fields', () => {
  for (const input of [
    {},
    { eventId: '' },
    { eventId: '   ' },
    { eventId: 'a'.repeat(101) },
    { eventId: 42 },
    { eventId: null },
    { eventId: ['event-002'] }
  ]) {
    const result = waitlistEventIdQuerySchema.safeParse(input);

    assert.equal(result.success, false);
    assert.ok(result.error.issues.some(
      (issue) => issue.path[0] === 'eventId'
    ));
  }
});

// Verifies ID queries reject additional schedule fields.
test('rejects unknown waitlist event ID query fields', () => {
  const result = waitlistEventIdQuerySchema.safeParse({
    eventId: 'event-002',
    time: '18:00'
  });

  assert.equal(result.success, false);
  assert.ok(result.error.issues.some(
    (issue) => issue.code === 'unrecognized_keys'
  ));
});

// Verifies the query must be an object.
test('rejects non-object waitlist event ID queries', () => {
  for (const input of [null, undefined, 'event-002', 42, []]) {
    assert.equal(
      waitlistEventIdQuerySchema.safeParse(input).success,
      false
    );
  }
});
