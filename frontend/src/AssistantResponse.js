import { createElement } from 'react';
import Markdown from 'react-markdown';

const allowedElements = [
  'p',
  'strong',
  'em',
  'ul',
  'ol',
  'li',
  'br',
  'code',
  'pre',
  'blockquote',
  'h1',
  'h2',
  'h3',
  'h4',
  'hr'
];

// Renders assistant Markdown using a limited set of safe presentation elements.
export default function AssistantResponse({ content }) {
  return createElement(
    'div',
    { className: 'assistant-response' },
    createElement(
      Markdown,
      {
        skipHtml: true,
        allowedElements,
        unwrapDisallowed: true
      },
      content
    )
  );
}
