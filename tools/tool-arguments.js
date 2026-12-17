// Parses bounded JSON arguments and returns the input or structured validation errors.
export function parseToolArguments(rawArguments) {
  if (typeof rawArguments !== 'string' || rawArguments.length > 10000) {
    return {
      status: 'invalid_arguments',
      issues: [{
        path: [],
        message: 'Tool arguments must be a JSON string of at most 10000 characters.'
      }]
    };
  }

  try {
    return {
      status: 'success',
      input: JSON.parse(rawArguments)
    };
  } catch (error) {
    if (!(error instanceof SyntaxError)) {
      throw error;
    }

    return {
      status: 'invalid_arguments',
      issues: [{
        path: [],
        message: 'Tool arguments must contain valid JSON.'
      }]
    };
  }
}
