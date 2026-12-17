import test from 'node:test';
import assert from 'node:assert/strict';
import { eventToolSchema } from '../validation/event-tool-schema.js';

// Verifies unused filters accept null and supplied filters are validated.
test('accepts nullable event tool filters and trims names', () => {
  const unused = {
    name: null,
    date: null,
    availableOnly: null
  };

  assert.deepEqual(eventToolSchema.parse(unused), unused);
  assert.deepEqual(
    eventToolSchema.parse({
      name: ' Yoga ',
      date: '2026-11-30',
      availableOnly: false
    }),
    {
      name: 'Yoga',
      date: '2026-11-30',
      availableOnly: false
    }
  );
});

// Verifies all filter fields are required and unknown fields are rejected.
test('requires every event tool filter and rejects unknown fields', () => {
  const input = {
    name: null,
    date: null,
    availableOnly: null
  };

  for (const field of Object.keys(input)) {
    const incomplete = { ...input };
    delete incomplete[field];

    assert.equal(eventToolSchema.safeParse(incomplete).success, false);
  }

  assert.equal(
    eventToolSchema.safeParse({ ...input, extra: true }).success,
    false
  );
});

// Verifies nullable fields preserve the original filter restrictions.
test('rejects invalid event tool filter values', () => {
  const input = {
    name: null,
    date: null,
    availableOnly: null
  };
  const invalidFilters = [
    { name: ' ' },
    { name: 'a'.repeat(101) },
    { name: 123 },
    { date: '2026-02-30' },
    { date: 'tomorrow' },
    { availableOnly: 'true' }
  ];

  for (const filters of invalidFilters) {
    assert.equal(
      eventToolSchema.safeParse({ ...input, ...filters }).success,
      false
    );
  }
});
