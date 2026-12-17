import { customerNameQuerySchema } from '../validation/customer-name-query-schema.js';
import { getUpcomingCustomerBookingsByName } from '../services/booking-service.js';

// Returns a promise resolving to validated query results or structured argument errors.
export async function queryUpcomingBookingsByName(input, events, instant) {
  const validation = customerNameQuerySchema.safeParse(input);

  if (!validation.success) {
    return {
      status: 'invalid_arguments',
      issues: validation.error.issues.map(({ path, message }) => ({
        path,
        message
      }))
    };
  }

  return getUpcomingCustomerBookingsByName(
    validation.data.name,
    events,
    instant
  );
}
