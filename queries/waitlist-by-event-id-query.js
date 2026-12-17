import { waitlistEventIdQuerySchema } from '../validation/waitlist-event-id-query-schema.js';
import { getWaitlistEntries } from '../repositories/waitlist-repository.js';
import { getEventWaitlist } from '../services/waitlist-service.js';

// Returns a promise resolving to an event's waitlist, not_found, or argument errors.
export async function queryWaitlistByEventId(input, demo) {
  const validation = waitlistEventIdQuerySchema.safeParse(input);

  if (!validation.success) {
    return {
      status: 'invalid_arguments',
      issues: validation.error.issues.map(({ path, message }) => ({
        path,
        message
      }))
    };
  }

  const { eventId } = validation.data;
  const event = demo.events.find((event) => event.id === eventId);

  if (!event) {
    return {
      status: 'not_found',
      eventId
    };
  }

  const entries = await getWaitlistEntries();

  return {
    status: 'found',
    event,
    ...getEventWaitlist(eventId, entries)
  };
}
