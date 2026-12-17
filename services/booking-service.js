import { getBookings } from '../repositories/booking-repository.js';
import {
  findCustomerById,
  resolveCustomerByName
} from './customer-service.js';

// Returns all bookings for a customer ID, including cancelled bookings.
export function getCustomerBookings(customerId, bookings) {
  if (typeof customerId !== 'string' || customerId.trim().length === 0) {
    throw new Error('Customer ID must be a non-empty string.');
  }

  const normalizedCustomerId = customerId.trim();

  return bookings.filter(
    (booking) => booking.customerId === normalizedCustomerId
  );
}

// Returns a promise resolving to the customer and their bookings, or a not-found result.
export async function getCustomerBookingDetails(customerId) {
  const customer = await findCustomerById(customerId);

  if (!customer) {
    return {
      status: 'not_found',
      customerId: customerId.trim()
    };
  }

  const bookings = await getBookings();

  return {
    status: 'found',
    customer,
    bookings: getCustomerBookings(customer.id, bookings)
  };
}

// Returns a promise resolving to booking details, ambiguity candidates, or a not-found result.
export async function getCustomerBookingsByName(name) {
  const result = await resolveCustomerByName(name);

  if (result.status !== 'found') {
    return result;
  }

  return getCustomerBookingDetails(result.customer.id);
}

// Returns bookings enriched with their events; rejects references to unknown events.
export function attachEventsToBookings(bookings, events) {
  return bookings.map((booking) => {
    const event = events.find((event) => event.id === booking.eventId);

    if (!event) {
      throw new Error('Booking references an unknown event.');
    }

    return {
      ...booking,
      event
    };
  });
}

// Returns bookings matching a supported status; rejects unsupported status values.
export function filterBookingsByStatus(bookings, status) {
  if (status !== 'confirmed' && status !== 'cancelled') {
    throw new Error('Booking status must be confirmed or cancelled.');
  }

  return bookings.filter((booking) => booking.status === status);
}

// Returns enriched bookings whose events start at or after the reference instant.
export function filterUpcomingBookings(bookings, instant) {
  const referenceInstant = Temporal.Instant.from(instant);

  return bookings.filter(
    (booking) =>
      Temporal.Instant.compare(
        booking.event.start,
        referenceInstant
      ) >= 0
  );
}

// Returns a promise resolving to the customer's upcoming confirmed bookings with event details.
export async function getUpcomingCustomerBookings(
  customerId,
  events,
  instant
) {
  const referenceInstant = Temporal.Instant.from(instant);
  const result = await getCustomerBookingDetails(customerId);

  if (result.status !== 'found') {
    return result;
  }

  const enrichedBookings = attachEventsToBookings(result.bookings, events);
  const confirmedBookings = filterBookingsByStatus(
    enrichedBookings,
    'confirmed'
  );

  return {
    ...result,
    bookings: filterUpcomingBookings(confirmedBookings, referenceInstant)
  };
}

// Returns a promise resolving to upcoming confirmed bookings, ambiguity candidates, or not_found.
export async function getUpcomingCustomerBookingsByName(
  name,
  events,
  instant
) {
  const referenceInstant = Temporal.Instant.from(instant);
  const result = await resolveCustomerByName(name);

  if (result.status !== 'found') {
    return result;
  }

  return getUpcomingCustomerBookings(
    result.customer.id,
    events,
    referenceInstant
  );
}
