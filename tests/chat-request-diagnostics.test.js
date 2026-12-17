import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { createChatRequestDiagnostics } from '../services/chat-request-diagnostics.js';
import { ChatConsumptionLimitError } from '../services/chat-consumption-limits.js';

// Verifies reported usage is summed and snapshots contain independent data.
test('aggregates reported request usage without retaining private data', async () => {
  const diagnostics = createChatRequestDiagnostics();
  const create = mock.fn(async () => ({
    privateContent: 'Private response',
    usage: {
      input_tokens: 100,
      output_tokens: 10,
      total_tokens: 110,
      input_tokens_details: { cached_tokens: 20 }
    }
  }));
  const client = diagnostics.wrapClient({ responses: { create } });

  await client.responses.create({ privatePrompt: 'Private prompt' });
  await client.responses.create({});
  diagnostics.recordTool('search_events');

  const expected = {
    modelRequests: 2,
    toolNames: ['search_events'],
    usage: {
      inputTokens: 200,
      outputTokens: 20,
      totalTokens: 220,
      cachedInputTokens: 40
    }
  };

  assert.deepEqual(diagnostics.snapshot(), expected);

  const copy = diagnostics.snapshot();
  copy.toolNames.push('Changed');
  copy.usage.inputTokens = 999;

  assert.deepEqual(diagnostics.snapshot(), expected);
});

// Verifies absent or invalid token fields are represented as unknown totals.
test('reports incomplete token usage as unknown', async () => {
  const diagnostics = createChatRequestDiagnostics();
  const responses = [
    {
      usage: {
        input_tokens: -1,
        output_tokens: 5,
        total_tokens: 15
      }
    },
    {}
  ];
  const client = diagnostics.wrapClient({
    responses: { create: async () => responses.shift() }
  });

  await client.responses.create({});

  assert.deepEqual(diagnostics.snapshot().usage, {
    inputTokens: null,
    outputTokens: 5,
    totalTokens: 15,
    cachedInputTokens: null
  });

  await client.responses.create({});

  assert.deepEqual(diagnostics.snapshot(), {
    modelRequests: 2,
    toolNames: [],
    usage: {
      inputTokens: null,
      outputTokens: null,
      totalTokens: null,
      cachedInputTokens: null
    }
  });
});

// Verifies local quota rejections are excluded while provider failures are counted.
test('distinguishes local rejections from provider attempts', async () => {
  const diagnostics = createChatRequestDiagnostics();
  const localError = new ChatConsumptionLimitError('Local limit', 60);
  const providerError = new Error('Private provider failure');
  const errors = [localError, providerError];
  const client = diagnostics.wrapClient({
    responses: {
      create: async () => { throw errors.shift(); }
    }
  });

  await assert.rejects(
    () => client.responses.create({}),
    (error) => error === localError
  );

  assert.deepEqual(diagnostics.snapshot(), {
    modelRequests: 0,
    toolNames: [],
    usage: {
      inputTokens: 0,
      outputTokens: 0,
      totalTokens: 0,
      cachedInputTokens: 0
    }
  });

  await assert.rejects(
    () => client.responses.create({}),
    (error) => error === providerError
  );

  assert.equal(diagnostics.snapshot().modelRequests, 1);
  assert.equal(diagnostics.snapshot().usage.totalTokens, null);
});
