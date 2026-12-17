import { ChatConsumptionLimitError } from '../services/chat-consumption-limits.js';

// Sends a generic chat error, or delegates if the response has already started.
export function handleChatError(error, request, response, next) {
  if (response.headersSent) {
    next(error);
    return;
  }

  if (error instanceof ChatConsumptionLimitError) {
    response.set('Retry-After', String(error.retryAfter));
    response.status(error.status).json({ error: error.message });
    return;
  }

  response.status(500).json({
    error: 'The chat request could not be completed.'
  });
}
