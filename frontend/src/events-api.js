import { createClientError } from './client-errors.js';

const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const localDateTimePattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

// Checks the public event fields required by the read-only Events view.
function isDisplayableEvent(event) {
  return (
    typeof event?.id === 'string' &&
    event.id.trim().length > 0 &&
    typeof event.title === 'string' &&
    event.title.trim().length > 0 &&
    typeof event.localStart === 'string' &&
    localDateTimePattern.test(event.localStart) &&
    typeof event.localEnd === 'string' &&
    localDateTimePattern.test(event.localEnd) &&
    typeof event.timeZone === 'string' &&
    event.timeZone.trim().length > 0 &&
    Number.isSafeInteger(event.capacity) &&
    event.capacity >= 0 &&
    Number.isSafeInteger(event.availableSpots) &&
    event.availableSpots >= 0 &&
    event.availableSpots <= event.capacity
  );
}

// Loads generated events and availability from the backend without calling the model.
export async function getEvents({ signal } = {}, fetchImpl = fetch) {
  let response;

  try {
    response = await fetchImpl('/api/events', {
      method: 'GET',
      cache: 'no-store',
      signal
    });
  } catch (error) {
    if (error.name === 'AbortError') {
      throw error;
    }

    throw createClientError('events_load_failed');
  }

  if (!response.ok) {
    throw createClientError('events_load_failed');
  }

  let payload;

  try {
    payload = await response.json();
  } catch {
    throw createClientError('invalid_events');
  }

  if (
    typeof payload?.baseDate !== 'string' ||
    !datePattern.test(payload.baseDate) ||
    typeof payload.timeZone !== 'string' ||
    payload.timeZone.trim().length === 0 ||
    !Array.isArray(payload.events) ||
    !payload.events.every(isDisplayableEvent)
  ) {
    throw createClientError('invalid_events');
  }

  return {
    baseDate: payload.baseDate,
    timeZone: payload.timeZone,
    events: payload.events
  };
}
