import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { requestAssistantResponse } from '../integrations/assistant-response.js';
import { openaiTools } from '../tools/openai-tools.js';

// Verifies request settings, temporal context, and provider response forwarding.
test('builds an assistant request using backend context', async () => {
  const expectedResponse = {
    id: 'response-test',
    status: 'completed',
    output: []
  };
  const create = mock.fn(async () => expectedResponse);
  const client = { responses: { create } };
  const input = [
    {
      role: 'user',
      content: 'What are the next bookings for James Parker?'
    }
  ];
  const context = {
    instant: '2026-11-18T01:00:00Z',
    demo: {
      baseDate: '2026-11-16',
      timeZone: 'America/Asuncion'
    }
  };

  const result = await requestAssistantResponse(
    client, 'test-model', input, context
  );
  const request = create.mock.calls[0].arguments[0];

  assert.strictEqual(result, expectedResponse);
  assert.equal(create.mock.callCount(), 1);
  assert.equal(request.model, 'test-model');
  assert.strictEqual(request.input, input);
  assert.strictEqual(request.tools, openaiTools);
  assert.equal(request.max_output_tokens, 1024);
  assert.equal(request.parallel_tool_calls, false);
  assert.equal(request.store, false);
  assert.ok(request.instructions.includes('Spanish or English'));
  assert.ok(request.instructions.includes(
    'use localStart and localEnd in the event timeZone'
  ));
  assert.ok(request.instructions.includes(
    'Do not present them as local event times.'
  ));
  assert.ok(request.instructions.includes('Current date: 2026-11-17.'));
  assert.ok(request.instructions.includes('Demo base date: 2026-11-16.'));
  assert.ok(request.instructions.includes(
    'Reference time zone: America/Asuncion.'
  ));
});

// Verifies provider failures are propagated without fabricated responses or extra calls.
test('propagates assistant request failures', async () => {
  const failure = new Error('Simulated provider failure.');
  const create = mock.fn(async () => {
    throw failure;
  });
  const context = {
    instant: '2026-11-18T12:00:00Z',
    demo: {
      baseDate: '2026-11-17',
      timeZone: 'America/Asuncion'
    }
  };

  await assert.rejects(
    () => requestAssistantResponse(
      { responses: { create } }, 'test-model', [], context
    ),
    (error) => error === failure
  );
  assert.equal(create.mock.callCount(), 1);
});

// Verifies an invalid backend instant prevents a provider request.
test('rejects invalid temporal context before requesting a response', async () => {
  const create = mock.fn();
  const context = {
    instant: 'invalid',
    demo: {
      baseDate: '2026-11-17',
      timeZone: 'America/Asuncion'
    }
  };

  await assert.rejects(
    () => requestAssistantResponse(
      { responses: { create } }, 'test-model', [], context
    ),
    RangeError
  );
  assert.equal(create.mock.callCount(), 0);
});
