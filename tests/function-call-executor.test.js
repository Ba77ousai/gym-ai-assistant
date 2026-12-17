import test from 'node:test';
import assert from 'node:assert/strict';
import { ZodError } from 'zod';
import { executeFunctionCall } from '../tools/function-call-executor.js';
import { createDemoData } from '../services/demo-service.js';

const context = {
  demo: await createDemoData('2026-11-17T12:00:00Z'),
  instant: '2026-11-18T20:00:00Z'
};

const call = {
  type: 'function_call',
  call_id: 'call-test-001',
  name: 'get_upcoming_bookings_by_name',
  arguments: '{"name":"James Parker"}'
};

// Verifies execution returns serialized data associated with the original call ID.
test('executes an offered call and links its result', async () => {
  const originalCall = structuredClone(call);
  const output = await executeFunctionCall(call, context);
  const result = JSON.parse(output.output);

  assert.equal(output.type, 'function_call_output');
  assert.equal(output.call_id, call.call_id);
  assert.equal(result.status, 'found');
  assert.equal(result.customer.id, 'customer-004');
  assert.equal(result.bookings.length, 1);
  assert.equal(result.bookings[0].id, 'booking-004');
  assert.deepEqual(result.bookings[0].event, context.demo.events[1]);
  assert.deepEqual(call, originalCall);
});

// Verifies ambiguous results retain all candidates without selecting a customer.
test('preserves ambiguity in serialized tool results', async () => {
  const output = await executeFunctionCall({
    ...call,
    arguments: '{"name":"Emma Wilson"}'
  }, context);
  const result = JSON.parse(output.output);

  assert.equal(output.call_id, call.call_id);
  assert.equal(result.status, 'ambiguous');
  assert.deepEqual(
    result.candidates.map((customer) => customer.id),
    ['customer-001', 'customer-002']
  );
  assert.equal(Object.hasOwn(result, 'customer'), false);
});

// Verifies even internally registered tools cannot run unless offered to the model.
test('rejects tools that were not offered to the model', async () => {
  for (const name of [
    'unknown',
    'constructor'
  ]) {
    const output = await executeFunctionCall({
      ...call,
      name,
      arguments: 'invalid JSON'
    }, undefined);

    assert.deepEqual(output, {
      type: 'function_call_output',
      call_id: call.call_id,
      output: JSON.stringify({ status: 'unknown_tool', toolName: name })
    });
  }
});

// Verifies JSON parsing and business argument errors retain the call association.
test('returns linked errors for invalid tool arguments', async () => {
  for (const raw of [
    '{"name":}',
    ' '.repeat(10001),
    'null',
    '[]',
    '{"name":42}',
    '{"name":"James Parker","events":[]}'
  ]) {
    const output = await executeFunctionCall({
      ...call,
      arguments: raw
    }, context);
    const result = JSON.parse(output.output);

    assert.equal(output.type, 'function_call_output');
    assert.equal(output.call_id, call.call_id);
    assert.equal(result.status, 'invalid_arguments');
    assert.ok(result.issues.length > 0);
  }
});

// Verifies malformed call structures fail before execution.
test('rejects malformed calls without producing tool output', async () => {
  for (const input of [
    null,
    { ...call, call_id: undefined },
    { ...call, type: 'message' },
    { ...call, arguments: {} }
  ]) {
    await assert.rejects(
      () => executeFunctionCall(input, undefined),
      ZodError
    );
  }
});

// Verifies backend failures are propagated without fabricated tool results.
test('propagates backend failures from offered tools', async () => {
  await assert.rejects(
    () => executeFunctionCall(call, { ...context, instant: 'invalid' }),
    RangeError
  );
});

// Verifies the newly offered ID tool executes with the original call association.
test('executes the offered customer booking tool by ID', async () => {
  const output = await executeFunctionCall({
    ...call,
    call_id: 'call-id-test',
    name: 'get_upcoming_bookings_by_id',
    arguments: '{"customerId":"customer-004"}'
  }, context);
  const result = JSON.parse(output.output);

  assert.equal(output.type, 'function_call_output');
  assert.equal(output.call_id, 'call-id-test');
  assert.equal(result.status, 'found');
  assert.equal(result.customer.id, 'customer-004');
  assert.deepEqual(
    result.bookings.map((booking) => booking.id),
    ['booking-004']
  );
});

// Verifies an ambiguous name can be followed by the selected customer's ID.
test('resolves customer ambiguity through offered function calls', async () => {
  const firstOutput = await executeFunctionCall({
    ...call,
    call_id: 'call-name-step',
    arguments: '{"name":"Emma Wilson"}'
  }, context);
  const ambiguous = JSON.parse(firstOutput.output);

  assert.equal(firstOutput.call_id, 'call-name-step');
  assert.equal(ambiguous.status, 'ambiguous');
  assert.deepEqual(
    ambiguous.candidates.map((customer) => customer.id),
    ['customer-001', 'customer-002']
  );

  const selectedId = ambiguous.candidates[1].id;
  const secondOutput = await executeFunctionCall({
    ...call,
    call_id: 'call-id-step',
    name: 'get_upcoming_bookings_by_id',
    arguments: JSON.stringify({ customerId: selectedId })
  }, context);

  assert.equal(secondOutput.call_id, 'call-id-step');
  assert.deepEqual(JSON.parse(secondOutput.output), {
    status: 'found',
    customer: { id: 'customer-002', name: 'Emma Wilson' },
    bookings: []
  });
});

// Verifies event searches execute with nullable filters and linked results.
test('executes offered event searches with nullable filters', async () => {
  const cases = [
    {
      input: { name: null, date: null, availableOnly: null },
      expectedIds: ['event-001', 'event-002', 'event-003']
    },
    {
      input: { name: null, date: null, availableOnly: true },
      expectedIds: ['event-001', 'event-003']
    },
    {
      input: { name: ' Yoga ', date: null, availableOnly: false },
      expectedIds: ['event-002']
    },
    {
      input: {
        name: null,
        date: '2026-11-19',
        availableOnly: true
      },
      expectedIds: ['event-003']
    },
    {
      input: { name: 'Swimming', date: null, availableOnly: null },
      expectedIds: []
    }
  ];

  for (const { input, expectedIds } of cases) {
    const output = await executeFunctionCall({
      ...call,
      name: 'search_events',
      arguments: JSON.stringify(input)
    }, context);
    const result = JSON.parse(output.output);

    assert.equal(output.type, 'function_call_output');
    assert.equal(output.call_id, call.call_id);
    assert.equal(result.status, 'success');
    assert.deepEqual(
      result.events.map((event) => event.id),
      expectedIds
    );
  }
});

// Verifies invalid model filters return linked errors before accessing data.
test('rejects invalid event search calls before accessing context', async () => {
  const invalidInputs = [
    {},
    { name: null, date: null },
    { name: null, date: null, availableOnly: 'true' },
    { name: null, date: '2026-02-30', availableOnly: null },
    { name: null, date: null, availableOnly: null, extra: true }
  ];

  for (const input of invalidInputs) {
    const output = await executeFunctionCall({
      ...call,
      name: 'search_events',
      arguments: JSON.stringify(input)
    }, { demo: undefined });
    const result = JSON.parse(output.output);

    assert.equal(output.type, 'function_call_output');
    assert.equal(output.call_id, call.call_id);
    assert.equal(result.status, 'invalid_arguments');
    assert.ok(result.issues.length > 0);
  }
});

// Verifies a unique class returns its ordered waitlist and linked call ID.
test('executes an offered waitlist query for a unique class', async () => {
  const uniqueContext = {
    ...context,
    demo: {
      ...context.demo,
      events: context.demo.events.filter(
        (event) => event.id === 'event-002'
      )
    }
  };

  const output = await executeFunctionCall({
    ...call,
    name: 'get_waitlist_by_schedule',
    arguments: '{"date":"2026-11-18","time":"18:00"}'
  }, uniqueContext);
  const result = JSON.parse(output.output);

  assert.equal(output.type, 'function_call_output');
  assert.equal(output.call_id, call.call_id);
  assert.equal(result.status, 'found');
  assert.equal(result.event.id, 'event-002');
  assert.equal(result.count, 2);
  assert.deepEqual(result.entries, [
    { id: 'waitlist-001', customerId: 'customer-001', position: 1 },
    { id: 'waitlist-002', customerId: 'customer-002', position: 2 }
  ]);
});

// Verifies a shared schedule returns candidates without selecting a class.
test('preserves ambiguity in offered waitlist calls', async () => {
  const output = await executeFunctionCall({
    ...call,
    name: 'get_waitlist_by_schedule',
    arguments: '{"date":"2026-11-18","time":"18:00"}'
  }, context);
  const result = JSON.parse(output.output);

  assert.equal(output.call_id, call.call_id);
  assert.equal(result.status, 'ambiguous');
  assert.deepEqual(
    result.candidates.map((event) => event.id),
    ['event-001', 'event-002']
  );
  assert.equal(Object.hasOwn(result, 'entries'), false);
});

// Verifies invalid waitlist arguments are rejected before accessing context.
test('rejects invalid offered waitlist arguments', async () => {
  const invalidInputs = [
    {},
    { date: '2026-11-18' },
    { date: '2026-02-30', time: '18:00' },
    { date: '2026-11-18', time: '25:00' },
    { date: '2026-11-18', time: '18:00', extra: true }
  ];

  for (const input of invalidInputs) {
    const output = await executeFunctionCall({
      ...call,
      name: 'get_waitlist_by_schedule',
      arguments: JSON.stringify(input)
    }, { demo: undefined });
    const result = JSON.parse(output.output);

    assert.equal(output.call_id, call.call_id);
    assert.equal(result.status, 'invalid_arguments');
    assert.ok(result.issues.length > 0);
  }
});

// Verifies a selected class ID resolves an ambiguous schedule to its waitlist.
test('resolves waitlist ambiguity through offered function calls', async () => {
  const firstOutput = await executeFunctionCall({
    ...call,
    call_id: 'call-waitlist-schedule',
    name: 'get_waitlist_by_schedule',
    arguments: '{"date":"2026-11-18","time":"18:00"}'
  }, context);
  const ambiguous = JSON.parse(firstOutput.output);

  assert.equal(ambiguous.status, 'ambiguous');
  const selected = ambiguous.candidates.find(
    (event) => event.id === 'event-002'
  );
  assert.ok(selected);

  const output = await executeFunctionCall({
    ...call,
    call_id: 'call-waitlist-id',
    name: 'get_waitlist_by_event_id',
    arguments: JSON.stringify({ eventId: selected.id })
  }, context);
  const result = JSON.parse(output.output);

  assert.equal(output.type, 'function_call_output');
  assert.equal(output.call_id, 'call-waitlist-id');
  assert.equal(result.status, 'found');
  assert.equal(result.event.id, selected.id);
  assert.equal(result.count, 2);
  assert.deepEqual(result.entries, [
    { id: 'waitlist-001', customerId: 'customer-001', position: 1 },
    { id: 'waitlist-002', customerId: 'customer-002', position: 2 }
  ]);
});

// Verifies empty waitlists remain distinct from unknown class identifiers.
test('distinguishes empty and missing waitlists in offered ID calls', async () => {
  const emptyOutput = await executeFunctionCall({
    ...call,
    name: 'get_waitlist_by_event_id',
    arguments: '{"eventId":" event-001 "}'
  }, context);
  const empty = JSON.parse(emptyOutput.output);

  assert.equal(emptyOutput.call_id, call.call_id);
  assert.equal(empty.status, 'found');
  assert.equal(empty.event.id, 'event-001');
  assert.equal(empty.count, 0);
  assert.deepEqual(empty.entries, []);

  const missingOutput = await executeFunctionCall({
    ...call,
    name: 'get_waitlist_by_event_id',
    arguments: '{"eventId":"unknown-event"}'
  }, context);

  assert.equal(missingOutput.call_id, call.call_id);
  assert.deepEqual(JSON.parse(missingOutput.output), {
    status: 'not_found',
    eventId: 'unknown-event'
  });
});

// Verifies invalid event identifiers are rejected before accessing context.
test('rejects invalid offered waitlist ID arguments', async () => {
  const invalidInputs = [
    {},
    { eventId: ' ' },
    { eventId: 42 },
    { eventId: 'a'.repeat(101) },
    { eventId: 'event-002', extra: true }
  ];

  for (const input of invalidInputs) {
    const output = await executeFunctionCall({
      ...call,
      name: 'get_waitlist_by_event_id',
      arguments: JSON.stringify(input)
    }, { demo: undefined });
    const result = JSON.parse(output.output);

    assert.equal(output.call_id, call.call_id);
    assert.equal(result.status, 'invalid_arguments');
    assert.ok(result.issues.length > 0);
  }
});
