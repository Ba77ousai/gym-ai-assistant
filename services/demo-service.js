import { getReferenceDate } from './time-service.js';
import { getEventsWithAvailability } from './event-service.js';

// Returns a promise resolving to demo events and their shared reference settings.
export async function createDemoData(
  instant = Temporal.Now.instant(),
  timeZone = 'America/Asuncion'
) {
  const baseDate = getReferenceDate(instant, timeZone);
  const events = await getEventsWithAvailability(baseDate);

  return {
    baseDate,
    timeZone,
    events
  };
}
