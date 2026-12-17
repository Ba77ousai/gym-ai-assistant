import * as z from 'zod';

// Validates a name-only customer query and rejects unknown fields.
export const customerNameQuerySchema = z.strictObject({
  name: z.string().trim().min(1).max(100)
});
