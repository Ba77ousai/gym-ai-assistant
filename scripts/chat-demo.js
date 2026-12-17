import { readOpenAIConfig } from '../config/openai-config.js';
import { createOpenAIClient } from '../integrations/openai-client.js';
import { createDemoData } from '../services/demo-service.js';
import { runAssistantTurn } from '../integrations/assistant-turn.js';

// Runs one CLI conversation turn and prints its final text and tool-result count.
async function main() {
  const message = process.argv.slice(2).join(' ').trim();

  if (message.length === 0 || message.length > 1000) {
    console.error('Provide a message between 1 and 1000 characters.');
    process.exitCode = 1;
    return;
  }

  const config = readOpenAIConfig();
  const client = createOpenAIClient(config.apiKey);
  const instant = Temporal.Now.instant();
  const demo = await createDemoData(instant);

  const result = await runAssistantTurn(
    client,
    config.model,
    [{ role: 'user', content: message }],
    { demo, instant }
  );

  if (result.status !== 'success') {
    console.error('Assistant stopped:', result.status, result.reason ?? '');
    process.exitCode = 1;
    return;
  }

  console.log(result.text);
  console.log(
    'Function call results:',
    result.history.filter((item) => item.type === 'function_call_output').length
  );
}

main().catch((error) => {
  console.error('Demo failed. Check configuration, connectivity, and model access.');

  if (typeof error.status === 'number') {
    console.error('Provider HTTP status:', error.status);
  }

  process.exitCode = 1;
});
