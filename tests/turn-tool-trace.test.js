import test from 'node:test';
import assert from 'node:assert/strict';
import { getTurnToolTrace } from '../tools/turn-tool-trace.js';

// Creates linked function-call items for local trace tests.
function createExecution(name, args, result, callId = 'call-trace') {
  return [
    {
      type: 'function_call',
      call_id: callId,
      name,
      arguments: JSON.stringify(args)
    },
    {
      type: 'function_call_output',
      call_id: callId,
      output: JSON.stringify(result)
    }
  ];
}

// Verifies summaries include the relevant counts without exposing full records.
test('summarizes supported tool results', () => {
  const cases = [
    {
      name: 'search_events',
      args: { name: null, date: null, availableOnly: true },
      result: { status: 'success', events: [{ id: 'one' }, { id: 'two' }] },
      summary: { status: 'success', eventCount: 2 }
    },
    {
      name: 'get_upcoming_bookings_by_name',
      args: { name: 'James Parker' },
      result: { status: 'found', bookings: [{ id: 'booking-004' }] },
      summary: { status: 'found', bookingCount: 1 }
    },
    {
      name: 'get_waitlist_by_event_id',
      args: { eventId: 'event-002' },
      result: { status: 'found', count: 2, entries: [{ private: true }] },
      summary: { status: 'found', waitlistCount: 2 }
    },
    {
      name: 'get_waitlist_by_schedule',
      args: { date: '2026-12-05', time: '18:00' },
      result: { status: 'ambiguous', candidates: [{ id: 'one' }, { id: 'two' }] },
      summary: { status: 'ambiguous', candidateCount: 2 }
    },
    {
      name: 'get_upcoming_bookings_by_id',
      args: { customerId: 'unknown' },
      result: { status: 'not_found', customerId: 'unknown' },
      summary: { status: 'not_found' }
    }
  ];

  for (const { name, args, result, summary } of cases) {
    assert.deepEqual(
      getTurnToolTrace(createExecution(name, args, result), 0),
      [{
        callId: 'call-trace',
        name,
        arguments: args,
        result: summary
      }]
    );
  }
});

// Verifies earlier executions and unrelated history items are excluded.
test('includes only tool executions from the current turn', () => {
  const previous = createExecution(
    'search_events',
    { name: null, date: null, availableOnly: null },
    { status: 'success', events: [] },
    'call-old'
  );
  const input = [
    ...previous,
    { role: 'user', content: 'Continue' }
  ];
  const current = createExecution(
    'get_waitlist_by_event_id',
    { eventId: 'event-002' },
    { status: 'found', count: 2 },
    'call-new'
  );
  const history = [
    ...input,
    { type: 'reasoning', summary: [{ text: 'Private internal content' }] },
    ...current
  ];
  const original = structuredClone(history);

  assert.deepEqual(getTurnToolTrace(history, input.length), [{
    callId: 'call-new',
    name: 'get_waitlist_by_event_id',
    arguments: { eventId: 'event-002' },
    result: { status: 'found', waitlistCount: 2 }
  }]);
  assert.deepEqual(getTurnToolTrace(input, input.length), []);
  assert.deepEqual(history, original);
});

// Verifies rejected, unknown, and unexecuted calls are not reported as used tools.
test('excludes rejected and unexecuted tool calls', () => {
  const history = [
    ...createExecution(
      'search_events',
      {},
      { status: 'invalid_arguments', issues: [] },
      'call-invalid'
    ),
    ...createExecution(
      'unknown_tool',
      {},
      { status: 'unknown_tool' },
      'call-unknown'
    ),
    ...createExecution(
      'constructor',
      {},
      { status: 'found' },
      'call-unoffered'
    ),
    {
      type: 'function_call',
      call_id: 'call-without-result',
      name: 'search_events',
      arguments: '{}'
    }
  ];

  assert.deepEqual(getTurnToolTrace(history, 0), []);
});

// Verifies only declared arguments and selected result fields are published.
test('filters unexpected fields from public tool traces', () => {
  const history = createExecution(
    'get_upcoming_bookings_by_name',
    { name: 'James Parker', unexpected: 'Private argument' },
    {
      status: 'found',
      bookings: [],
      customer: { private: 'Private record' },
      internalDetails: 'Private details'
    }
  );

  assert.deepEqual(getTurnToolTrace(history, 0), [{
    callId: 'call-trace',
    name: 'get_upcoming_bookings_by_name',
    arguments: { name: 'James Parker' },
    result: { status: 'found', bookingCount: 0 }
  }]);
});
