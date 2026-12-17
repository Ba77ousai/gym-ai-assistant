import { zodResponsesFunction } from 'openai/helpers/zod';
import { customerNameQuerySchema } from '../validation/customer-name-query-schema.js';
import { customerIdQuerySchema } from '../validation/customer-id-query-schema.js';
import { eventToolSchema } from '../validation/event-tool-schema.js';
import { waitlistScheduleQuerySchema } from '../validation/waitlist-schedule-query-schema.js';
import { waitlistEventIdQuerySchema } from '../validation/waitlist-event-id-query-schema.js';

// Defines the model-visible tools; execution remains in the internal registry.
export const openaiTools = [
  zodResponsesFunction({
    name: 'get_upcoming_bookings_by_name',
    description: 'Find upcoming confirmed bookings by customer name. Return candidates when the name is ambiguous.',
    parameters: customerNameQuerySchema
  }),
  zodResponsesFunction({
    name: 'get_upcoming_bookings_by_id',
    description: 'Find upcoming confirmed bookings for a specific customer ID. Use the selected candidate ID after resolving an ambiguous customer name.',
    parameters: customerIdQuerySchema
  }),
  zodResponsesFunction({
    name: 'search_events',
    description: 'Search gym classes by partial name, local calendar date, and availability. Use null for unused filters. Set availableOnly to true to return only classes with available spots.',
    parameters: eventToolSchema
  }),
  zodResponsesFunction({
    name: 'get_waitlist_by_schedule',
    description: 'Find a gym class waitlist by local calendar date and time in HH:mm format, using the reference time zone. Return candidates when multiple classes share that schedule.',
    parameters: waitlistScheduleQuerySchema
  }),
  zodResponsesFunction({
    name: 'get_waitlist_by_event_id',
    description: 'Find the waitlist for a specific gym class by event ID. Use the selected candidate ID after resolving an ambiguous class schedule.',
    parameters: waitlistEventIdQuerySchema
  })
];
