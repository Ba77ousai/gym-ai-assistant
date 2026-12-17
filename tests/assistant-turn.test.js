import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import {
  checkAssistantContextLimits,
  runAssistantTurn
} from '../integrations/assistant-turn.js';
import { createDemoData } from '../services/demo-service.js';

// Verifies small inputs pass without changing the original data.
test('accepts context within the limits without modifying it', () => {
  for (const input of [
    [],
    [{ role: 'user', content: 'Hello' }]
  ]) {
    const originalInput = structuredClone(input);

    assert.equal(checkAssistantContextLimits(input), null);
    assert.deepEqual(input, originalInput);
  }
});

// Verifies the item limit accepts 40 elements and rejects 41.
test('enforces the inclusive context item limit', () => {
  const input = Array.from(
    { length: 40 },
    () => ({ role: 'user', content: 'Hello' })
  );

  assert.equal(checkAssistantContextLimits(input), null);

  input.push({ role: 'user', content: 'Hello' });

  assert.deepEqual(checkAssistantContextLimits(input), {
    status: 'limit_exceeded',
    reason: 'context_items'
  });
});

// Verifies the serialized size limit accepts 30000 units and rejects 30001.
test('enforces the inclusive serialized context limit', () => {
  const input = [{ role: 'user', content: '' }];
  const overhead = JSON.stringify(input).length;

  input[0].content = 'a'.repeat(30000 - overhead);

  assert.equal(JSON.stringify(input).length, 30000);
  assert.equal(checkAssistantContextLimits(input), null);

  input[0].content += 'a';

  assert.equal(JSON.stringify(input).length, 30001);
  assert.deepEqual(checkAssistantContextLimits(input), {
    status: 'limit_exceeded',
    reason: 'context_characters'
  });
});

// Verifies the item limit takes precedence when both limits are exceeded.
test('reports the item limit first when both limits are exceeded', () => {
  const input = Array.from(
    { length: 41 },
    () => ({ role: 'user', content: 'a'.repeat(1000) })
  );

  assert.ok(JSON.stringify(input).length > 30000);
  assert.deepEqual(checkAssistantContextLimits(input), {
    status: 'limit_exceeded',
    reason: 'context_items'
  });
});

// Creates a completed provider response for local cycle tests.
function createFinalResponse(text) {
  return {
    status: 'completed',
    output_text: text,
    output: [{
      type: 'message',
      id: 'message-test',
      role: 'assistant',
      status: 'completed',
      content: [{ type: 'output_text', text, annotations: [] }]
    }]
  };
}

// Verifies a direct answer completes the turn without changing the original input.
test('completes a turn with a direct assistant response', async () => {
  const response = createFinalResponse('Hello.');
  const create = mock.fn(async () => response);
  const input = [{ role: 'user', content: 'Hello' }];
  const originalInput = structuredClone(input);
  const context = {
    instant: '2026-11-18T20:00:00Z',
    demo: {
      baseDate: '2026-11-17',
      timeZone: 'America/Asuncion'
    }
  };

  const result = await runAssistantTurn(
    { responses: { create } }, 'test-model', input, context
  );

  assert.deepEqual(result, {
    status: 'success',
    text: 'Hello.',
    history: [...input, ...response.output]
  });
  assert.equal(create.mock.callCount(), 1);
  assert.deepEqual(input, originalInput);
});

// Creates a booking function call for local cycle limit tests.
function createBookingCall(callId) {
  return {
    type: 'function_call',
    call_id: callId,
    name: 'get_upcoming_bookings_by_name',
    arguments: '{"name":"James Parker"}'
  };
}

// Verifies excessive initial context prevents any provider request.
test('stops before requesting a response when initial context is excessive', async () => {
  for (const [input, reason] of [
    [
      Array.from({ length: 41 }, () => ({ role: 'user', content: 'Hello' })),
      'context_items'
    ],
    [
      [{ role: 'user', content: 'a'.repeat(30000) }],
      'context_characters'
    ]
  ]) {
    const create = mock.fn();

    assert.deepEqual(
      await runAssistantTurn(
        { responses: { create } }, 'test-model', input, undefined
      ),
      { status: 'limit_exceeded', reason }
    );
    assert.equal(create.mock.callCount(), 0);
  }
});

// Verifies three tool calls can be processed before a final response.
test('accepts a batch at the tool call limit', async () => {
  const responses = [
    {
      status: 'completed',
      output: [
        createBookingCall('call-1'),
        createBookingCall('call-2'),
        createBookingCall('call-3')
      ]
    },
    createFinalResponse('Completed.')
  ];
  const create = mock.fn(async () => responses.shift());
  const context = {
    demo: await createDemoData('2026-11-17T12:00:00Z'),
    instant: '2026-11-18T20:00:00Z'
  };

  const result = await runAssistantTurn(
    { responses: { create } }, 'test-model', [], context
  );
  const continuedInput = create.mock.calls[1].arguments[0].input;

  assert.equal(result.status, 'success');
  assert.equal(create.mock.callCount(), 2);
  assert.deepEqual(
    continuedInput
      .filter((item) => item.type === 'function_call_output')
      .map((item) => item.call_id),
    ['call-1', 'call-2', 'call-3']
  );
});

// Verifies an oversized batch is rejected before any tool uses backend events.
test('rejects a batch exceeding the tool call limit', async () => {
  const create = mock.fn(async () => ({
    status: 'completed',
    output: [
      createBookingCall('call-1'),
      createBookingCall('call-2'),
      createBookingCall('call-3'),
      createBookingCall('call-4')
    ]
  }));
  const context = {
    instant: '2026-11-18T20:00:00Z',
    demo: {
      baseDate: '2026-11-17',
      timeZone: 'America/Asuncion'
    }
  };

  assert.deepEqual(
    await runAssistantTurn(
      { responses: { create } }, 'test-model', [], context
    ),
    { status: 'limit_exceeded', reason: 'tool_calls' }
  );
  assert.equal(create.mock.callCount(), 1);
});

// Verifies the fourth request cannot trigger tools requiring a fifth request.
test('stops at the model request limit before processing another call', async () => {
  let requestNumber = 0;
  const create = mock.fn(async () => {
    requestNumber++;
    const call = createBookingCall('call-' + requestNumber);

    if (requestNumber === 4) {
      call.arguments = {};
    }

    return { status: 'completed', output: [call] };
  });
  const context = {
    demo: await createDemoData('2026-11-17T12:00:00Z'),
    instant: '2026-11-18T20:00:00Z'
  };

  assert.deepEqual(
    await runAssistantTurn(
      { responses: { create } }, 'test-model', [], context
    ),
    { status: 'limit_exceeded', reason: 'model_requests' }
  );
  assert.equal(create.mock.callCount(), 4);
});

// Verifies a tool result reaches the next model request with the matching call ID.
test('continues a turn after executing an offered tool', async () => {
  const call = {
    type: 'function_call',
    id: 'function-item-test',
    call_id: 'call-test',
    name: 'get_upcoming_bookings_by_name',
    arguments: '{"name":"James Parker"}',
    status: 'completed',
    parsed_arguments: { name: 'James Parker' }
  };
  const finalResponse = createFinalResponse('James has a Yoga booking.');
  const responses = [
    { status: 'completed', output: [call], output_text: '' },
    finalResponse
  ];
  const create = mock.fn(async () => responses.shift());
  const input = [{
    role: 'user',
    content: 'What are the next bookings for James Parker?'
  }];
  const originalInput = structuredClone(input);
  const context = {
    demo: await createDemoData('2026-11-17T12:00:00Z'),
    instant: '2026-11-18T20:00:00Z'
  };

  const result = await runAssistantTurn(
    { responses: { create } }, 'test-model', input, context
  );

  assert.equal(create.mock.callCount(), 2);
  assert.deepEqual(create.mock.calls[0].arguments[0].input, originalInput);

  const continuedInput = create.mock.calls[1].arguments[0].input;
  assert.equal(continuedInput.length, 3);
  assert.equal(continuedInput[1].call_id, 'call-test');
  assert.equal(Object.hasOwn(continuedInput[1], 'parsed_arguments'), false);
  assert.equal(continuedInput[2].type, 'function_call_output');
  assert.equal(continuedInput[2].call_id, 'call-test');

  const toolResult = JSON.parse(continuedInput[2].output);
  assert.equal(toolResult.status, 'found');
  assert.equal(toolResult.customer.id, 'customer-004');
  assert.equal(toolResult.bookings[0].id, 'booking-004');

  assert.equal(result.status, 'success');
  assert.equal(result.text, finalResponse.output_text);
  assert.deepEqual(result.history, [
    ...continuedInput,
    ...finalResponse.output
  ]);
  assert.deepEqual(input, originalInput);
});

// Verifies context growth prevents another provider request.
test('stops when context exceeds its limits after a tool result', async () => {
  const context = {
    demo: await createDemoData('2026-11-17T12:00:00Z'),
    instant: '2026-11-18T20:00:00Z'
  };

  for (const [input, reason] of [
    [
      Array.from({ length: 39 }, () => ({ role: 'user', content: 'Hello' })),
      'context_items'
    ],
    [
      [{ role: 'user', content: 'a'.repeat(29900) }],
      'context_characters'
    ]
  ]) {
    const create = mock.fn(async () => ({
      status: 'completed',
      output: [createBookingCall('call-context')]
    }));

    assert.deepEqual(
      await runAssistantTurn(
        { responses: { create } }, 'test-model', input, context
      ),
      { status: 'limit_exceeded', reason }
    );
    assert.equal(create.mock.callCount(), 1);
  }
});

// Verifies the tool budget is accumulated across successive responses.
test('rejects a batch exceeding the remaining tool budget', async () => {
  const extraCalls = ['call-2', 'call-3', 'call-4'].map((id) => ({
    ...createBookingCall(id),
    arguments: {}
  }));
  const responses = [
    { status: 'completed', output: [createBookingCall('call-1')] },
    { status: 'completed', output: extraCalls }
  ];
  const create = mock.fn(async () => responses.shift());
  const context = {
    demo: await createDemoData('2026-11-17T12:00:00Z'),
    instant: '2026-11-18T20:00:00Z'
  };

  assert.deepEqual(
    await runAssistantTurn(
      { responses: { create } }, 'test-model', [], context
    ),
    { status: 'limit_exceeded', reason: 'tool_calls' }
  );
  assert.equal(create.mock.callCount(), 2);
});

// Verifies incomplete or failed responses cannot trigger partial tool calls.
test('stops before processing calls from unfinished responses', async () => {
  for (const status of ['incomplete', 'failed', 'cancelled']) {
    const create = mock.fn(async () => ({
      status,
      output_text: 'Partial text.',
      output: [{ ...createBookingCall('call-partial'), arguments: {} }]
    }));
    const context = {
      instant: '2026-11-18T20:00:00Z',
      demo: {
        baseDate: '2026-11-17',
        timeZone: 'America/Asuncion'
      }
    };

    assert.deepEqual(
      await runAssistantTurn(
        { responses: { create } }, 'test-model', [], context
      ),
      { status: 'response_not_completed', reason: status }
    );
    assert.equal(create.mock.callCount(), 1);
  }
});

// Verifies completed responses without usable text are not reported as success.
test('reports empty final responses without continuing', async () => {
  for (const text of ['', '   ', undefined]) {
    const create = mock.fn(async () => createFinalResponse(text));
    const context = {
      instant: '2026-11-18T20:00:00Z',
      demo: {
        baseDate: '2026-11-17',
        timeZone: 'America/Asuncion'
      }
    };

    assert.deepEqual(
      await runAssistantTurn(
        { responses: { create } }, 'test-model', [], context
      ),
      { status: 'empty_response' }
    );
    assert.equal(create.mock.callCount(), 1);
  }
});

// Verifies provider and tool failures propagate without further requests.
test('propagates provider and tool failures from the cycle', async () => {
  const context = {
    instant: '2026-11-18T20:00:00Z',
    demo: {
      baseDate: '2026-11-17',
      timeZone: 'America/Asuncion'
    }
  };
  const failure = new Error('Simulated provider failure.');
  const failingCreate = mock.fn(async () => {
    throw failure;
  });

  await assert.rejects(
    () => runAssistantTurn(
      { responses: { create: failingCreate } }, 'test-model', [], context
    ),
    (error) => error === failure
  );
  assert.equal(failingCreate.mock.callCount(), 1);

  const toolCreate = mock.fn(async () => ({
    status: 'completed',
    output: [createBookingCall('call-failure')]
  }));

  await assert.rejects(
    () => runAssistantTurn(
      { responses: { create: toolCreate } }, 'test-model', [], context
    ),
    TypeError
  );
  assert.equal(toolCreate.mock.callCount(), 1);
});

// Verifies a later turn can use prior ambiguity context and query the selected customer ID.
test('continues an ambiguous customer conversation across two turns', async () => {
  const clarification = createFinalResponse(
    'Hay dos clientes llamados Emma Wilson. ¿Cuál querés consultar?'
  );
  clarification.output[0].id = 'message-clarification';

  const finalResponse = createFinalResponse(
    'El cliente customer-002 no tiene próximas reservas confirmadas.'
  );
  finalResponse.output[0].id = 'message-selected';

  const responses = [
    {
      status: 'completed',
      output: [{
        ...createBookingCall('call-name'),
        arguments: '{"name":"Emma Wilson"}'
      }]
    },
    clarification,
    {
      status: 'completed',
      output: [{
        ...createBookingCall('call-id'),
        name: 'get_upcoming_bookings_by_id',
        arguments: '{"customerId":"customer-002"}'
      }]
    },
    finalResponse
  ];
  const create = mock.fn(async () => responses.shift());
  const client = { responses: { create } };
  const context = {
    demo: await createDemoData('2026-11-17T12:00:00Z'),
    instant: '2026-11-18T20:00:00Z'
  };

  const first = await runAssistantTurn(
    client,
    'test-model',
    [{ role: 'user', content: '¿Qué reservas tiene Emma Wilson?' }],
    context
  );

  assert.equal(first.status, 'success');
  assert.equal(create.mock.callCount(), 2);

  const ambiguity = JSON.parse(
    first.history.find(
      (item) => item.type === 'function_call_output'
    ).output
  );
  assert.equal(ambiguity.status, 'ambiguous');
  assert.deepEqual(
    ambiguity.candidates.map((customer) => customer.id),
    ['customer-001', 'customer-002']
  );

  const originalHistory = structuredClone(first.history);
  const continuedInput = [
    ...first.history,
    { role: 'user', content: 'El segundo, customer-002.' }
  ];
  const second = await runAssistantTurn(
    client, 'test-model', continuedInput, context
  );

  assert.equal(second.status, 'success');
  assert.equal(create.mock.callCount(), 4);
  assert.deepEqual(
    create.mock.calls[2].arguments[0].input,
    continuedInput
  );

  const selected = JSON.parse(
    second.history.find(
      (item) =>
        item.type === 'function_call_output' &&
        item.call_id === 'call-id'
    ).output
  );
  assert.deepEqual(selected, {
    status: 'found',
    customer: { id: 'customer-002', name: 'Emma Wilson' },
    bookings: []
  });
  assert.deepEqual(first.history, originalHistory);
});
