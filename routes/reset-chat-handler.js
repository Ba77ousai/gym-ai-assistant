import { chatSessionConfig } from '../config/chat-session-config.js';
import { readChatSessionId } from '../services/chat-session-cookie.js';

// Creates a handler that deletes the current session and clears its cookie.
export function createResetChatHandler({ store, secureCookies = false }) {
  // Removes the visitor's session and returns an empty successful response.
  function resetChat(request, response) {
    const sessionId = readChatSessionId(request.headers.cookie);

    if (sessionId) {
      store.deleteSession(sessionId);
    }

    response.clearCookie(chatSessionConfig.cookieName, {
      httpOnly: true,
      sameSite: 'strict',
      secure: secureCookies,
      path: '/api/chat'
    });

    response.status(204).end();
  }

  return resetChat;
}
