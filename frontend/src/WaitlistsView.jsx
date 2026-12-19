import { useEffect, useState } from 'react';
import { getEvents } from './events-api.js';
import { getCustomers } from './customers-api.js';
import { getWaitlist } from './waitlists-api.js';
import { getErrorMessage } from './client-errors.js';
import { formatCalendarDate, formatLocalTime } from './formatters.js';
import { translations } from './translations.js';

// Loads and displays the ordered waitlist for one selected class.
function EventWaitlist({ eventId, customers, language }) {
  const text = translations[language];
  const labels = text.waitlistsPage;
  const customerNames = new Map(
    customers.map((customer) => [customer.id, customer.name])
  );
  const [details, setDetails] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorCode, setErrorCode] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setErrorCode(null);

    // Loads the selected waitlist and ignores cancelled requests.
    async function loadWaitlist() {
      try {
        const result = await getWaitlist(eventId, {
          signal: controller.signal
        });

        if (!controller.signal.aborted) {
          setDetails(result);
        }
      } catch (failure) {
        if (!controller.signal.aborted) {
          setDetails(null);
          setErrorCode(failure.code ?? 'waitlist_load_failed');
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    void loadWaitlist();
    return () => controller.abort();
  }, [eventId, attempt]);

  return (
    <section className="records-panel" aria-labelledby="waitlist-title">
      <h2 id="waitlist-title">{labels.entries}</h2>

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

      {!isLoading && details && (
        <>
          <div className="booking-card">
            <h3>{details.event.title}</h3>
            <p>
              {formatCalendarDate(
                details.event.localStart.slice(0, 10),
                text.locale
              )}
              {' · '}
              {formatLocalTime(details.event.localStart, text.locale)}
              {' – '}
              {formatLocalTime(details.event.localEnd, text.locale)}
            </p>
            <small className="record-secondary">
              {details.event.timeZone}
            </small>
            <small className="record-secondary">
              {details.event.id}
            </small>
          </div>

          <p className="records-summary" role="status">
            {labels.total}:{' '}
            {new Intl.NumberFormat(text.locale).format(details.count)}
          </p>

          {details.entries.length === 0 ? (
            <p className="empty-state">{labels.empty}</p>
          ) : (
            <div
              className="table-scroll"
              role="region"
              aria-label={labels.entries}
              tabIndex={0}
            >
              <table className="records-table waitlist-table">
                <thead>
                  <tr>
                    <th scope="col">{labels.position}</th>
                    <th scope="col">{labels.customerName}</th>
                    <th scope="col">{labels.customerId}</th>
                  </tr>
                </thead>
                <tbody>
                  {details.entries.map((entry) => (
                    <tr key={entry.id}>
                      <th scope="row">{entry.position}</th>
                      <td>
                        {customerNames.get(entry.customerId) ?? labels.nameUnavailable}
                      </td>
                      <td>{entry.customerId}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}

// Displays a class selector and its read-only waitlist.
export default function WaitlistsView({ language }) {
  const text = translations[language];
  const labels = text.waitlistsPage;
  const [events, setEvents] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [errorCode, setErrorCode] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setErrorCode(null);

    // Loads classes and customer names while preserving waitlist access if names fail.
    async function loadEvents() {
      try {
        const [result, customerRecords] = await Promise.all([
          getEvents({ signal: controller.signal }),
          getCustomers({ signal: controller.signal }).catch((failure) => {
            if (failure.name === 'AbortError') {
              throw failure;
            }

            return [];
          })
        ]);

        if (!controller.signal.aborted) {
          setEvents(result.events);
          setCustomers(customerRecords);
        }
      } catch (failure) {
        if (!controller.signal.aborted) {
          setEvents([]);
          setCustomers([]);
          setSelectedId('');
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

  return (
    <main className="app-shell">
      <header className="page-header">
        <div className="dashboard-introduction">
          <h1>{text.navigation.waitlists}</h1>
          <p className="intro">{labels.description}</p>
        </div>
      </header>

      <aside className="demo-notice" aria-label={text.readOnly}>
        <span className="notice-symbol" aria-hidden="true">i</span>
        <span>{text.demoNotice}</span>
      </aside>

      <section className="records-panel" aria-label={labels.selectClass}>
        {isLoading && (
          <p className="pending-state" role="status">
            {text.eventsPage.loading}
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

        {!isLoading && !errorCode && (
          events.length === 0 ? (
            <p className="empty-state">{labels.noClasses}</p>
          ) : (
            <div className="records-filters records-filters--single">
              <label htmlFor="waitlist-event">
                <span>{labels.selectClass}</span>
                <select
                  id="waitlist-event"
                  value={selectedId}
                  onChange={(event) => setSelectedId(event.target.value)}
                >
                  <option value="">{labels.placeholder}</option>
                  {events.map((event) => (
                    <option key={event.id} value={event.id}>
                      {event.title}
                      {' · '}
                      {formatCalendarDate(
                        event.localStart.slice(0, 10),
                        text.locale
                      )}
                      {' · '}
                      {formatLocalTime(event.localStart, text.locale)}
                      {` · ${event.id}`}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )
        )}
      </section>

      {selectedId ? (
        <EventWaitlist
          key={selectedId}
          eventId={selectedId}
          customers={customers}
          language={language}
        />
      ) : (
        !isLoading && !errorCode && events.length > 0 && (
          <section className="records-panel">
            <p className="empty-state">{labels.selectHint}</p>
          </section>
        )
      )}
    </main>
  );
}
