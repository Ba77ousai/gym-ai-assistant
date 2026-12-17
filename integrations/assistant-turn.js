import { toResponseInputItems } from 'openai/lib/responses/ResponseInputItems';
import { requestAssistantResponse } from './assistant-response.js';
import { executeFunctionCall } from '../tools/function-call-executor.js';

const turnLimits = Object.freeze({
  maxRequests: 4,
  maxToolCalls: 3,
  maxContextItems: 40,
  maxContextCharacters: 30000
});

// Returns a context-limit result, or null when the input fits within the limits.
export function checkAssistantContextLimits(input) {
  if (input.length > turnLimits.maxContextItems) {
    return {
      status: 'limit_exceeded',
      reason: 'context_items'
    };
  }

  if (JSON.stringify(input).length > turnLimits.maxContextCharacters) {
    return {
      status: 'limit_exceeded',
      reason: 'context_characters'
    };
  }

  return null;
}

// Runs a bounded assistant turn and returns final text with internal history or a stop result.
export async function runAssistantTurn(client, model, input, context) {
  const history = toResponseInputItems(input);
  let processedToolCalls = 0;

  for (
    let requestIndex = 0;
    requestIndex < turnLimits.maxRequests;
    requestIndex++
  ) {
    const contextLimit = checkAssistantContextLimits(history);

    if (contextLimit) {
      return contextLimit;
    }

    const response = await requestAssistantResponse(
      client, model, [...history], context
    );

    if (response.status !== 'completed') {
      return {
        status: 'response_not_completed',
        reason: response.status
      };
    }

    const responseItems = toResponseInputItems(response.output);
    const calls = responseItems.filter(
      (item) => item.type === 'function_call'
    );

    if (calls.length === 0) {
      if (
        typeof response.output_text !== 'string' ||
        response.output_text.trim().length === 0
      ) {
        return { status: 'empty_response' };
      }

      history.push(...responseItems);

      return {
        status: 'success',
        text: response.output_text,
        history
      };
    }

    if (requestIndex + 1 >= turnLimits.maxRequests) {
      return { status: 'limit_exceeded', reason: 'model_requests' };
    }

    if (processedToolCalls + calls.length > turnLimits.maxToolCalls) {
      return { status: 'limit_exceeded', reason: 'tool_calls' };
    }

    history.push(...responseItems);

    for (const call of calls) {
      const output = await executeFunctionCall(call, context);

      history.push(output);
      processedToolCalls++;
    }
  }

  return { status: 'limit_exceeded', reason: 'model_requests' };
}
