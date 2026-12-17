import { functionCallSchema } from '../validation/function-call-schema.js';
import { parseToolArguments } from './tool-arguments.js';
import { executeTool } from './tool-registry.js';
import { openaiTools } from './openai-tools.js';
import { queryEventsFromTool } from '../queries/events-tool-query.js';

// Executes an offered function call and returns its JSON result linked to the call ID.
export async function executeFunctionCall(rawCall, context) {
  const call = functionCallSchema.parse(rawCall);
  const offered = openaiTools.some((tool) => tool.name === call.name);
  let result;

  if (!offered) {
    result = {
      status: 'unknown_tool',
      toolName: call.name
    };
  } else {
    const parsed = parseToolArguments(call.arguments);

    if (parsed.status !== 'success') {
      result = parsed;
    } else if (call.name === 'search_events') {
      result = context.searchEvents
        ? await context.searchEvents(parsed.input)
        : queryEventsFromTool(parsed.input, context.demo);
    } else {
      result = await executeTool(call.name, parsed.input, context);
    }
  }

  if (['success', 'found', 'ambiguous', 'not_found'].includes(result.status)) {
    context?.onToolExecuted?.(call.name);
  }

  return {
    type: 'function_call_output',
    call_id: call.call_id,
    output: JSON.stringify(result)
  };
}
