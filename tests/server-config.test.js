import test from 'node:test';
import assert from 'node:assert/strict';
import { readServerConfig } from '../config/server-config.js';

// Verifies default settings and valid port boundaries.
test('reads default server settings and valid ports', () => {
  assert.deepEqual(readServerConfig({}), {
    port: 3000,
    nodeEnv: 'development',
    secureCookies: false,
    trustProxyHops: 0
  });

  for (const port of ['1', '3000', '65535']) {
    assert.equal(readServerConfig({ PORT: port }).port, Number(port));
  }
});

// Verifies invalid ports cannot reach server startup.
test('rejects invalid server ports', () => {
  for (const port of ['', '0', '-1', '65536', '1.5', 'invalid', 'Infinity']) {
    assert.throws(
      () => readServerConfig({ PORT: port }),
      {
        name: 'Error',
        message: 'PORT must be an integer between 1 and 65535.'
      }
    );
  }
});

// Verifies secure cookies are enabled only in the supported production mode.
test('selects cookie security from the validated runtime mode', () => {
  for (const nodeEnv of ['development', 'test', 'production']) {
    assert.deepEqual(readServerConfig({ NODE_ENV: nodeEnv }), {
      port: 3000,
      nodeEnv,
      secureCookies: nodeEnv === 'production',
      trustProxyHops: 0
    });
  }
});

// Verifies unsupported runtime modes are rejected rather than silently accepted.
test('rejects invalid runtime modes', () => {
  for (const nodeEnv of ['', 'prod', 'Production', 'unknown', 42]) {
    assert.throws(
      () => readServerConfig({ NODE_ENV: nodeEnv }),
      {
        name: 'Error',
        message: 'NODE_ENV must be development, test, or production.'
      }
    );
  }
});

// Verifies only explicitly supported proxy hop counts are accepted.
test('accepts supported trusted proxy hop counts', () => {
  for (const value of ['0', '1', '2', '3', '4', '5']) {
    assert.equal(
      readServerConfig({ TRUST_PROXY_HOPS: value }).trustProxyHops,
      Number(value)
    );
  }
});

// Verifies invalid proxy settings cannot silently enable broad trust.
test('rejects invalid trusted proxy hop counts', () => {
  for (const value of ['', '-1', '6', '1.5', 'true', ' 1 ', '01', 1, true]) {
    assert.throws(
      () => readServerConfig({ TRUST_PROXY_HOPS: value }),
      {
        name: 'Error',
        message: 'TRUST_PROXY_HOPS must be an integer between 0 and 5.'
      }
    );
  }
});
