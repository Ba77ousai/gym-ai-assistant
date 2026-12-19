import { createClientError } from './client-errors.js';

const localDateTimePattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

// Checks the event fields required to identify the selected waitlist.
function isDisplayableEvent(event, eventId) {
  return (
    event?.id === eventId &&
    typeof event.title === 'string' &&
    event.title.trim().length > 0 &&
    typeof event.localStart === 'string' &&
    localDateTimePattern.test(event.localStart) &&
    typeof event.localEnd === 'string' &&
    localDateTimePattern.test(event.localEnd) &&
    typeof event.timeZone === 'string' &&
    event.timeZone.trim().length > 0
  );
}

// Loads an event's ordered waitlist without calling the model or recalculating positions.
export async function getWaitlist(
  eventId,
  { signal } = {},
  fetchImpl = fetch
) {
  if (
    typeof eventId !== 'string' ||
    eventId.trim().length === 0 ||
    eventId.trim().length > 100
  ) {
    throw createClientError('invalid_event_id');
  }

  const id = eventId.trim();
  let response;

  try {
    response = await fetchImpl(
      `/api/events/${encodeURIComponent(id)}/waitlist`,
      {
        method: 'GET',
        cache: 'no-store',
        signal
      }
    );
  } catch (error) {
    if (error.name === 'AbortError') {
      throw error;
    }

    throw createClientError('waitlist_load_failed');
  }

  if (!response.ok) {
    throw createClientError(
      response.status === 404 ? 'event_not_found' : 'waitlist_load_failed',
      response
    );
  }

  let payload;

  try {
    payload = await response.json();
  } catch {
    throw createClientError('invalid_waitlist');
  }

  if (
    payload?.status !== 'found' ||
    !isDisplayableEvent(payload.event, id) ||
    !Number.isSafeInteger(payload.count) ||
    payload.count < 0 ||
    !Array.isArray(payload.entries) ||
    payload.count !== payload.entries.length ||
    !payload.entries.every((entry, index) =>
      typeof entry?.id === 'string' &&
      entry.id.trim().length > 0 &&
      typeof entry.customerId === 'string' &&
      entry.customerId.trim().length > 0 &&
      entry.position === index + 1
    )
  ) {
    throw createClientError('invalid_waitlist');
  }

  return payload;
}
