import * as z from 'zod';

// Validates a chat message and rejects unexpected request fields.
export const chatMessageSchema = z.strictObject({
  message: z.string().trim().min(1).max(1000)
});
