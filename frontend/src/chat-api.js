import { createClientError } from './client-errors.js';

// Deletes the current backend session and resolves when the reset succeeds.
export async function resetChatSession(fetchImpl = fetch) {
  let response;

  try {
    response = await fetchImpl('/api/chat', {
      method: 'DELETE',
      credentials: 'same-origin'
    });
  } catch {
    throw createClientError('reset_connection_failed');
  }

  if (response.status !== 204) {
    throw createClientError('reset_failed', response);
  }
}

// Sends one validated message and returns the public assistant response.
export async function sendChatMessage(message, fetchImpl = fetch) {
  if (
    typeof message !== 'string' ||
    message.trim().length === 0 ||
    message.trim().length > 1000
  ) {
    throw createClientError('invalid_message');
  }

  let response;

  try {
    response = await fetchImpl('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ message: message.trim() })
    });
  } catch {
    throw createClientError('chat_connection_failed');
  }

  if (!response.ok) {
    const codes = {
      400: 'invalid_message',
      409: 'conversation_conflict',
      413: 'message_too_large',
      422: 'processing_limit',
      429: 'rate_limit',
      503: 'service_busy'
    };

    throw createClientError(
      codes[response.status] ?? 'request_failed',
      response
    );
  }

  let payload;

  try {
    payload = await response.json();
  } catch {
    throw createClientError('invalid_response', response);
  }

  if (
    typeof payload?.reply !== 'string' ||
    payload.reply.trim().length === 0 ||
    !Array.isArray(payload.tools)
  ) {
    throw createClientError('invalid_response', response);
  }

  return { reply: payload.reply, tools: payload.tools };
}
