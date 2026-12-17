// Sends safe JSON parsing errors or forwards unrelated errors to the next handler.
export function handleJsonError(error, request, response, next) {
  if (error.type === 'entity.parse.failed') {
    response.status(400).json({
      error: 'Request body must contain valid JSON.'
    });
    return;
  }

  if (error.type === 'entity.too.large') {
    response.status(413).json({
      error: 'Request body exceeds the allowed size.'
    });
    return;
  }

  next(error);
}
