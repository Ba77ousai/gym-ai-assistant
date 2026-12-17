import { randomUUID } from 'node:crypto';
import { chatSessionConfig } from '../config/chat-session-config.js';
import { checkAssistantContextLimits } from '../integrations/assistant-turn.js';

// Creates an isolated session store with expiration and capacity limits.
export function createChatSessionStore(now = Date.now) {
  const sessions = new Map();

  // Removes sessions whose inactivity period has reached the configured limit.
  function removeExpiredSessions(currentTime) {
    for (const [id, session] of sessions) {
      if (
        currentTime - session.lastAccessAt >=
        chatSessionConfig.idleTimeoutMs
      ) {
        sessions.delete(id);
      }
    }
  }

  // Returns a new session snapshot, or null when the store is full.
  function createSession() {
    const currentTime = now();
    removeExpiredSessions(currentTime);

    if (sessions.size >= chatSessionConfig.maxSessions) {
      return null;
    }

    const session = {
      id: randomUUID(),
      history: [],
      lastAccessAt: currentTime
    };

    sessions.set(session.id, session);

    return structuredClone(session);
  }

  // Refreshes an active session and returns its snapshot, or null if unavailable.
  function getSession(id) {
    const currentTime = now();
    removeExpiredSessions(currentTime);

    const session = sessions.get(id);

    if (!session) {
      return null;
    }

    session.lastAccessAt = currentTime;

    return structuredClone(session);
  }

  // Saves an independent history copy, or returns a missing-session or limit result.
  function saveSessionHistory(id, history) {
    if (!Array.isArray(history)) {
      throw new TypeError('Session history must be an array.');
    }

    const contextLimit = checkAssistantContextLimits(history);

    if (contextLimit) {
      return contextLimit;
    }

    const currentTime = now();
    removeExpiredSessions(currentTime);

    const session = sessions.get(id);

    if (!session) {
      return { status: 'not_found' };
    }

    session.history = structuredClone(history);
    session.lastAccessAt = currentTime;

    return { status: 'success' };
  }

  // Deletes a stored session and returns whether it existed.
  function deleteSession(id) {
    return sessions.delete(id);
  }

  return {
    createSession,
    getSession,
    saveSessionHistory,
    deleteSession
  };
}
