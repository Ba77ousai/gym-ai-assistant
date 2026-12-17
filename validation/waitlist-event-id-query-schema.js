import * as z from 'zod';

// Validates an event-ID-only waitlist query and rejects unknown fields.
export const waitlistEventIdQuerySchema = z.strictObject({
  eventId: z.string().trim().min(1).max(100)
});
