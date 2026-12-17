import { readFile } from 'node:fs/promises';

const eventTemplatesFileUrl = new URL(
  '../data/event-templates.json',
  import.meta.url
);

// Reads event templates and returns a promise resolving to the template array.
export async function getEventTemplates() {
  const content = await readFile(eventTemplatesFileUrl, 'utf8');

  return JSON.parse(content);
}
