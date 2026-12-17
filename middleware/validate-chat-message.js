import { chatMessageSchema } from '../validation/chat-message-schema.js';

// Validates the request body, sends argument errors, or passes the trimmed message onward.
export function validateChatMessage(request, response, next) {
  const validation = chatMessageSchema.safeParse(request.body);

  if (!validation.success) {
    response.status(400).json({
      error: 'Invalid chat message.',
      issues: validation.error.issues.map(({ path, message }) => ({
        path,
        message
      }))
    });
    return;
  }

  response.locals.chatMessage = validation.data.message;
  next();
}
