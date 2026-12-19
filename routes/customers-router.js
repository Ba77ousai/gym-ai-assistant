import { Router } from 'express';
import { getCustomers } from '../repositories/customer-repository.js';
import { queryUpcomingBookingsById } from '../queries/upcoming-bookings-by-id-query.js';

// Creates read-only customer routes using existing data access and booking queries.
export function createCustomersRouter({
  demo,
  listCustomers = getCustomers,
  queryBookings = queryUpcomingBookingsById,
  getInstant = () => Temporal.Now.instant()
}) {
  const router = Router();

  // Returns the fictional customer list without calling the model.
  async function listCustomerRecords(request, response) {
    response.json({ customers: await listCustomers() });
  }

  // Returns upcoming confirmed bookings using the shared demo snapshot and current time.
  async function getCustomerBookings(request, response) {
    const result = await queryBookings(
      { customerId: request.params.customerId },
      demo.events,
      getInstant()
    );

    const statuses = {
      found: 200,
      not_found: 404,
      invalid_arguments: 400
    };

    if (!Object.hasOwn(statuses, result.status)) {
      throw new Error('Unexpected customer query result.');
    }

    response.status(statuses[result.status]).json(result);
  }

  // Returns a safe HTTP error without exposing internal exception details.
  function handleCustomerError(error, request, response, next) {
    if (response.headersSent) {
      next(error);
      return;
    }

    response.status(500).json({
      error: 'Unable to load customer data.'
    });
  }

  router.get('/', listCustomerRecords);
  router.get('/:customerId/bookings', getCustomerBookings);
  router.use(handleCustomerError);

  return router;
}
