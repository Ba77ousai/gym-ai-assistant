// Returns the reference calendar date as an ISO string for the supplied instant and time zone.
export function getReferenceDate(
  instant = Temporal.Now.instant(),
  timeZone = 'America/Asuncion'
) {
  return Temporal.Instant.from(instant)
    .toZonedDateTimeISO(timeZone)
    .toPlainDate()
    .toString();
}
