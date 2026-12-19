import { useEffect, useState } from 'react';
import { getCustomers, getCustomerBookings } from './customers-api.js';
import { getErrorMessage } from './client-errors.js';
import { formatCalendarDate, formatLocalTime } from './formatters.js';
import { translations } from './translations.js';

// Loads and displays upcoming confirmed bookings for one selected customer.
function CustomerBookings({ customer, language }) {
  const text = translations[language];
  const labels = text.customersPage;
  const [details, setDetails] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorCode, setErrorCode] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setErrorCode(null);

    // Loads the selected customer's bookings and ignores cancelled requests.
    async function loadBookings() {
      try {
        const result = await getCustomerBookings(customer.id, {
          signal: controller.signal
        });

        if (!controller.signal.aborted) {
          setDetails(result);
        }
      } catch (failure) {
        if (!controller.signal.aborted) {
          setDetails(null);
          setErrorCode(failure.code ?? 'bookings_load_failed');
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    void loadBookings();
    return () => controller.abort();
  }, [customer.id, attempt]);

  return (
    <section className="records-panel" aria-labelledby="customer-bookings-title">
      <header className="customer-panel-heading">
        <div>
          <h2 id="customer-bookings-title">{labels.bookings}</h2>
          <strong>{customer.name}</strong>
          <small className="record-secondary">{customer.id}</small>
        </div>
        <p className="empty-state">{labels.bookingsScope}</p>
      </header>

      {isLoading && (
        <p className="pending-state" role="status">
          {labels.loadingBookings}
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
        details.bookings.length === 0 ? (
          <p className="empty-state">{labels.noBookings}</p>
        ) : (
          <ul className="booking-list">
            {details.bookings.map((booking) => (
              <li key={booking.id} className="booking-card">
                <div className="booking-card-heading">
                  <h3>{booking.event.title}</h3>
                  <span className="availability-badge">
                    {labels.confirmed}
                  </span>
                </div>
                <p>
                  {formatCalendarDate(
                    booking.event.localStart.slice(0, 10),
                    text.locale
                  )}
                  {' · '}
                  {formatLocalTime(booking.event.localStart, text.locale)}
                  {' – '}
                  {formatLocalTime(booking.event.localEnd, text.locale)}
                </p>
                <small className="record-secondary">
                  {booking.event.timeZone}
                </small>
                <small className="record-secondary">
                  {labels.bookingId}: {booking.id}
                </small>
              </li>
            ))}
          </ul>
        )
      )}
    </section>
  );
}

// Displays searchable customer records and the explicitly selected customer's bookings.
export default function CustomersView({ language }) {
  const text = translations[language];
  const labels = text.customersPage;
  const [customers, setCustomers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorCode, setErrorCode] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setErrorCode(null);

    // Loads fictional customers without updating an unmounted view.
    async function loadCustomers() {
      try {
        const result = await getCustomers({
          signal: controller.signal
        });

        if (!controller.signal.aborted) {
          setCustomers(result);
        }
      } catch (failure) {
        if (!controller.signal.aborted) {
          setCustomers([]);
          setSelectedId(null);
          setErrorCode(failure.code ?? 'customers_load_failed');
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    void loadCustomers();
    return () => controller.abort();
  }, [attempt]);

  // Filters the list and clears details that no longer belong to the current search.
  function handleSearch(event) {
    setSearch(event.target.value);
    setSelectedId(null);
  }

  const normalizedSearch = search.trim().toLowerCase();
  const filteredCustomers = customers.filter((customer) =>
    customer.name.toLowerCase().includes(normalizedSearch) ||
    customer.id.toLowerCase().includes(normalizedSearch)
  );
  const selectedCustomer = customers.find(
    (customer) => customer.id === selectedId
  );

  return (
    <main className="app-shell">
      <header className="page-header">
        <div className="dashboard-introduction">
          <h1>{text.navigation.customers}</h1>
          <p className="intro">{labels.description}</p>
        </div>
      </header>

      <aside className="demo-notice" aria-label={text.readOnly}>
        <span className="notice-symbol" aria-hidden="true">i</span>
        <span>{text.demoNotice}</span>
      </aside>

      <section className="records-panel" aria-label={text.navigation.customers}>
        <div className="records-filters records-filters--single">
          <label htmlFor="customer-search">
            <span>{labels.search}</span>
            <input
              id="customer-search"
              type="search"
              value={search}
              placeholder={labels.searchPlaceholder}
              onChange={handleSearch}
              disabled={isLoading || Boolean(errorCode)}
            />
          </label>
        </div>

        {isLoading && (
          <p className="pending-state" role="status">{labels.loading}</p>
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
          <>
            <div
              className="table-scroll"
              role="region"
              aria-label={text.navigation.customers}
              tabIndex={0}
            >
              <table className="records-table">
                <thead>
                  <tr>
                    <th scope="col">{labels.name}</th>
                    <th scope="col">{labels.id}</th>
                    <th scope="col">{labels.action}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCustomers.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="table-empty">{labels.empty}</td>
                    </tr>
                  ) : filteredCustomers.map((customer) => (
                    <tr
                      key={customer.id}
                      data-selected={customer.id === selectedId}
                    >
                      <th scope="row">{customer.name}</th>
                      <td>{customer.id}</td>
                      <td>
                        <button
                          className="reset-button"
                          type="button"
                          aria-pressed={customer.id === selectedId}
                          aria-label={`${labels.viewBookings}: ${customer.name} (${customer.id})`}
                          onClick={() => setSelectedId(customer.id)}
                        >
                          {labels.viewBookings}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <footer className="records-summary">
              {labels.total}:{' '}
              {new Intl.NumberFormat(text.locale).format(filteredCustomers.length)}
            </footer>
          </>
        )}
      </section>

      {selectedCustomer ? (
        <CustomerBookings
          key={selectedCustomer.id}
          customer={selectedCustomer}
          language={language}
        />
      ) : (
        !isLoading && !errorCode && (
          <section className="records-panel" aria-label={labels.bookings}>
            <p className="empty-state">{labels.selectCustomer}</p>
          </section>
        )
      )}
    </main>
  );
}
