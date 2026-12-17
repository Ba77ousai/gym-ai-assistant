import { getCustomers } from '../repositories/customer-repository.js';

// Validates a name and returns a promise resolving to all case-insensitive partial matches.
export async function searchCustomersByName(name) {
  if (typeof name !== 'string' || name.trim().length === 0) {
    throw new Error('Customer name must be a non-empty string.');
  }

  const normalizedName = name.trim().toLowerCase();
  const customers = await getCustomers();

  // Returns whether each customer's name contains the normalized search text.
  return customers.filter((customer) =>
    customer.name.toLowerCase().includes(normalizedName)
  );
}

// Returns a promise resolving to the customer with the given ID, or null if not found.
export async function findCustomerById(customerId) {
  if (typeof customerId !== 'string' || customerId.trim().length === 0) {
    throw new Error('Customer ID must be a non-empty string.');
  }

  const normalizedCustomerId = customerId.trim();
  const customers = await getCustomers();

  return customers.find(
    (customer) => customer.id === normalizedCustomerId
  ) ?? null;
}

// Returns a promise resolving to a unique customer, ambiguity candidates, or a not-found result.
export async function resolveCustomerByName(name) {
  const candidates = await searchCustomersByName(name);

  if (candidates.length === 0) {
    return { status: 'not_found' };
  }

  if (candidates.length > 1) {
    return {
      status: 'ambiguous',
      candidates
    };
  }

  return {
    status: 'found',
    customer: candidates[0]
  };
}
