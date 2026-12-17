import { runAssistantTurn } from '../integrations/assistant-turn.js';
import { getTurnToolTrace } from '../tools/turn-tool-trace.js';

// Creates a chat handler with explicit model, session, data, and clock dependencies.
export function createChatHandler({
  client,
  model,
  store,
  demo,
  searchEvents,
  runTurn = runAssistantTurn,
  getInstant = () => Temporal.Now.instant()
}) {
  const activeSessions = new Set();

  // Runs one conversation turn and saves its history before sending the reply.
  async function processChatMessage(request, response) {
    const session = response.locals.chatSession;
    const input = [
      ...session.history,
      { role: 'user', content: response.locals.chatMessage }
    ];

    const diagnostics = response.locals.chatDiagnostics;
    const context = {
      demo,
      instant: getInstant()
    };

    if (searchEvents) {
      context.searchEvents = searchEvents;
    }

    if (diagnostics) {
      context.onToolExecuted = diagnostics.recordTool;
    }

    const result = await runTurn(
      diagnostics ? diagnostics.wrapClient(client) : client,
      model,
      input,
      context
    );

    if (result.status !== 'success') {
      response.status(
        result.status === 'limit_exceeded' ? 422 : 502
      ).json({
        error: 'The assistant could not complete this turn.',
        status: result.status
      });
      return;
    }

    const saved = store.saveSessionHistory(session.id, result.history);

    if (saved.status !== 'success') {
      response.status(
        saved.status === 'not_found' ? 409 : 422
      ).json({
        error: 'The conversation could not be saved.',
        status: saved.status
      });
      return;
    }

    response.json({
      reply: result.text,
      tools: getTurnToolTrace(result.history, input.length)
    });
  }

  // Rejects overlapping turns for the same session and always releases its lock.
  async function handleChatMessage(request, response) {
    const sessionId = response.locals.chatSession.id;

    if (activeSessions.has(sessionId)) {
      response.status(409).json({
        error: 'A chat turn is already in progress for this session.'
      });
      return;
    }

    activeSessions.add(sessionId);

    try {
      await processChatMessage(request, response);
    } finally {
      activeSessions.delete(sessionId);
    }
  }

  return handleChatMessage;
}
