import test from 'node:test';
import assert from 'node:assert/strict';
import { createDemoData } from '../services/demo-service.js';
import { queryEventsFromTool } from '../queries/events-tool-query.js';

// Verifies unused filters return all events without changing the input.
test('returns all events when every tool filter is null', async () => {
  const demo = await createDemoData('2026-11-17T12:00:00Z');
  const input = { name: null, date: null, availableOnly: null };
  const original = structuredClone({ input, demo });

  const result = queryEventsFromTool(input, demo);

  assert.equal(result.status, 'success');
  assert.deepEqual(result.events, demo.events);
  assert.deepEqual({ input, demo }, original);
});

// Verifies availability filtering distinguishes true from false.
test('preserves boolean availability filters', async () => {
  const demo = await createDemoData('2026-11-17T12:00:00Z');
  const input = { name: null, date: null, availableOnly: true };

  const available = queryEventsFromTool(input, demo);
  const all = queryEventsFromTool(
    { ...input, availableOnly: false },
    demo
  );

  assert.equal(available.status, 'success');
  assert.deepEqual(
    available.events.map((event) => event.id),
    ['event-001', 'event-003']
  );
  assert.equal(all.status, 'success');
  assert.deepEqual(all.events, demo.events);
});

// Verifies normalized tool filters work together in the existing query.
test('combines event tool filters', async () => {
  const demo = await createDemoData('2026-11-17T12:00:00Z');

  const result = queryEventsFromTool({
    name: ' Pilates ',
    date: '2026-11-19',
    availableOnly: true
  }, demo);

  assert.equal(result.status, 'success');
  assert.deepEqual(
    result.events.map((event) => event.id),
    ['event-003']
  );
});

// Verifies invalid arguments are rejected before accessing demo data.
test('rejects invalid tool filters before querying events', () => {
  const invalidInputs = [
    null,
    {},
    { name: null, date: null },
    { name: null, date: null, availableOnly: 'true' },
    { name: null, date: '2026-02-30', availableOnly: null },
    { name: null, date: null, availableOnly: null, extra: true }
  ];

  for (const input of invalidInputs) {
    const result = queryEventsFromTool(input, undefined);

    assert.equal(result.status, 'invalid_arguments');
    assert.ok(result.issues.length > 0);
  }
});
