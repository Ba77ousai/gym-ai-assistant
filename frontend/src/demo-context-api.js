// Loads public temporal context from the backend without calling the model.
export async function getDemoContext({ signal } = {}, fetchImpl = fetch) {
  let response;

  try {
    response = await fetchImpl('/api/demo-context', {
      method: 'GET',
      cache: 'no-store',
      signal
    });
  } catch (error) {
    if (error.name === 'AbortError') {
      throw error;
    }

    throw new Error('No se pudo cargar la referencia temporal del servidor.');
  }

  if (!response.ok) {
    throw new Error('No se pudo cargar la referencia temporal del servidor.');
  }

  let payload;

  try {
    payload = await response.json();
  } catch {
    throw new Error('El servidor devolvió una referencia temporal inválida.');
  }

  const datePattern = /^\d{4}-\d{2}-\d{2}$/;

  if (
    typeof payload?.currentDate !== 'string' ||
    !datePattern.test(payload.currentDate) ||
    typeof payload.baseDate !== 'string' ||
    !datePattern.test(payload.baseDate) ||
    typeof payload.timeZone !== 'string' ||
    payload.timeZone.trim().length === 0
  ) {
    throw new Error('El servidor devolvió una referencia temporal inválida.');
  }

  return {
    currentDate: payload.currentDate,
    baseDate: payload.baseDate,
    timeZone: payload.timeZone
  };
}
