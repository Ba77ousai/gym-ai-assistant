import { readFile } from 'node:fs/promises';

const customersFileUrl = new URL('../data/customers.json', import.meta.url);

// Reads customer fixtures and returns a promise resolving to the customer array.
export async function getCustomers() {
  const content = await readFile(customersFileUrl, 'utf8');

  return JSON.parse(content);
}
