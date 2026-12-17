import * as z from 'zod';
import { eventQuerySchema } from './event-query-schema.js';

// Validates a waitlist query requiring a local calendar date and minute-precision time.
export const waitlistScheduleQuerySchema = z.strictObject({
  date: eventQuerySchema.shape.date.unwrap(),
  time: z.iso.time({ precision: -1 })
});
