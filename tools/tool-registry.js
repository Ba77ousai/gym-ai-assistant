import { queryEvents } from '../queries/events-query.js';
import { queryUpcomingBookingsByName } from '../queries/upcoming-bookings-by-name-query.js';
import { queryUpcomingBookingsById } from '../queries/upcoming-bookings-by-id-query.js';
import { queryWaitlistBySchedule } from '../queries/waitlist-by-schedule-query.js';
import { queryWaitlistByEventId } from '../queries/waitlist-by-event-id-query.js';

const toolHandlers = new Map([
  [
    'search_events',
    (input, context) => queryEvents(input, context.demo)
  ],
  [
    'get_upcoming_bookings_by_name',
    (input, context) => queryUpcomingBookingsByName(
      input, context.demo.events, context.instant
    )
  ],
  [
    'get_upcoming_bookings_by_id',
    (input, context) => queryUpcomingBookingsById(
      input, context.demo.events, context.instant
    )
  ],
  [
    'get_waitlist_by_schedule',
    (input, context) => queryWaitlistBySchedule(input, context.demo)
  ],
  [
    'get_waitlist_by_event_id',
    (input, context) => queryWaitlistByEventId(input, context.demo)
  ]
]);

// Executes a registered query and returns its result, or rejects an unknown tool name.
export async function executeTool(name, input, context) {
  const handler = toolHandlers.get(name);

  if (!handler) {
    return {
      status: 'unknown_tool',
      toolName: name
    };
  }

  return handler(input, context);
}
