import { readFile } from 'node:fs/promises';

const bookingsFileUrl = new URL(
  '../data/bookings.json',
  import.meta.url
);

// Reads all booking fixtures, including cancellations, and returns a promise resolving to the array.
export async function getBookings() {
  const content = await readFile(bookingsFileUrl, 'utf8');

  return JSON.parse(content);
}
