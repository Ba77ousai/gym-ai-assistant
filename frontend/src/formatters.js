// Formats a calendar date without shifting its day across time zones.
export function formatCalendarDate(value, locale) {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeZone: 'UTC'
  }).format(new Date(`${value}T00:00:00Z`));
}

// Formats an existing local date-time without applying another zone conversion.
export function formatLocalTime(value, locale) {
  return new Intl.DateTimeFormat(locale, {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'UTC'
  }).format(new Date(`${value}:00Z`));
}
