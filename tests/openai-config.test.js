import test from 'node:test';
import assert from 'node:assert/strict';
import { readOpenAIConfig } from '../config/openai-config.js';

// Verifies configuration is normalized without changing the supplied environment.
test('reads valid OpenAI configuration without modifying the environment', () => {
  const env = {
    OPENAI_API_KEY: ' fake-api-key ',
    OPENAI_MODEL: ' test-model ',
    OTHER_SETTING: 'preserved'
  };
  const originalEnv = structuredClone(env);

  assert.deepEqual(readOpenAIConfig(env), {
    apiKey: 'fake-api-key',
    model: 'test-model'
  });
  assert.deepEqual(env, originalEnv);
});

// Verifies missing, empty, incorrectly typed, and placeholder keys are rejected.
test('rejects invalid or placeholder OpenAI API keys', () => {
  for (const apiKey of [
    undefined,
    null,
    42,
    '',
    '   ',
    'replace-with-your-api-key',
    ' replace-with-your-api-key '
  ]) {
    assert.throws(
      () => readOpenAIConfig({
        OPENAI_API_KEY: apiKey,
        OPENAI_MODEL: 'test-model'
      }),
      { message: 'Configure OPENAI_API_KEY with a non-placeholder value.' }
    );
  }
});

// Verifies a model must be explicitly supplied as non-empty text.
test('rejects missing or invalid OpenAI model settings', () => {
  for (const model of [undefined, null, 42, '', '   ']) {
    assert.throws(
      () => readOpenAIConfig({
        OPENAI_API_KEY: 'fake-api-key',
        OPENAI_MODEL: model
      }),
      { message: 'Configure OPENAI_MODEL with a non-empty model ID.' }
    );
  }
});
