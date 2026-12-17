// Reads positive integer limits from the supplied environment.
export function readChatLimitConfig(env = process.env) {
  const messagesPerMinute = Number(env.CHAT_MESSAGES_PER_MINUTE ?? 5);
  const requestsPerHour = Number(env.OPENAI_REQUESTS_PER_HOUR ?? 60);

  for (const [name, value] of [
    ['CHAT_MESSAGES_PER_MINUTE', messagesPerMinute],
    ['OPENAI_REQUESTS_PER_HOUR', requestsPerHour]
  ]) {
    if (!Number.isSafeInteger(value) || value <= 0) {
      throw new Error(`${name} must be a positive safe integer.`);
    }
  }

  return { messagesPerMinute, requestsPerHour };
}
