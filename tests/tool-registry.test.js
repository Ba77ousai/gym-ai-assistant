import test from 'node:test';
import assert from 'node:assert/strict';
import { executeTool } from '../tools/tool-registry.js';
import { createDemoData } from '../services/demo-service.js';

const context = {
  demo: await createDemoData('2026-11-17T12:00:00Z'),
  instant: '2026-11-18T20:00:00Z'
};

// Verifies event searches receive the backend demo data and preserve it.
test('dispatches event searches', async () => {
  const originalContext = structuredClone(context);
  const result = await executeTool(
    'search_events',
    { date: '2026-11-18', availableOnly: true },
    context
  );

  assert.equal(result.status, 'success');
  assert.equal(result.baseDate, context.demo.baseDate);
  assert.equal(result.timeZone, context.demo.timeZone);
  assert.deepEqual(
    result.events.map((event) => event.id),
    ['event-001']
  );
  assert.deepEqual(context, originalContext);
});

// Verifies both booking tools receive the correct arguments and reference instant.
test('dispatches upcoming booking queries by name and ID', async () => {
  for (const [name, input] of [
    ['get_upcoming_bookings_by_name', { name: 'James Parker' }],
    ['get_upcoming_bookings_by_id', { customerId: 'customer-004' }]
  ]) {
    assert.deepEqual(await executeTool(name, input, context), {
      status: 'found',
      customer: { id: 'customer-004', name: 'James Parker' },
      bookings: [
        {
          id: 'booking-004',
          customerId: 'customer-004',
          eventId: 'event-002',
          status: 'confirmed',
          event: context.demo.events[1]
        }
      ]
    });
  }
});

// Verifies waitlist tools preserve ambiguity and support clarification by event ID.
test('dispatches waitlist queries by schedule and event ID', async () => {
  const ambiguous = await executeTool(
    'get_waitlist_by_schedule',
    { date: '2026-11-18', time: '18:00' },
    context
  );

  assert.equal(ambiguous.status, 'ambiguous');
  assert.deepEqual(
    ambiguous.candidates.map((event) => event.id),
    ['event-001', 'event-002']
  );

  assert.deepEqual(
    await executeTool(
      'get_waitlist_by_event_id',
      { eventId: ambiguous.candidates[1].id },
      context
    ),
    {
      status: 'found',
      event: context.demo.events[1],
      count: 2,
      entries: [
        { id: 'waitlist-001', customerId: 'customer-001', position: 1 },
        { id: 'waitlist-002', customerId: 'customer-002', position: 2 }
      ]
    }
  );
});

// Verifies registered tools retain their argument validation.
test('returns argument errors from registered queries', async () => {
  for (const [name, input] of [
    ['search_events', { availableOnly: 'true' }],
    ['get_upcoming_bookings_by_name', {}],
    ['get_upcoming_bookings_by_id', {}],
    ['get_waitlist_by_schedule', {}],
    ['get_waitlist_by_event_id', {}]
  ]) {
    const result = await executeTool(name, input, context);

    assert.equal(result.status, 'invalid_arguments');
    assert.ok(result.issues.length > 0);
  }
});

// Verifies unregistered names cannot execute handlers or access backend context.
test('rejects unknown tool names', async () => {
  for (const name of ['unknown', 'toString', 'constructor', '__proto__']) {
    assert.deepEqual(await executeTool(name, {}, undefined), {
      status: 'unknown_tool',
      toolName: name
    });
  }
});

// Verifies internal failures remain visible to the caller.
test('propagates registered tool backend errors', async () => {
  await assert.rejects(
    () => executeTool(
      'get_upcoming_bookings_by_id',
      { customerId: 'customer-004' },
      { ...context, instant: 'invalid' }
    ),
    RangeError
  );
});
