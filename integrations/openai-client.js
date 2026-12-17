import OpenAI from 'openai';

// Creates a configured OpenAI client without sending API requests.
export function createOpenAIClient(apiKey) {
  if (typeof apiKey !== 'string' || apiKey.trim().length === 0) {
    throw new Error('OPENAI_API_KEY must be a non-empty string.');
  }

  return new OpenAI({
    apiKey: apiKey.trim(),
    timeout: 15000,
    maxRetries: 0
  });
}
