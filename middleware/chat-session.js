import { chatSessionConfig } from '../config/chat-session-config.js';
import { readChatSessionId } from '../services/chat-session-cookie.js';

// Creates middleware that attaches a chat session and refreshes its browser cookie.
export function createChatSessionMiddleware(
  store,
  { secureCookies = false } = {}
) {
  // Attaches an existing or new session, or returns a capacity error.
  function attachChatSession(request, response, next) {
    const sessionId = readChatSessionId(request.headers.cookie);
    let session = sessionId ? store.getSession(sessionId) : null;

    if (!session) {
      session = store.createSession();
    }

    if (!session) {
      response.status(503).json({
        error: 'Chat session capacity reached. Try again later.'
      });
      return;
    }

    response.cookie(chatSessionConfig.cookieName, session.id, {
      httpOnly: true,
      sameSite: 'strict',
      secure: secureCookies,
      path: '/api/chat',
      maxAge: chatSessionConfig.idleTimeoutMs
    });

    response.locals.chatSession = session;
    next();
  }

  return attachChatSession;
}
