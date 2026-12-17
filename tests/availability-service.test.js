import test from 'node:test';
import assert from 'node:assert/strict';
import { getEventAvailability } from '../services/availability-service.js';

// Verifies cancelled and unrelated bookings do not consume capacity; returns no value.
test('counts only confirmed bookings for the requested event', () => {
  const event = {
    id: 'event-test-001',
    capacity: 3
  };

  const bookings = [
    { eventId: 'event-test-001', status: 'confirmed' },
    { eventId: 'event-test-001', status: 'cancelled' },
    { eventId: 'event-test-002', status: 'confirmed' }
  ];

  assert.deepEqual(getEventAvailability(event, bookings), {
    activeBookings: 1,
    availableSpots: 2
  });
});

// Verifies a fully booked event has no available spots; returns no value.
test('returns zero available spots when the event is full', () => {
  const event = {
    id: 'event-test-001',
    capacity: 2
  };

  const bookings = [
    { eventId: 'event-test-001', status: 'confirmed' },
    { eventId: 'event-test-001', status: 'confirmed' }
  ];

  assert.deepEqual(getEventAvailability(event, bookings), {
    activeBookings: 2,
    availableSpots: 0
  });
});

// Verifies an event without bookings retains its full capacity; returns no value.
test('returns full capacity when the event has no bookings', () => {
  const event = {
    id: 'event-test-001',
    capacity: 5
  };

  assert.deepEqual(getEventAvailability(event, []), {
    activeBookings: 0,
    availableSpots: 5
  });
});
