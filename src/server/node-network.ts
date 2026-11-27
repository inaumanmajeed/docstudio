import { lookup } from 'node:dns/promises';
import { request } from 'node:https';
import type { NetworkAdapter } from './types.js';

export function createNodeNetwork(): NetworkAdapter {
  return {
    async lookup(hostname): Promise<readonly string[]> {
      const results = await lookup(hostname, { all: true });
      return results.map((entry) => entry.address);
    },
    get(options) {
      return new Promise((resolve, reject) => {
        const req = request(
          {
            host: options.address,
            servername: options.hostname,
            port: options.port,
            path: options.path,
            method: 'GET',
            headers: { host: options.hostname, accept: 'image/*', 'user-agent': 'docstudio-pdf' },
            timeout: options.timeoutMs,
          },
          (response) => {
            const chunks: Buffer[] = [];
            let size = 0;
            response.on('data', (chunk: Buffer) => {
              size += chunk.length;
              if (size > options.maxBytes) {
                req.destroy(new Error('too large'));
                return;
              }
              chunks.push(chunk);
            });
            response.on('end', () => {
              const type = response.headers['content-type'];
              resolve({
                status: response.statusCode ?? 0,
                contentType: typeof type === 'string' ? type : '',
                body: new Uint8Array(Buffer.concat(chunks)),
              });
            });
            response.on('error', reject);
          },
        );
        req.on('timeout', () => {
          req.destroy(new Error('timeout'));
        });
        req.on('error', reject);
        req.end();
      });
    },
  };
}
