import { customerIdQuerySchema } from '../validation/customer-id-query-schema.js';
import { getUpcomingCustomerBookings } from '../services/booking-service.js';

// Returns a promise resolving to validated ID query results or structured argument errors.
export async function queryUpcomingBookingsById(input, events, instant) {
  const validation = customerIdQuerySchema.safeParse(input);

  if (!validation.success) {
    return {
      status: 'invalid_arguments',
      issues: validation.error.issues.map(({ path, message }) => ({
        path,
        message
      }))
    };
  }

  return getUpcomingCustomerBookings(
    validation.data.customerId,
    events,
    instant
  );
}
