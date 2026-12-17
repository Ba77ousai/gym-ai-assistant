import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import express from 'express';
import { readServerConfig } from '../config/server-config.js';

// Verifies direct connections ignore forwarding headers and bounded trust uses the nearest hop.
test('resolves request IP according to the configured proxy hop count', async () => {
  for (const value of ['0', '1']) {
    const app = express();
    const { trustProxyHops } = readServerConfig({
      TRUST_PROXY_HOPS: value
    });

    app.set('trust proxy', trustProxyHops);
    app.get('/', (request, response) => {
      response.json({ ip: request.ip });
    });

    const server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');

    try {
      const response = await fetch(
        `http://127.0.0.1:${server.address().port}/`,
        {
          headers: {
            'X-Forwarded-For': '198.51.100.99, 203.0.113.10'
          }
        }
      );

      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), {
        ip: value === '0' ? '127.0.0.1' : '203.0.113.10'
      });
    } finally {
      await new Promise((resolve, reject) => {
        server.close((error) => {
          if (error) {
            reject(error);
          } else {
            resolve();
          }
        });
      });
    }
  }
});
