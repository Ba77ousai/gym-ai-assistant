import { randomUUID } from 'node:crypto';
import { createChatRequestDiagnostics } from '../services/chat-request-diagnostics.js';

// Creates middleware that logs one safe diagnostic record per completed response.
export function createChatRequestDiagnosticsMiddleware({
  log = console.log,
  now = () => performance.now()
} = {}) {
  // Attaches isolated metrics and a server-generated request identifier.
  function attachDiagnostics(request, response, next) {
    const requestId = randomUUID();
    const startedAt = now();
    const diagnostics = createChatRequestDiagnostics();

    response.locals.chatDiagnostics = diagnostics;
    response.set('X-Request-Id', requestId);

    response.once('finish', () => {
      log(JSON.stringify({
        requestId,
        durationMs: Math.max(0, Math.round(now() - startedAt)),
        statusCode: response.statusCode,
        ...diagnostics.snapshot()
      }));
    });

    next();
  }

  return attachDiagnostics;
}
