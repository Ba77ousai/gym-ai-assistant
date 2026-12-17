import { getEventTemplates } from '../repositories/event-repository.js';
import { getBookings } from '../repositories/booking-repository.js';
import { getEventAvailability } from './availability-service.js';

// Returns an event with UTC instants and local date-times; rejects invalid intervals.
export function createEventFromTemplate(template, baseDate) {
  const eventDate = Temporal.PlainDate.from(baseDate).add({
    days: template.dayOffset
  });

  const start = eventDate.toZonedDateTime({
    timeZone: template.timeZone,
    plainTime: template.startTime
  });

  const end = eventDate.toZonedDateTime({
    timeZone: template.timeZone,
    plainTime: template.endTime
  });

  if (Temporal.ZonedDateTime.compare(end, start) <= 0) {
    throw new Error('Event end must be after its start.');
  }

  return {
    id: template.id,
    title: template.title,
    start: start.toInstant().toString(),
    end: end.toInstant().toString(),
    localStart: start.toPlainDateTime().toString({ smallestUnit: 'minute' }),
    localEnd: end.toPlainDateTime().toString({ smallestUnit: 'minute' }),
    capacity: template.capacity,
    timeZone: template.timeZone
  };
}

// Reads templates and returns a promise resolving to events generated for the same base date.
export async function getEvents(baseDate) {
  const templates = await getEventTemplates();

  // Returns a concrete event for each template.
  return templates.map((template) =>
    createEventFromTemplate(template, baseDate)
  );
}

// Returns a promise resolving to generated events with booking counts and available spots.
export async function getEventsWithAvailability(baseDate) {
  const events = await getEvents(baseDate);
  const bookings = await getBookings();

  // Returns a new event object containing its calculated availability.
  return events.map((event) => ({
    ...event,
    ...getEventAvailability(event, bookings)
  }));
}

// Returns events whose titles contain the validated name, ignoring case and outer spaces.
export function filterEventsByName(events, name) {
  if (typeof name !== 'string' || name.trim().length === 0) {
    throw new Error('Event name must be a non-empty string.');
  }

  const normalizedName = name.trim().toLowerCase();

  return events.filter(
    (event) => event.title.toLowerCase().includes(normalizedName)
  );
}

// Returns a promise resolving to generated events matching the supplied name.
export async function searchEventsByName(name, baseDate) {
  const events = await getEventsWithAvailability(baseDate);

  return filterEventsByName(events, name);
}

// Returns events starting on the requested calendar date in the reference time zone.
export function filterEventsByDate(
  events,
  date,
  timeZone = 'America/Asuncion'
) {
  const targetDate = Temporal.PlainDate.from(date);

  return events.filter((event) => {
    const eventDate = Temporal.Instant.from(event.start)
      .toZonedDateTimeISO(timeZone)
      .toPlainDate();

    return eventDate.equals(targetDate);
  });
}

// Returns a promise resolving to events with available spots on the requested local date.
export async function getAvailableEventsByDate(
  date,
  baseDate,
  timeZone = 'America/Asuncion'
) {
  const events = await getEventsWithAvailability(baseDate);
  const eventsOnDate = filterEventsByDate(events, date, timeZone);

  return filterAvailableEvents(eventsOnDate);
}

// Returns events with at least one available spot.
export function filterAvailableEvents(events) {
  return events.filter((event) => event.availableSpots > 0);
}

// Returns a unique event, ambiguity candidates, or not_found for a local date and time.
export function resolveEventByDateAndTime(
  events,
  date,
  time,
  timeZone = 'America/Asuncion'
) {
  if (typeof time !== 'string' || !/^\d{2}:\d{2}$/.test(time)) {
    throw new Error('Event time must use HH:mm format.');
  }

  const targetTime = Temporal.PlainTime.from(time);
  const eventsOnDate = filterEventsByDate(events, date, timeZone);
  const candidates = eventsOnDate.filter((event) =>
    Temporal.Instant.from(event.start)
      .toZonedDateTimeISO(timeZone)
      .toPlainTime()
      .equals(targetTime)
  );

  if (candidates.length === 0) {
    return { status: 'not_found' };
  }

  if (candidates.length > 1) {
    return { status: 'ambiguous', candidates };
  }

  return { status: 'found', event: candidates[0] };
}
