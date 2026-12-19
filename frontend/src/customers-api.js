import { createClientError } from './client-errors.js';

const localDateTimePattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

// Checks the customer fields required by the read-only Customers view.
function isDisplayableCustomer(customer) {
  return (
    typeof customer?.id === 'string' &&
    customer.id.trim().length > 0 &&
    typeof customer.name === 'string' &&
    customer.name.trim().length > 0
  );
}

// Checks that a confirmed booking belongs to the selected customer and event.
function isDisplayableBooking(booking, customerId) {
  return (
    typeof booking?.id === 'string' &&
    booking.id.trim().length > 0 &&
    booking.customerId === customerId &&
    booking.status === 'confirmed' &&
    typeof booking.eventId === 'string' &&
    booking.event?.id === booking.eventId &&
    typeof booking.event.title === 'string' &&
    booking.event.title.trim().length > 0 &&
    typeof booking.event.localStart === 'string' &&
    localDateTimePattern.test(booking.event.localStart) &&
    typeof booking.event.localEnd === 'string' &&
    localDateTimePattern.test(booking.event.localEnd) &&
    typeof booking.event.timeZone === 'string' &&
    booking.event.timeZone.trim().length > 0
  );
}

// Reads a customer API response while preserving cancellation and safe error codes.
async function readCustomerData(path, options, fetchImpl) {
  let response;

  try {
    response = await fetchImpl(path, {
      method: 'GET',
      cache: 'no-store',
      signal: options.signal
    });
  } catch (error) {
    if (error.name === 'AbortError') {
      throw error;
    }

    throw createClientError(options.loadCode);
  }

  if (!response.ok) {
    const code = response.status === 404 && options.notFoundCode
      ? options.notFoundCode
      : options.loadCode;

    throw createClientError(code, response);
  }

  try {
    return await response.json();
  } catch {
    throw createClientError(options.invalidCode, response);
  }
}

// Loads fictional customer records without calling the model.
export async function getCustomers({ signal } = {}, fetchImpl = fetch) {
  const payload = await readCustomerData('/api/customers', {
    signal,
    loadCode: 'customers_load_failed',
    invalidCode: 'invalid_customers'
  }, fetchImpl);

  if (
    !Array.isArray(payload?.customers) ||
    !payload.customers.every(isDisplayableCustomer)
  ) {
    throw createClientError('invalid_customers');
  }

  return payload.customers;
}

// Loads upcoming confirmed bookings for one validated customer identifier.
export async function getCustomerBookings(
  customerId,
  { signal } = {},
  fetchImpl = fetch
) {
  if (
    typeof customerId !== 'string' ||
    customerId.trim().length === 0 ||
    customerId.trim().length > 100
  ) {
    throw createClientError('invalid_customer_id');
  }

  const id = customerId.trim();
  const payload = await readCustomerData(
    `/api/customers/${encodeURIComponent(id)}/bookings`,
    {
      signal,
      loadCode: 'bookings_load_failed',
      invalidCode: 'invalid_bookings',
      notFoundCode: 'customer_not_found'
    },
    fetchImpl
  );

  if (
    payload?.status !== 'found' ||
    !isDisplayableCustomer(payload.customer) ||
    payload.customer.id !== id ||
    !Array.isArray(payload.bookings) ||
    !payload.bookings.every((booking) => isDisplayableBooking(booking, id))
  ) {
    throw createClientError('invalid_bookings');
  }

  return payload;
}
