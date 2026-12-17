// Returns the validated execution mode for event searches.
export function readEventSearchMode(env = process.env) {
  const mode = env.EVENT_SEARCH_MODE ?? 'direct';

  if (!['direct', 'mcp'].includes(mode)) {
    throw new Error('EVENT_SEARCH_MODE must be direct or mcp.');
  }

  return mode;
}
