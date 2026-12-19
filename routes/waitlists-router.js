import { Router } from 'express';
import { queryWaitlistByEventId } from '../queries/waitlist-by-event-id-query.js';

// Creates a read-only waitlist route using the shared demo snapshot and query.
export function createWaitlistsRouter({
  demo,
  queryWaitlist = queryWaitlistByEventId
}) {
  const router = Router();

  // Returns an event's waitlist with positions calculated by the existing service.
  async function getEventWaitlist(request, response) {
    const result = await queryWaitlist(
      { eventId: request.params.eventId },
      demo
    );

    const statuses = {
      found: 200,
      not_found: 404,
      invalid_arguments: 400
    };

    if (!Object.hasOwn(statuses, result.status)) {
      throw new Error('Unexpected waitlist query result.');
    }

    response.status(statuses[result.status]).json(result);
  }

  // Returns a safe HTTP error without exposing internal exception details.
  function handleWaitlistError(error, request, response, next) {
    if (response.headersSent) {
      next(error);
      return;
    }

    response.status(500).json({
      error: 'Unable to load waitlist data.'
    });
  }

  router.get('/:eventId/waitlist', getEventWaitlist);
  router.use(handleWaitlistError);

  return router;
}
