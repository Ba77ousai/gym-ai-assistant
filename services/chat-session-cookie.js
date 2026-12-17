import * as z from 'zod';
import { chatSessionConfig } from '../config/chat-session-config.js';

const sessionIdSchema = z.uuid();

// Returns a valid session ID from the cookie header, or null if absent or invalid.
export function readChatSessionId(cookieHeader) {
  if (typeof cookieHeader !== 'string') {
    return null;
  }

  const prefix = `${chatSessionConfig.cookieName}=`;
  const matches = cookieHeader
    .split(';')
    .map((cookie) => cookie.trim())
    .filter((cookie) => cookie.startsWith(prefix));

  if (matches.length !== 1) {
    return null;
  }

  const value = matches[0].slice(prefix.length);
  const validation = sessionIdSchema.safeParse(value);

  return validation.success ? validation.data : null;
}
