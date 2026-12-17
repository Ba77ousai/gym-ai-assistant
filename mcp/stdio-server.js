import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { createDemoData } from '../services/demo-service.js';
import { createGymMcpServer } from './gym-mcp-server.js';

// Starts the MCP server using an explicit reference instant and time zone.
async function main() {
  const instant = Temporal.Instant.from(process.argv[2]);
  const timeZone = process.argv[3] ?? 'America/Asuncion';
  const demo = await createDemoData(instant, timeZone);

  serveStdio(() => createGymMcpServer(demo));
}

main().catch(() => {
  console.error('MCP server failed to start.');
  process.exitCode = 1;
});
