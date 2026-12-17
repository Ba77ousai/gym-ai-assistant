import test from 'node:test';
import assert from 'node:assert/strict';
import { getReferenceDate } from '../services/time-service.js';

// Verifies the reference date changes at local midnight rather than UTC midnight.
test('calculates the reference date around midnight in Asuncion', () => {
  assert.equal(
    getReferenceDate('2026-11-18T02:59:59Z'),
    '2026-11-17'
  );
  assert.equal(
    getReferenceDate('2026-11-18T03:00:00Z'),
    '2026-11-18'
  );
});

// Verifies the caller can select a different reference time zone.
test('uses the supplied time zone for the reference date', () => {
  assert.equal(
    getReferenceDate('2026-11-18T01:00:00Z', 'UTC'),
    '2026-11-18'
  );
});

// Verifies a Temporal instant can be supplied directly.
test('accepts a Temporal instant as the reference', () => {
  const instant = Temporal.Instant.from('2026-11-18T12:00:00Z');

  assert.equal(getReferenceDate(instant), '2026-11-18');
});

// Verifies malformed instants are rejected.
test('rejects an invalid reference instant', () => {
  assert.throws(() => getReferenceDate('invalid'), RangeError);
});
