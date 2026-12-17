import test from 'node:test';
import assert from 'node:assert/strict';
import { waitlistScheduleQuerySchema } from '../validation/waitlist-schedule-query-schema.js';

// Verifies valid dates and minute-precision time boundaries are accepted.
test('accepts valid waitlist schedules', () => {
  for (const input of [
    { date: '2026-11-20', time: '18:00' },
    { date: '2028-02-29', time: '00:00' },
    { date: '2026-11-20', time: '23:59' }
  ]) {
    assert.deepEqual(waitlistScheduleQuerySchema.safeParse(input), {
      success: true,
      data: input
    });
  }
});

// Verifies both date and time remain mandatory.
test('rejects missing waitlist schedule fields', () => {
  for (const input of [
    {},
    { date: '2026-11-20' },
    { time: '18:00' },
    { date: undefined, time: '18:00' },
    { date: '2026-11-20', time: undefined }
  ]) {
    assert.equal(
      waitlistScheduleQuerySchema.safeParse(input).success,
      false
    );
  }
});

// Verifies the reused date rule rejects impossible, malformed, and non-string dates.
test('rejects invalid waitlist schedule dates', () => {
  for (const date of [
    '2026-02-30', '2026-02-29', '2026-1-01', '', null, 42
  ]) {
    assert.equal(
      waitlistScheduleQuerySchema.safeParse({
        date,
        time: '18:00'
      }).success,
      false
    );
  }
});

// Verifies times require valid HH:mm values without seconds or offsets.
test('rejects invalid waitlist schedule times', () => {
  for (const time of [
    '25:00', '24:00', '18:60', '9:00', '18:00:00',
    '18:00Z', '18:00-03:00', ' 18:00 ', '', null, 42
  ]) {
    assert.equal(
      waitlistScheduleQuerySchema.safeParse({
        date: '2026-11-20',
        time
      }).success,
      false
    );
  }
});

// Verifies callers cannot override the backend reference time zone.
test('rejects unknown waitlist schedule fields', () => {
  const result = waitlistScheduleQuerySchema.safeParse({
    date: '2026-11-20',
    time: '18:00',
    timeZone: 'UTC'
  });

  assert.equal(result.success, false);
  assert.ok(result.error.issues.some(
    (issue) => issue.code === 'unrecognized_keys'
  ));
});

// Verifies a schedule query must be an object.
test('rejects non-object waitlist schedule queries', () => {
  for (const input of [null, undefined, '18:00', 42, []]) {
    assert.equal(
      waitlistScheduleQuerySchema.safeParse(input).success,
      false
    );
  }
});
