import { ChatConsumptionLimitError } from './chat-consumption-limits.js';

// Creates isolated request metrics without retaining prompts, responses, or secrets.
export function createChatRequestDiagnostics() {
  let modelRequests = 0;
  const toolNames = [];
  const tokens = {
    inputTokens: { total: 0, reported: 0 },
    outputTokens: { total: 0, reported: 0 },
    totalTokens: { total: 0, reported: 0 },
    cachedInputTokens: { total: 0, reported: 0 }
  };

  // Records the name of a tool query that returned a supported result.
  function recordTool(name) {
    toolNames.push(name);
  }

  // Wraps model requests to count provider attempts and reported token usage.
  function wrapClient(client) {
    // Records one provider attempt while excluding local quota rejections.
    async function createResponse(...args) {
      modelRequests++;

      try {
        const response = await client.responses.create(...args);
        const usage = response.usage;
        const values = {
          inputTokens: usage?.input_tokens,
          outputTokens: usage?.output_tokens,
          totalTokens: usage?.total_tokens,
          cachedInputTokens: usage?.input_tokens_details?.cached_tokens
        };

        for (const [name, value] of Object.entries(values)) {
          if (Number.isSafeInteger(value) && value >= 0) {
            tokens[name].total += value;
            tokens[name].reported++;
          }
        }

        return response;
      } catch (error) {
        if (error instanceof ChatConsumptionLimitError) {
          modelRequests--;
        }

        throw error;
      }
    }

    return { responses: { create: createResponse } };
  }

  // Returns independent metrics, using null for incomplete token totals.
  function snapshot() {
    return {
      modelRequests,
      toolNames: [...toolNames],
      usage: Object.fromEntries(
        Object.entries(tokens).map(([name, counter]) => [
          name,
          counter.reported === modelRequests ? counter.total : null
        ])
      )
    };
  }

  return { recordTool, wrapClient, snapshot };
}
