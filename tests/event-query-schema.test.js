import test from 'node:test';
import assert from 'node:assert/strict';
import { eventQuerySchema } from '../validation/event-query-schema.js';

// Verifies combined filters are validated without changing the original input.
test('validates and normalizes combined event filters', () => {
  const input = {
    name: ' Yoga ',
    date: '2026-11-20',
    availableOnly: true
  };

  assert.deepEqual(eventQuerySchema.safeParse(input), {
    success: true,
    data: {
      name: 'Yoga',
      date: '2026-11-20',
      availableOnly: true
    }
  });
  assert.equal(input.name, ' Yoga ');
});

// Verifies optional filters, valid leap dates, and name length boundaries.
test('accepts optional event filters and valid boundaries', () => {
  for (const input of [
    {},
    { name: 'a' },
    { name: 'a'.repeat(100) },
    { date: '2028-02-29' },
    { availableOnly: false },
    { availableOnly: true }
  ]) {
    assert.equal(eventQuerySchema.safeParse(input).success, true);
  }
});

// Verifies empty, oversized, and incorrectly typed names are rejected.
test('rejects invalid event query names', () => {
  for (const name of ['', '   ', 'a'.repeat(101), 42, null, []]) {
    assert.equal(eventQuerySchema.safeParse({ name }).success, false);
  }
});

// Verifies date format, calendar validity, and type restrictions.
test('rejects invalid event query dates', () => {
  for (const date of [
    '2026-02-30',
    '2026-02-29',
    '2026-13-01',
    '2026-11-31',
    '2026-1-01',
    'invalid',
    42,
    null
  ]) {
    assert.equal(eventQuerySchema.safeParse({ date }).success, false);
  }
});

// Verifies availability requires actual booleans instead of converted values.
test('rejects non-boolean availability filters', () => {
  for (const availableOnly of ['true', 'false', '', 0, 1, null, []]) {
    assert.equal(
      eventQuerySchema.safeParse({ availableOnly }).success,
      false
    );
  }
});

// Verifies the query must be an object containing only recognized filters.
test('rejects invalid event query objects and unknown fields', () => {
  for (const input of [null, undefined, 'Yoga', 42, []]) {
    assert.equal(eventQuerySchema.safeParse(input).success, false);
  }

  const result = eventQuerySchema.safeParse({
    name: 'Yoga',
    extra: true
  });

  assert.equal(result.success, false);
  assert.ok(result.error.issues.some(
    (issue) => issue.code === 'unrecognized_keys'
  ));
});
