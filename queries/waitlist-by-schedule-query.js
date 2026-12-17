import { waitlistScheduleQuerySchema } from '../validation/waitlist-schedule-query-schema.js';
import { getEventWaitlistByDateAndTime } from '../services/waitlist-service.js';

// Returns a promise resolving to a validated waitlist query or structured argument errors.
export async function queryWaitlistBySchedule(input, demo) {
  const validation = waitlistScheduleQuerySchema.safeParse(input);

  if (!validation.success) {
    return {
      status: 'invalid_arguments',
      issues: validation.error.issues.map(({ path, message }) => ({
        path,
        message
      }))
    };
  }

  return getEventWaitlistByDateAndTime(
    demo.events,
    validation.data.date,
    validation.data.time,
    demo.timeZone
  );
}
