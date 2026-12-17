import test from 'node:test';
import assert from 'node:assert/strict';
import { parseToolArguments } from '../tools/tool-arguments.js';

// Verifies valid JSON objects are converted into query input.
test('parses valid tool arguments', () => {
  assert.deepEqual(
    parseToolArguments('{"name":"James Parker"}'),
    { status: 'success', input: { name: 'James Parker' } }
  );
});

// Verifies syntactically valid JSON remains separate from query schema validation.
test('parses JSON values without applying query rules', () => {
  for (const [raw, input] of [
    ['null', null],
    ['[]', []],
    ['42', 42],
    ['true', true]
  ]) {
    assert.deepEqual(parseToolArguments(raw), {
      status: 'success',
      input
    });
  }
});

// Verifies malformed and empty JSON produce structured syntax errors.
test('rejects malformed JSON arguments', () => {
  for (const raw of ['', '   ', '{"name":}', '{} trailing']) {
    assert.deepEqual(parseToolArguments(raw), {
      status: 'invalid_arguments',
      issues: [{
        path: [],
        message: 'Tool arguments must contain valid JSON.'
      }]
    });
  }
});

// Verifies non-string values and oversized text are rejected before parsing.
test('rejects invalid argument types and excessive lengths', () => {
  for (const raw of [
    undefined, null, 42, {}, [], ' '.repeat(10001)
  ]) {
    assert.deepEqual(parseToolArguments(raw), {
      status: 'invalid_arguments',
      issues: [{
        path: [],
        message: 'Tool arguments must be a JSON string of at most 10000 characters.'
      }]
    });
  }
});

// Verifies the maximum permitted length is inclusive.
test('accepts valid JSON at the argument length limit', () => {
  const raw = JSON.stringify('a'.repeat(9998));

  assert.equal(raw.length, 10000);
  assert.deepEqual(parseToolArguments(raw), {
    status: 'success',
    input: 'a'.repeat(9998)
  });
});
