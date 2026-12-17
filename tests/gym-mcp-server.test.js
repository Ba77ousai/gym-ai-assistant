import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { createDemoData } from '../services/demo-service.js';
import { queryEventsFromTool } from '../queries/events-tool-query.js';

const referenceInstant = '2026-12-07T12:00:00Z';
const serverPath = fileURLToPath(
  new URL('../mcp/stdio-server.js', import.meta.url)
);

// Connects a real MCP client to a child process and schedules its shutdown.
async function connectMcp(t) {
  const client = new Client({
    name: 'gym-integration-test',
    version: '1.0.0'
  });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [serverPath, referenceInstant, 'America/Asuncion']
  });

  t.after(async () => {
    await client.close();
  });

  await client.connect(transport);

  return client;
}

// Verifies the MCP server advertises only the intended read-only tool.
test('advertises the event search tool through MCP', {
  timeout: 15000
}, async (t) => {
  const client = await connectMcp(t);
  const result = await client.listTools();

  assert.deepEqual(
    result.tools.map((tool) => tool.name),
    ['search_events']
  );

  const tool = result.tools[0];

  assert.equal(tool.annotations.readOnlyHint, true);
  assert.deepEqual(
    tool.inputSchema.required,
    ['name', 'date', 'availableOnly']
  );
  assert.equal(tool.inputSchema.additionalProperties, false);
});

// Verifies MCP calls return the same records and local schedules as direct queries.
test('matches direct event queries through the MCP transport', {
  timeout: 15000
}, async (t) => {
  const client = await connectMcp(t);
  const demo = await createDemoData(referenceInstant);
  const inputs = [
    { name: null, date: null, availableOnly: null },
    { name: null, date: '2026-12-08', availableOnly: true },
    { name: ' Yoga ', date: null, availableOnly: false },
    { name: 'Swimming', date: null, availableOnly: null }
  ];

  for (const input of inputs) {
    const result = await client.callTool({
      name: 'search_events',
      arguments: input
    });
    const expected = queryEventsFromTool(input, demo);

    assert.notEqual(result.isError, true);
    assert.deepEqual(result.structuredContent, expected);
    assert.equal(result.content[0].type, 'text');
    assert.deepEqual(JSON.parse(result.content[0].text), expected);
  }

  const yoga = await client.callTool({
    name: 'search_events',
    arguments: { name: 'Yoga', date: null, availableOnly: null }
  });

  assert.equal(
    yoga.structuredContent.events[0].localStart,
    '2026-12-08T18:00'
  );
  assert.equal(
    yoga.structuredContent.events[0].timeZone,
    'America/Asuncion'
  );
});

// Verifies invalid arguments are rejected through the MCP tool contract.
test('rejects invalid event arguments through MCP', {
  timeout: 15000
}, async (t) => {
  const client = await connectMcp(t);

  for (const input of [
    {},
    { name: null, date: null, availableOnly: 'true' },
    { name: null, date: '2026-02-30', availableOnly: null },
    { name: null, date: null, availableOnly: null, extra: true }
  ]) {
    const result = await client.callTool({
      name: 'search_events',
      arguments: input
    });

    assert.equal(result.isError, true);
  }
});

// Verifies names outside the registered MCP tool set cannot be executed.
test('rejects unknown MCP tools', {
  timeout: 15000
}, async (t) => {
  const client = await connectMcp(t);

  await assert.rejects(() => client.callTool({
    name: 'unknown_tool',
    arguments: {}
  }));
});
