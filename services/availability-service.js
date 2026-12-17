// Returns the event's confirmed booking count and remaining capacity.
export function getEventAvailability(event, bookings) {
  const activeBookings = bookings.filter(
    // Returns whether a booking is confirmed and belongs to this event.
    (booking) =>
      booking.eventId === event.id &&
      booking.status === 'confirmed'
  ).length;

  return {
    activeBookings,
    availableSpots: event.capacity - activeBookings
  };
}
