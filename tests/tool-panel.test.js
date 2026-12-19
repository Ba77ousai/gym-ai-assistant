import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ToolPanel from '../frontend/src/ToolPanel.js';

// Verifies labels are translated and meaningful falsy values remain visible.
test('renders translated tool arguments and zero results', () => {
  const tools = [{
    callId: 'call-events',
    name: 'search_events',
    arguments: { name: null, availableOnly: false },
    result: { status: 'success', eventCount: 0 }
  }];

  for (const language of ['en', 'es']) {
    const html = renderToStaticMarkup(
      createElement(ToolPanel, { tools, language })
    );

    assert.ok(html.includes('search_events'));
    assert.ok(html.includes('<dd>0</dd>'));
    assert.ok(html.includes('<dd>No</dd>'));
    assert.ok(html.includes(
      language === 'en' ? 'Not specified' : 'Sin especificar'
    ));
    assert.ok(html.includes(
      language === 'en' ? 'Search classes' : 'Buscar clases'
    ));
    assert.ok(!html.includes('<details open'));
  }
});

// Verifies ambiguity is presented as clarification rather than ordinary success.
test('distinguishes ambiguous tool results', () => {
  const html = renderToStaticMarkup(
    createElement(ToolPanel, {
      language: 'en',
      tools: [{
        callId: 'call-customer',
        name: 'get_upcoming_bookings_by_name',
        arguments: { name: '<script>unsafe</script>' },
        result: { status: 'ambiguous', candidateCount: 2 }
      }]
    })
  );

  assert.ok(html.includes('data-status="ambiguous"'));
  assert.ok(html.includes('Clarification needed'));
  assert.ok(html.includes('<dd>2</dd>'));
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(!html.includes('<script>'));
});

// Verifies responses without executed tools do not show an empty panel.
test('omits the panel when no tools were executed', () => {
  assert.equal(
    renderToStaticMarkup(
      createElement(ToolPanel, { tools: [], language: 'en' })
    ),
    ''
  );
});
