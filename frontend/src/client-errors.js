import { defaultLanguage, translations } from './translations.js';

// Creates a language-independent client error with an optional request identifier.
export function createClientError(code, response) {
  const error = new Error(code);
  error.code = code;
  error.requestId = response?.headers.get('X-Request-Id') ?? null;
  return error;
}

// Returns a translated error message with safe language and code fallbacks.
export function getErrorMessage(code, language = defaultLanguage) {
  const messages =
    translations[language]?.errors ??
    translations[defaultLanguage].errors;

  return Object.hasOwn(messages, code)
    ? messages[code]
    : messages.request_failed;
}
