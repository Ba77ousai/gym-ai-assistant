import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/client';
import {
  StdioClientTransport,
  getDefaultEnvironment
} from '@modelcontextprotocol/client/stdio';
import { eventToolSchema } from '../validation/event-tool-schema.js';
import { getReferenceDate } from '../services/time-service.js';

// Starts a local MCP connection for event searches with a fixed demo reference.
export async function createMcpEventSearch(instant, timeZone) {
  const referenceInstant = Temporal.Instant.from(instant).toString();
  const baseDate = getReferenceDate(referenceInstant, timeZone);
  const client = new Client({
    name: 'gym-backend',
    version: '1.0.0'
  });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [
      fileURLToPath(new URL('./stdio-server.js', import.meta.url)),
      referenceInstant,
      timeZone
    ],
    env: getDefaultEnvironment(),
    maxBufferSize: 1024 * 1024
  });
  let closed = false;

  // Closes the MCP connection and its child process once.
  async function close() {
    if (closed) {
      return;
    }

    closed = true;
    await client.close();
  }

  try {
    await client.connect(transport);

    const { tools } = await client.listTools();

    if (!tools.some((tool) => tool.name === 'search_events')) {
      throw new Error('Missing event search tool.');
    }
  } catch {
    await close();
    throw new Error('MCP event search could not start.');
  }

  // Validates arguments and returns the structured MCP query result.
  async function searchEvents(input) {
    const validation = eventToolSchema.safeParse(input);

    if (!validation.success) {
      return {
        status: 'invalid_arguments',
        issues: validation.error.issues.map(({ path, message }) => ({
          path,
          message
        }))
      };
    }

    if (closed) {
      throw new Error('MCP event search is closed.');
    }

    try {
      const response = await client.callTool({
        name: 'search_events',
        arguments: validation.data
      });
      const result = response.structuredContent;

      if (
        response.isError ||
        result?.status !== 'success' ||
        result.baseDate !== baseDate ||
        result.timeZone !== timeZone ||
        !Array.isArray(result.events)
      ) {
        throw new Error('Invalid MCP event response.');
      }

      return result;
    } catch {
      throw new Error('MCP event search failed.');
    }
  }

  return { searchEvents, close };
}
