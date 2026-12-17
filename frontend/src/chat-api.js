// Creates a safe client error with an optional backend request identifier.
function createChatError(message, response) {
  const error = new Error(message);
  error.requestId = response?.headers.get('X-Request-Id') ?? null;
  return error;
}

// Deletes the current backend session and resolves when the reset succeeds.
export async function resetChatSession(fetchImpl = fetch) {
  let response;

  try {
    response = await fetchImpl('/api/chat', {
      method: 'DELETE',
      credentials: 'same-origin'
    });
  } catch {
    throw createChatError(
      'No se pudo conectar con el servidor para reiniciar la conversación.'
    );
  }

  if (response.status !== 204) {
    throw createChatError(
      'No se pudo reiniciar la conversación. Intentá nuevamente.',
      response
    );
  }
}

// Sends one validated message and returns the public assistant response.
export async function sendChatMessage(message, fetchImpl = fetch) {
  if (
    typeof message !== 'string' ||
    message.trim().length === 0 ||
    message.trim().length > 1000
  ) {
    throw createChatError('Escribí un mensaje de entre 1 y 1000 caracteres.');
  }

  let response;

  try {
    response = await fetchImpl('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ message: message.trim() })
    });
  } catch {
    throw createChatError(
      'No se pudo conectar con el servidor. Comprobá que esté iniciado.'
    );
  }

  if (!response.ok) {
    const messages = {
      400: 'El mensaje no es válido. Revisá su contenido.',
      409: 'La conversación cambió o ya tiene una consulta en curso.',
      413: 'El mensaje supera el tamaño permitido.',
      422: 'La consulta alcanzó un límite de procesamiento.',
      429: 'Alcanzaste el límite de consultas. Esperá antes de volver a intentar.',
      503: 'El servicio está temporalmente ocupado. Intentá más tarde.'
    };

    throw createChatError(
      messages[response.status] ?? 'El asistente no pudo completar la consulta.',
      response
    );
  }

  let payload;

  try {
    payload = await response.json();
  } catch {
    throw createChatError('El servidor devolvió una respuesta inválida.', response);
  }

  if (
    typeof payload?.reply !== 'string' ||
    payload.reply.trim().length === 0 ||
    !Array.isArray(payload.tools)
  ) {
    throw createChatError('El servidor devolvió una respuesta inválida.', response);
  }

  return { reply: payload.reply, tools: payload.tools };
}
