import * as z from 'zod';

// Validates function-call fields while discarding unrelated provider metadata.
export const functionCallSchema = z.object({
  type: z.literal('function_call'),
  call_id: z.string().min(1).max(200),
  name: z.string().min(1).max(100),
  arguments: z.string()
});
