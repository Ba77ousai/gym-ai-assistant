import { eventToolSchema } from '../validation/event-tool-schema.js';
import { queryEvents } from './events-query.js';

// Validates model filters and returns event query results with unused filters omitted.
export function queryEventsFromTool(input, demo) {
  const parsed = eventToolSchema.safeParse(input);

  if (!parsed.success) {
    return {
      status: 'invalid_arguments',
      issues: parsed.error.issues.map(({ path, message }) => ({
        path,
        message
      }))
    };
  }

  const filters = Object.fromEntries(
    Object.entries(parsed.data).filter(([, value]) => value !== null)
  );

  return queryEvents(filters, demo);
}
