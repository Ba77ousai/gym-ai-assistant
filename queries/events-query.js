import { eventQuerySchema } from '../validation/event-query-schema.js';
import {
  filterEventsByName,
  filterEventsByDate,
  filterAvailableEvents
} from '../services/event-service.js';

// Returns filtered events or structured argument errors using backend-provided demo data.
export function queryEvents(input, demo) {
  const validation = eventQuerySchema.safeParse(input);

  if (!validation.success) {
    return {
      status: 'invalid_arguments',
      issues: validation.error.issues.map(({ path, message }) => ({
        path,
        message
      }))
    };
  }

  const { name, date, availableOnly } = validation.data;
  let events = demo.events;

  if (name !== undefined) {
    events = filterEventsByName(events, name);
  }

  if (date !== undefined) {
    events = filterEventsByDate(events, date, demo.timeZone);
  }

  if (availableOnly === true) {
    events = filterAvailableEvents(events);
  }

  return {
    status: 'success',
    baseDate: demo.baseDate,
    timeZone: demo.timeZone,
    events
  };
}
