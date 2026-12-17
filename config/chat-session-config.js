// Defines the initial limits and cookie name for in-memory chat sessions.
export const chatSessionConfig = Object.freeze({
  idleTimeoutMs: 30 * 60 * 1000,
  maxSessions: 100,
  cookieName: 'gym_chat_session'
});
