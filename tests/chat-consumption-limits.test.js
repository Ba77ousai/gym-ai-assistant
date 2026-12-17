import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { readChatLimitConfig } from '../config/chat-limit-config.js';
import {
  ChatConsumptionLimitError,
  createChatConsumptionLimits
} from '../services/chat-consumption-limits.js';

// Verifies defaults, explicit values, and rejection of invalid configuration.
test('validates chat consumption configuration', () => {
  assert.deepEqual(readChatLimitConfig({}), {
    messagesPerMinute: 5,
    requestsPerHour: 60
  });
  assert.deepEqual(readChatLimitConfig({
    CHAT_MESSAGES_PER_MINUTE: '2',
    OPENAI_REQUESTS_PER_HOUR: '10'
  }), {
    messagesPerMinute: 2,
    requestsPerHour: 10
  });

  for (const name of [
    'CHAT_MESSAGES_PER_MINUTE',
    'OPENAI_REQUESTS_PER_HOUR'
  ]) {
    for (const value of ['', '0', '-1', '1.5', 'invalid', 'Infinity']) {
      assert.throws(
        () => readChatLimitConfig({ [name]: value }),
        /must be a positive safe integer/
      );
    }
  }
});

// Verifies IP independence, retry intervals, and fixed-window expiration.
test('limits visitor messages without extending rejected windows', () => {
  let currentTime = 0;
  const limits = createChatConsumptionLimits({
    messagesPerMinute: 1,
    requestsPerHour: 60,
    now: () => currentTime
  });

  limits.consumeMessage('visitor-a');
  limits.consumeMessage('visitor-b');

  assert.throws(
    () => limits.consumeMessage('visitor-a'),
    (error) =>
      error instanceof ChatConsumptionLimitError &&
      error.status === 429 &&
      error.retryAfter === 60
  );

  currentTime = 59999;

  assert.throws(
    () => limits.consumeMessage('visitor-a'),
    (error) => error.retryAfter === 1
  );

  currentTime = 60000;
  assert.doesNotThrow(() => limits.consumeMessage('visitor-a'));
});

// Verifies tracked IP capacity is bounded and expired entries release space.
test('bounds tracked visitor IPs and reclaims expired capacity', () => {
  let currentTime = 0;
  const limits = createChatConsumptionLimits({
    messagesPerMinute: 1,
    requestsPerHour: 60,
    maxTrackedIps: 2,
    now: () => currentTime
  });

  limits.consumeMessage('visitor-a');
  limits.consumeMessage('visitor-b');

  assert.throws(
    () => limits.consumeMessage('visitor-c'),
    (error) =>
      error instanceof ChatConsumptionLimitError &&
      error.status === 503 &&
      error.retryAfter === 60
  );

  currentTime = 60000;
  assert.doesNotThrow(() => limits.consumeMessage('visitor-c'));
});

// Verifies failed provider attempts consume shared quota and windows expire.
test('counts model attempts globally before invoking the provider', async () => {
  let currentTime = 0;
  const failure = new Error('Simulated provider failure');
  const create = mock.fn(async () => { throw failure; });
  const limits = createChatConsumptionLimits({
    messagesPerMinute: 5,
    requestsPerHour: 2,
    now: () => currentTime
  });
  const firstClient = limits.wrapClient({ responses: { create } });
  const secondClient = limits.wrapClient({ responses: { create } });

  await assert.rejects(
    () => firstClient.responses.create({}),
    (error) => error === failure
  );
  await assert.rejects(
    () => secondClient.responses.create({}),
    (error) => error === failure
  );

  assert.throws(
    () => firstClient.responses.create({}),
    (error) =>
      error instanceof ChatConsumptionLimitError &&
      error.retryAfter === 3600
  );
  assert.equal(create.mock.callCount(), 2);

  currentTime = 3600000;

  await assert.rejects(
    () => firstClient.responses.create({}),
    (error) => error === failure
  );
  assert.equal(create.mock.callCount(), 3);
});
