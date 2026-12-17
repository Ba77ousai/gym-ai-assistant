import { readFile } from 'node:fs/promises';

const waitlistFileUrl = new URL(
  '../data/waitlist.json',
  import.meta.url
);

// Reads waitlist fixtures and returns a promise resolving to all entries.
export async function getWaitlistEntries() {
  const content = await readFile(waitlistFileUrl, 'utf8');

  return JSON.parse(content);
}
