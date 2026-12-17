import { openaiTools } from './openai-tools.js';

// Returns public summaries of completed tool queries added during this turn.
export function getTurnToolTrace(history, inputLength) {
  const items = history.slice(inputLength);
  const calls = new Map(
    items
      .filter((item) => item.type === 'function_call')
      .map((item) => [item.call_id, item])
  );
  const tools = [];

  for (const item of items) {
    if (item.type !== 'function_call_output') {
      continue;
    }

    const call = calls.get(item.call_id);
    const definition = openaiTools.find(
      (tool) => tool.name === call?.name
    );

    if (!definition) {
      continue;
    }

    const result = JSON.parse(item.output);

    if (!['success', 'found', 'ambiguous', 'not_found'].includes(result.status)) {
      continue;
    }

    const args = JSON.parse(call.arguments);
    const publicArguments = Object.fromEntries(
      Object.entries(args).filter(
        ([key]) => Object.hasOwn(definition.parameters.properties, key)
      )
    );
    const summary = { status: result.status };

    for (const [field, countField] of [
      ['events', 'eventCount'],
      ['bookings', 'bookingCount'],
      ['candidates', 'candidateCount']
    ]) {
      if (Array.isArray(result[field])) {
        summary[countField] = result[field].length;
      }
    }

    if (Number.isSafeInteger(result.count) && result.count >= 0) {
      summary.waitlistCount = result.count;
    }

    tools.push({
      callId: call.call_id,
      name: call.name,
      arguments: publicArguments,
      result: summary
    });
  }

  return tools;
}
