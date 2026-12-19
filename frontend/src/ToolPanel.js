import { createElement as h } from 'react';
import { translations } from './translations.js';

// Formats argument values without hiding false, zero, or unspecified filters.
function formatToolValue(value, text) {
  if (value === null || value === undefined) {
    return text.notSpecified;
  }

  if (typeof value === 'boolean') {
    return value ? text.yes : text.no;
  }

  return String(value);
}

// Returns a translated label or the original field identifier.
function getLabel(labels, key) {
  return Object.hasOwn(labels, key) ? labels[key] : key;
}

// Renders a collapsed execution summary with translated tool details.
export default function ToolPanel({ tools, language }) {
  if (tools.length === 0) {
    return null;
  }

  const text = translations[language];

  return h(
    'details',
    { className: 'tool-details' },
    h(
      'summary',
      null,
      h('span', null, `${text.toolsUsed} · ${tools.length}`),
      h('code', null, tools.map((tool) => tool.name).join(', '))
    ),
    h(
      'div',
      { className: 'tool-cards' },
      tools.map((tool) => {
        const argumentsList = Object.entries(tool.arguments);
        const counts = Object.entries(tool.result).filter(
          ([key]) => Object.hasOwn(text.toolCounts, key)
        );

        return h(
          'article',
          { key: tool.callId, className: 'tool-card' },
          h(
            'header',
            { className: 'tool-card-heading' },
            h('strong', null, getLabel(text.toolNames, tool.name)),
            h(
              'span',
              {
                className: 'tool-status',
                'data-status': tool.result.status
              },
              getLabel(text.toolStatuses, tool.result.status)
            )
          ),
          h('code', { className: 'tool-code' }, tool.name),
          h('h3', null, text.arguments),
          argumentsList.length === 0
            ? h('p', null, text.noArguments)
            : h(
                'dl',
                { className: 'tool-values' },
                argumentsList.map(([key, value]) =>
                  h(
                    'div',
                    { key },
                    h('dt', null, getLabel(text.toolFields, key)),
                    h('dd', null, formatToolValue(value, text))
                  )
                )
              ),
          counts.length > 0 &&
            h(
              'dl',
              { className: 'tool-values tool-counts' },
              counts.map(([key, value]) =>
                h(
                  'div',
                  { key },
                  h('dt', null, text.toolCounts[key]),
                  h('dd', null, String(value))
                )
              )
            )
        );
      })
    )
  );
}
