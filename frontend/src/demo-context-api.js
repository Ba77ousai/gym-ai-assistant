import { createClientError } from './client-errors.js';

// Loads public temporal context from the backend without calling the model.
export async function getDemoContext({ signal } = {}, fetchImpl = fetch) {
  let response;

  try {
    response = await fetchImpl('/api/demo-context', {
      method: 'GET',
      cache: 'no-store',
      signal
    });
  } catch (error) {
    if (error.name === 'AbortError') {
      throw error;
    }

    throw createClientError('context_load_failed');
  }

  if (!response.ok) {
    throw createClientError('context_load_failed');
  }

  let payload;

  try {
    payload = await response.json();
  } catch {
    throw createClientError('invalid_context');
  }

  const datePattern = /^\d{4}-\d{2}-\d{2}$/;

  if (
    typeof payload?.currentDate !== 'string' ||
    !datePattern.test(payload.currentDate) ||
    typeof payload.baseDate !== 'string' ||
    !datePattern.test(payload.baseDate) ||
    typeof payload.timeZone !== 'string' ||
    payload.timeZone.trim().length === 0
  ) {
    throw createClientError('invalid_context');
  }

  return {
    currentDate: payload.currentDate,
    baseDate: payload.baseDate,
    timeZone: payload.timeZone
  };
}
