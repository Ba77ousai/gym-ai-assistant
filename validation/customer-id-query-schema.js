import * as z from 'zod';

// Validates an ID-only customer query and rejects unknown fields.
export const customerIdQuerySchema = z.strictObject({
  customerId: z.string().trim().min(1).max(100)
});
