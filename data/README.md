# Demo data

These read-only JSON fixtures represent a fictional gym. JSON does not support comments, so their descriptions are kept here.

- `customers.json`: Customers with unique IDs, including identical and similar names for ambiguity checks.
- `event-templates.json`: Class templates with day offsets, local times, capacities, and time zones; the event service generates concrete dates from a supplied base date.
- `bookings.json`: Customer-to-event reservations; confirmed bookings consume capacity, while cancelled bookings do not.
- `waitlist.json`: Customer-to-event waitlist entries with an incorporation order; entries do not consume capacity. The waitlist service sorts entries by incorporation order and returns consecutive positions starting at 1 for each event.
