import { useEffect, useState } from 'react';
import { getEvents } from './events-api.js';
import { getErrorMessage } from './client-errors.js';
import { formatCalendarDate, formatLocalTime } from './formatters.js';
import { translations } from './translations.js';

// Loads and displays read-only classes with local name and date filters.
export default function EventsView({ language }) {
  const text = translations[language];
  const labels = text.eventsPage;
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorCode, setErrorCode] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [name, setName] = useState('');
  const [date, setDate] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setErrorCode(null);

    // Loads one backend snapshot and ignores updates after leaving the view.
    async function loadEvents() {
      try {
        const result = await getEvents({
          signal: controller.signal
        });

        if (!controller.signal.aborted) {
          setData(result);
        }
      } catch (failure) {
        if (!controller.signal.aborted) {
          setData(null);
          setErrorCode(failure.code ?? 'events_load_failed');
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    void loadEvents();
    return () => controller.abort();
  }, [attempt]);

  const events = data?.events ?? [];
  const dates = [...new Set(
    events.map((event) => event.localStart.slice(0, 10))
  )].sort();

  const normalizedName = name.trim().toLowerCase();
  const filteredEvents = events.filter((event) =>
    event.title.toLowerCase().includes(normalizedName) &&
    (!date || event.localStart.slice(0, 10) === date)
  );
  const numberFormatter = new Intl.NumberFormat(text.locale);

  return (
    <main className="app-shell events-page">
      <header className="page-header">
        <div className="dashboard-introduction">
          <h1>{text.navigation.events}</h1>
          <p className="intro">{labels.description}</p>
        </div>
      </header>

      <aside className="demo-notice" aria-label={text.readOnly}>
        <span className="notice-symbol" aria-hidden="true">i</span>
        <span>{text.demoNotice}</span>
      </aside>

      <section className="records-panel" aria-label={text.navigation.events}>
        <div className="records-filters">
          <label htmlFor="event-search">
            <span>{labels.search}</span>
            <input
              id="event-search"
              type="search"
              value={name}
              placeholder={labels.searchPlaceholder}
              onChange={(event) => setName(event.target.value)}
              disabled={isLoading || !data}
            />
          </label>

          <label htmlFor="event-date">
            <span>{labels.date}</span>
            <select
              id="event-date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              disabled={isLoading || !data}
            >
              <option value="">{labels.allDates}</option>
              {dates.map((value) => (
                <option key={value} value={value}>
                  {formatCalendarDate(value, text.locale)}
                </option>
              ))}
            </select>
          </label>
        </div>

        {isLoading && (
          <p className="pending-state" role="status">
            {labels.loading}
          </p>
        )}

        {errorCode && (
          <div className="error-notice" role="alert">
            <p>{getErrorMessage(errorCode, language)}</p>
            <button
              className="reset-button"
              type="button"
              onClick={() => setAttempt((current) => current + 1)}
            >
              {labels.retry}
            </button>
          </div>
        )}

        {!isLoading && data && (
          <>
            <div
              className="table-scroll"
              role="region"
              aria-label={text.navigation.events}
              tabIndex={0}
            >
              <table className="records-table">
                <thead>
                  <tr>
                    <th scope="col">{labels.className}</th>
                    <th scope="col">{labels.date}</th>
                    <th scope="col">{labels.schedule}</th>
                    <th scope="col">{labels.capacity}</th>
                    <th scope="col">{labels.available}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredEvents.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="table-empty">
                        {labels.empty}
                      </td>
                    </tr>
                  ) : filteredEvents.map((event) => (
                    <tr key={event.id}>
                      <th scope="row">
                        {event.title}
                        <small className="record-secondary">{event.id}</small>
                      </th>
                      <td>
                        {formatCalendarDate(
                          event.localStart.slice(0, 10),
                          text.locale
                        )}
                      </td>
                      <td>
                        {formatLocalTime(event.localStart, text.locale)}
                        {' – '}
                        {formatLocalTime(event.localEnd, text.locale)}
                        <small className="record-secondary">
                          {event.timeZone}
                        </small>
                      </td>
                      <td>{numberFormatter.format(event.capacity)}</td>
                      <td>
                        <span
                          className="availability-badge"
                          data-full={event.availableSpots === 0}
                        >
                          {event.availableSpots === 0
                            ? labels.full
                            : `${labels.available}: ${numberFormatter.format(event.availableSpots)}`}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <footer className="records-summary">
              <span>
                {labels.total}: {numberFormatter.format(filteredEvents.length)}
              </span>
              <span>
                {text.baseDate}:{' '}
                {formatCalendarDate(data.baseDate, text.locale)}
              </span>
            </footer>
          </>
        )}
      </section>
    </main>
  );
}
