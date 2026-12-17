import test from 'node:test';
import assert from 'node:assert/strict';
import { openaiTools } from '../tools/openai-tools.js';
import { executeTool } from '../tools/tool-registry.js';
import { createDemoData } from '../services/demo-service.js';

// Verifies the serialized tool preserves the strict customer-name argument contract.
test('serializes the customer booking tool with its expected schema', () => {
  const tools = JSON.parse(JSON.stringify(openaiTools));
  const tool = tools.find(
    (tool) => tool.name === 'get_upcoming_bookings_by_name'
  );

  assert.ok(tool);
  assert.equal(tool.type, 'function');
  assert.equal(tool.strict, true);
  assert.equal(typeof tool.description, 'string');
  assert.deepEqual(tool.parameters.required, ['name']);
  assert.equal(tool.parameters.additionalProperties, false);
  assert.deepEqual(tool.parameters.properties.name, {
    type: 'string',
    minLength: 1,
    maxLength: 100
  });
});

// Verifies the model-visible tool name dispatches to the intended registered query.
test('connects the declared booking tool to the internal registry', async () => {
  const tool = openaiTools.find(
    (tool) => tool.name === 'get_upcoming_bookings_by_name'
  );
  assert.ok(tool);

  const context = {
    demo: await createDemoData('2026-11-17T12:00:00Z'),
    instant: '2026-11-18T20:00:00Z'
  };
  const result = await executeTool(
    tool.name,
    { name: ' James Parker ' },
    context
  );

  assert.equal(result.status, 'found');
  assert.equal(result.customer.id, 'customer-004');
  assert.deepEqual(
    result.bookings.map((booking) => booking.id),
    ['booking-004']
  );
  assert.deepEqual(result.bookings[0].event, context.demo.events[1]);
});

// Verifies the serialized ID tool requires only a bounded customer identifier.
test('serializes the customer ID booking tool with its expected schema', () => {
  const tools = JSON.parse(JSON.stringify(openaiTools));
  const tool = tools.find(
    (tool) => tool.name === 'get_upcoming_bookings_by_id'
  );

  assert.ok(tool);
  assert.equal(tool.type, 'function');
  assert.equal(tool.strict, true);
  assert.equal(typeof tool.description, 'string');
  assert.deepEqual(tool.parameters.required, ['customerId']);
  assert.equal(tool.parameters.additionalProperties, false);
  assert.deepEqual(tool.parameters.properties, {
    customerId: {
      type: 'string',
      minLength: 1,
      maxLength: 100
    }
  });
});

// Verifies the serialized event tool requires all filters and permits null values.
test('serializes the event search tool with nullable required filters', () => {
  const tools = JSON.parse(JSON.stringify(openaiTools));
  const tool = tools.find((tool) => tool.name === 'search_events');

  assert.ok(tool);
  assert.equal(tool.type, 'function');
  assert.equal(tool.strict, true);
  assert.equal(tool.parameters.additionalProperties, false);
  assert.deepEqual(
    tool.parameters.required,
    ['name', 'date', 'availableOnly']
  );
  assert.deepEqual(
    Object.keys(tool.parameters.properties),
    ['name', 'date', 'availableOnly']
  );

  for (const field of ['name', 'date']) {
    const alternatives = tool.parameters.properties[field].anyOf;

    assert.ok(Array.isArray(alternatives));
    assert.equal(alternatives.length, 2);
    assert.ok(alternatives.some((schema) => schema.type === 'string'));
    assert.ok(alternatives.some((schema) => schema.type === 'null'));
  }

  assert.deepEqual(
    tool.parameters.properties.availableOnly.type,
    ['boolean', 'null']
  );
});

// Verifies the serialized waitlist tool requires only date and time strings.
test('serializes the waitlist schedule tool with required filters', () => {
  const tools = JSON.parse(JSON.stringify(openaiTools));
  const tool = tools.find(
    (tool) => tool.name === 'get_waitlist_by_schedule'
  );

  assert.ok(tool);
  assert.equal(tool.type, 'function');
  assert.equal(tool.strict, true);
  assert.equal(tool.parameters.additionalProperties, false);
  assert.deepEqual(tool.parameters.required, ['date', 'time']);
  assert.deepEqual(
    Object.keys(tool.parameters.properties),
    ['date', 'time']
  );

  const { date, time } = tool.parameters.properties;

  assert.equal(date.type, 'string');
  assert.equal(date.format, 'date');
  assert.equal(time.type, 'string');
  assert.equal(typeof time.pattern, 'string');

  const timePattern = new RegExp(time.pattern);

  assert.equal(timePattern.test('18:00'), true);
  assert.equal(timePattern.test('18:00:00'), false);
  assert.equal(timePattern.test('25:00'), false);
});

// Verifies the serialized waitlist ID tool requires one bounded event identifier.
test('serializes the waitlist event ID tool with its expected schema', () => {
  const tools = JSON.parse(JSON.stringify(openaiTools));
  const tool = tools.find(
    (tool) => tool.name === 'get_waitlist_by_event_id'
  );

  assert.ok(tool);
  assert.equal(tool.type, 'function');
  assert.equal(tool.strict, true);
  assert.deepEqual(tool.parameters.required, ['eventId']);
  assert.equal(tool.parameters.additionalProperties, false);
  assert.deepEqual(tool.parameters.properties, {
    eventId: {
      type: 'string',
      minLength: 1,
      maxLength: 100
    }
  });
});
