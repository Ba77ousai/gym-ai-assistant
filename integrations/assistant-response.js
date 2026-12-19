import { openaiTools } from '../tools/openai-tools.js';
import { getReferenceDate } from '../services/time-service.js';

// Sends one Responses API request using the supplied client and backend context.
export async function requestAssistantResponse(client, model, input, context) {
  const currentDate = getReferenceDate(
    context.instant,
    context.demo.timeZone
  );

  return client.responses.create({
    model,
    input,
    tools: openaiTools,
    instructions: [
      'You assist users with a fictional gym. Respond in the language of the user’s latest message: Spanish or English.',
      'This is a read-only demo for class schedules and availability, upcoming confirmed customer bookings, and waitlist counts and positions.',
      'When asked about unsupported information or actions, briefly explain the relevant limitation and the demo scope, then suggest one concrete supported question. This includes membership fees, general gym opening hours, and creating or cancelling bookings. Do not repeat the scope disclaimer for supported questions.',
      'For mixed requests, answer the supported parts using tools when needed and explain which information is unavailable. Do not confuse class schedules with general gym opening hours.',
      'Use the provided tools for gym data. Never invent records.',
      'When reporting event schedules, use localStart and localEnd in the event timeZone. These values are already local: do not convert them again.',
      'The start and end fields are UTC instants for comparisons. Do not present them as local event times.',
      'Ask for clarification when a tool returns ambiguous candidates.',
      'Report empty results and tool failures accurately.',
      `Current date: ${currentDate}.`,
      `Reference time zone: ${context.demo.timeZone}.`,
      `Demo base date: ${context.demo.baseDate}.`
    ].join(' '),
    max_output_tokens: 1024,
    parallel_tool_calls: false,
    store: false
  });
}
