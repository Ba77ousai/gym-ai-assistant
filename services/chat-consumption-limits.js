// Represents a local consumption limit with an HTTP status and retry interval.
export class ChatConsumptionLimitError extends Error {
  constructor(message, retryAfter, status = 429) {
    super(message);
    this.name = 'ChatConsumptionLimitError';
    this.retryAfter = retryAfter;
    this.status = status;
  }
}

// Creates bounded in-memory counters for visitor messages and model requests.
export function createChatConsumptionLimits({
  messagesPerMinute,
  requestsPerHour,
  maxTrackedIps = 1000,
  now = Date.now
}) {
  const visitors = new Map();
  const modelRequests = new Map();

  // Consumes one attempt or throws when capacity or the window limit is reached.
  function consume(records, key, limit, windowMs, maxKeys) {
    const currentTime = now();

    for (const [recordKey, record] of records) {
      if (currentTime >= record.resetAt) {
        records.delete(recordKey);
      }
    }

    let record = records.get(key);

    if (!record) {
      if (records.size >= maxKeys) {
        const earliestReset = Math.min(
          ...Array.from(records.values(), (item) => item.resetAt)
        );

        throw new ChatConsumptionLimitError(
          'Chat request capacity reached. Try again later.',
          Math.max(1, Math.ceil((earliestReset - currentTime) / 1000)),
          503
        );
      }

      record = { count: 0, resetAt: currentTime + windowMs };
      records.set(key, record);
    }

    if (record.count >= limit) {
      throw new ChatConsumptionLimitError(
        'Request limit reached. Try again later.',
        Math.max(1, Math.ceil((record.resetAt - currentTime) / 1000))
      );
    }

    record.count++;
  }

  // Counts one validated chat message for the supplied visitor IP.
  function consumeMessage(ip) {
    consume(visitors, ip, messagesPerMinute, 60000, maxTrackedIps);
  }

  // Wraps the model request method so every provider attempt consumes global quota.
  function wrapClient(client) {
    // Checks global quota before forwarding a Responses API request.
    function createResponse(...args) {
      consume(modelRequests, 'global', requestsPerHour, 3600000, 1);
      return client.responses.create(...args);
    }

    return { responses: { create: createResponse } };
  }

  return { consumeMessage, wrapClient };
}
