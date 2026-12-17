// Returns validated API credentials and model settings from the supplied environment.
export function readOpenAIConfig(env = process.env) {
  const apiKey = env.OPENAI_API_KEY;
  const model = env.OPENAI_MODEL;

  if (
    typeof apiKey !== 'string' ||
    apiKey.trim().length === 0 ||
    apiKey.trim() === 'replace-with-your-api-key'
  ) {
    throw new Error('Configure OPENAI_API_KEY with a non-placeholder value.');
  }

  if (typeof model !== 'string' || model.trim().length === 0) {
    throw new Error('Configure OPENAI_MODEL with a non-empty model ID.');
  }

  return {
    apiKey: apiKey.trim(),
    model: model.trim()
  };
}
