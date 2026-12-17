import { McpServer } from '@modelcontextprotocol/server';
import { eventToolSchema } from '../validation/event-tool-schema.js';
import { queryEventsFromTool } from '../queries/events-tool-query.js';

// Creates an MCP server exposing event searches over the supplied demo snapshot.
export function createGymMcpServer(demo) {
  const server = new McpServer({
    name: 'gym-ai-assistant',
    version: '1.0.0'
  });

  // Returns the existing event query result in MCP format without exposing exceptions.
  function searchEvents(input) {
    try {
      const result = queryEventsFromTool(input, demo);

      return {
        content: [{ type: 'text', text: JSON.stringify(result) }],
        structuredContent: result
      };
    } catch {
      return {
        isError: true,
        content: [{ type: 'text', text: 'Event search failed.' }]
      };
    }
  }

  server.registerTool('search_events', {
    description: 'Search fictional gym classes by name, local date, and availability. Use null for unused filters.',
    inputSchema: eventToolSchema,
    annotations: { readOnlyHint: true }
  }, searchEvents);

  return server;
}
