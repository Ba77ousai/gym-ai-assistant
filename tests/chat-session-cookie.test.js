import test from 'node:test';
import assert from 'node:assert/strict';
import { readChatSessionId } from '../services/chat-session-cookie.js';
import { chatSessionConfig } from '../config/chat-session-config.js';

const cookieName = chatSessionConfig.cookieName;
const sessionId = '550e8400-e29b-41d4-a716-446655440000';

// Verifies the session cookie can be read alone or among unrelated cookies.
test('reads a valid session ID from cookie headers', () => {
  const headers = [
    `${cookieName}=${sessionId}`,
    `theme=dark; ${cookieName}=${sessionId}; language=en`,
    `  ${cookieName}=${sessionId}  `
  ];

  for (const header of headers) {
    assert.equal(readChatSessionId(header), sessionId);
  }
});

// Verifies missing cookies, invalid values, and similar names are rejected.
test('returns null for absent or invalid session cookies', () => {
  const headers = [
    undefined,
    null,
    [],
    42,
    '',
    'theme=dark',
    `${cookieName}=`,
    `${cookieName}=invalid-id`,
    `${cookieName}=${sessionId}=extra`,
    `${cookieName}=${encodeURIComponent('invalid value')}`,
    `other_${cookieName}=${sessionId}`,
    `${cookieName}_other=${sessionId}`
  ];

  for (const header of headers) {
    assert.equal(readChatSessionId(header), null);
  }
});

// Verifies duplicate session cookies are rejected regardless of their values.
test('rejects duplicate session cookies', () => {
  const headers = [
    `${cookieName}=${sessionId}; ${cookieName}=${sessionId}`,
    `${cookieName}=invalid; ${cookieName}=${sessionId}`,
    `${cookieName}=${sessionId}; ${cookieName}=invalid`
  ];

  for (const header of headers) {
    assert.equal(readChatSessionId(header), null);
  }
});
