import * as z from 'zod';

// Validates event search filters and rejects unknown fields.
export const eventQuerySchema = z.strictObject({
  name: z.string().trim().min(1).max(100).optional(),
  date: z.iso.date().refine((date) => {
    try {
      Temporal.PlainDate.from(date);
      return true;
    } catch {
      return false;
    }
  }, {
    message: 'date must be a valid calendar date.'
  }).optional(),
  availableOnly: z.boolean().optional()
});
