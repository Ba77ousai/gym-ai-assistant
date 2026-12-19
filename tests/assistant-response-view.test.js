import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import AssistantResponse from '../frontend/src/AssistantResponse.js';

// Verifies assistant text becomes readable paragraphs, emphasis, and lists.
test('renders assistant Markdown as formatted React content', () => {
  const html = renderToStaticMarkup(
    createElement(AssistantResponse, {
      content: 'Available **classes**:\n\n- Strength Training\n- Yoga'
    })
  );

  assert.ok(html.includes('class="assistant-response"'));
  assert.ok(html.includes('<strong>classes</strong>'));
  assert.ok(html.includes('<p>'));
  assert.ok(html.includes('<ul>'));
  assert.ok(html.includes('<li>Strength Training</li>'));
  assert.ok(html.includes('<li>Yoga</li>'));
  assert.ok(!html.includes('**classes**'));
});

// Verifies untrusted content cannot inject HTML, images, or navigable links.
test('omits raw HTML and external media while retaining safe text', () => {
  const html = renderToStaticMarkup(
    createElement(AssistantResponse, {
      content: [
        '<script>alert("unsafe")</script>',
        '',
        '<img src="invalid" onerror="alert(1)">',
        '',
        '![Tracking](https://example.com/tracking.png)',
        '',
        '[Open site](javascript:alert(1))',
        '',
        '**Safe content**'
      ].join('\n')
    })
  );

  assert.ok(html.includes('<strong>Safe content</strong>'));
  assert.ok(html.includes('Open site'));
  assert.ok(!html.includes('<script'));
  assert.ok(!html.includes('<img'));
  assert.ok(!html.includes('<a '));
  assert.ok(!html.includes('onerror='));
  assert.ok(!html.includes('javascript:'));
  assert.ok(!html.includes('tracking.png'));
});
