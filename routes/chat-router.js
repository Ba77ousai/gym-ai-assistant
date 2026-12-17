import { Router } from 'express';
import { validateChatMessage } from '../middleware/validate-chat-message.js';
import { createChatSessionMiddleware } from '../middleware/chat-session.js';
import { createChatSessionStore } from '../services/chat-session-store.js';
import { handleChatError } from '../middleware/handle-chat-error.js';
import { createResetChatHandler } from './reset-chat-handler.js';

// Creates a chat router that validates messages and attaches isolated sessions.
export function createChatRouter(
  handleChatMessage,
  {
    store = createChatSessionStore(),
    secureCookies = false,
    limits = null
  } = {}
) {
  const router = Router();
  const attachChatSession = createChatSessionMiddleware(store, {
    secureCookies
  });

  // Checks visitor quota before creating or retrieving a chat session.
  function checkMessageLimit(request, response, next) {
    if (limits) {
      limits.consumeMessage(request.ip);
    }

    next();
  }

  router.post(
    '/',
    validateChatMessage,
    checkMessageLimit,
    attachChatSession,
    handleChatMessage
  );

  router.delete('/', createResetChatHandler({ store, secureCookies }));

  router.use(handleChatError);

  return router;
}
