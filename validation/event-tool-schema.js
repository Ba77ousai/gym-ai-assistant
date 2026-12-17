import * as z from 'zod';
import { eventQuerySchema } from './event-query-schema.js';

// Validates model-facing event filters, using null for unused filters.
export const eventToolSchema = z.strictObject({
  name: eventQuerySchema.shape.name.unwrap().nullable(),
  date: eventQuerySchema.shape.date.unwrap().nullable(),
  availableOnly: eventQuerySchema.shape.availableOnly.unwrap().nullable()
});
