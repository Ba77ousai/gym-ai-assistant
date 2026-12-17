import assert from 'node:assert/strict';
import test from 'node:test';
import { createDemoContextHandler } from '../routes/demo-context-handler.js';

// Verifies local date boundaries, fresh clock reads, and stable fixture metadata.
test('returns current local dates while preserving the demo base date', () => {
  const demo = {
    baseDate: '2026-12-10',
    timeZone: 'America/Asuncion'
  };
  const instants = [
    Temporal.Instant.from('2026-12-12T01:00:00Z'),
    Temporal.Instant.from('2026-12-12T04:00:00Z')
  ];
  const handler = createDemoContextHandler({
    demo,
    getInstant: () => instants.shift()
  });
  const bodies = [];
  const headers = [];
  const response = {
    set(name, value) {
      headers.push([name, value]);
    },
    json(body) {
      bodies.push(body);
    }
  };

  handler({}, response);
  handler({}, response);

  assert.deepEqual(bodies, [
    {
      currentDate: '2026-12-11',
      baseDate: '2026-12-10',
      timeZone: 'America/Asuncion'
    },
    {
      currentDate: '2026-12-12',
      baseDate: '2026-12-10',
      timeZone: 'America/Asuncion'
    }
  ]);
  assert.deepEqual(headers, [
    ['Cache-Control', 'no-store'],
    ['Cache-Control', 'no-store']
  ]);
  assert.equal(instants.length, 0);
  assert.equal(demo.baseDate, '2026-12-10');
});
