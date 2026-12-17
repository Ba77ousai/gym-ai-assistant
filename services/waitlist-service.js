import { getWaitlistEntries } from '../repositories/waitlist-repository.js';
import {
  getEvents,
  resolveEventByDateAndTime
} from './event-service.js';

// Returns the event's waitlist count and ordered entries with calculated positions.
export function getEventWaitlist(eventId, entries) {
  if (typeof eventId !== 'string' || eventId.trim().length === 0) {
    throw new Error('Event ID must be a non-empty string.');
  }

  const normalizedEventId = eventId.trim();

  const eventEntries = entries
    .filter((entry) => entry.eventId === normalizedEventId)
    .sort((first, second) => first.order - second.order);

  return {
    count: eventEntries.length,
    entries: eventEntries.map((entry, index) => ({
      id: entry.id,
      customerId: entry.customerId,
      position: index + 1
    }))
  };
}

// Returns a promise resolving to event details and its waitlist, or a not-found result.
export async function getEventWaitlistDetails(eventId, baseDate) {
  const entries = await getWaitlistEntries();
  const waitlist = getEventWaitlist(eventId, entries);
  const normalizedEventId = eventId.trim();
  const events = await getEvents(baseDate);
  const event = events.find((event) => event.id === normalizedEventId);

  if (!event) {
    return {
      status: 'not_found',
      eventId: normalizedEventId
    };
  }

  return {
    status: 'found',
    event,
    ...waitlist
  };
}

// Returns a promise resolving to an event's waitlist, ambiguity candidates, or not_found.
export async function getEventWaitlistByDateAndTime(
  events,
  date,
  time,
  timeZone = 'America/Asuncion'
) {
  const result = resolveEventByDateAndTime(events, date, time, timeZone);

  if (result.status !== 'found') {
    return result;
  }

  const entries = await getWaitlistEntries();

  return {
    ...result,
    ...getEventWaitlist(result.event.id, entries)
  };
}
