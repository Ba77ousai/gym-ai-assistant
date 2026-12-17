import test from 'node:test';
import assert from 'node:assert/strict';
import { readEventSearchMode } from '../config/event-search-config.js';
import { createMcpEventSearch } from '../mcp/event-search-client.js';
import { createDemoData } from '../services/demo-service.js';
import { queryEventsFromTool } from '../queries/events-tool-query.js';

// Verifies the default mode and rejection of unsupported configuration.
test('validates event search execution modes', () => {
  assert.equal(readEventSearchMode({}), 'direct');
  assert.equal(readEventSearchMode({ EVENT_SEARCH_MODE: 'direct' }), 'direct');
  assert.equal(readEventSearchMode({ EVENT_SEARCH_MODE: 'mcp' }), 'mcp');

  for (const mode of ['', 'MCP', 'unknown', 42]) {
    assert.throws(
      () => readEventSearchMode({ EVENT_SEARCH_MODE: mode }),
      { message: 'EVENT_SEARCH_MODE must be direct or mcp.' }
    );
  }
});

// Verifies the application adapter preserves results and supports explicit closure.
test('queries MCP events and closes the adapter safely', {
  timeout: 15000
}, async (t) => {
  const instant = '2026-12-07T12:00:00Z';
  const demo = await createDemoData(instant);
  const adapter = await createMcpEventSearch(instant, demo.timeZone);

  t.after(adapter.close);

  const input = {
    name: null,
    date: '2026-12-08',
    availableOnly: true
  };

  assert.deepEqual(
    await adapter.searchEvents(input),
    queryEventsFromTool(input, demo)
  );

  await adapter.close();
  await adapter.close();

  await assert.rejects(
    () => adapter.searchEvents(input),
    { message: 'MCP event search is closed.' }
  );
});

// Verifies invalid arguments retain the direct query validation contract.
test('rejects invalid arguments before requesting MCP results', {
  timeout: 15000
}, async (t) => {
  const adapter = await createMcpEventSearch(
    '2026-12-07T12:00:00Z',
    'America/Asuncion'
  );

  t.after(adapter.close);

  for (const input of [
    {},
    { name: null, date: null, availableOnly: 'true' },
    { name: null, date: '2026-02-30', availableOnly: null }
  ]) {
    assert.deepEqual(
      await adapter.searchEvents(input),
      queryEventsFromTool(input, undefined)
    );
  }
});
