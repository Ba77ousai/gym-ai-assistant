import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createClientError,
  getErrorMessage
} from '../frontend/src/client-errors.js';

// Verifies one stored error can be displayed in either interface language.
test('translates the same error without changing its request reference', () => {
  const error = createClientError(
    'rate_limit',
    new Response(null, {
      headers: { 'X-Request-Id': 'request-language-test' }
    })
  );

  assert.equal(
    getErrorMessage(error.code, 'en'),
    'You reached the request limit. Please wait before trying again.'
  );
  assert.equal(
    getErrorMessage(error.code, 'es'),
    'Alcanzaste el límite de consultas. Esperá antes de volver a intentar.'
  );
  assert.equal(error.requestId, 'request-language-test');
});

// Verifies unknown codes never become visible server details or inherited properties.
test('uses safe translated fallbacks for unknown error codes', () => {
  for (const code of ['Private server details', 'constructor', undefined]) {
    assert.equal(
      getErrorMessage(code, 'en'),
      'The assistant could not complete your request.'
    );
    assert.equal(
      getErrorMessage(code, 'es'),
      'El asistente no pudo completar la consulta.'
    );
  }
});

// Verifies unsupported languages fall back to the initial English interface.
test('uses English when the requested error language is unsupported', () => {
  assert.equal(
    getErrorMessage('reset_failed', 'fr'),
    'Could not reset the conversation. Please try again.'
  );
});
