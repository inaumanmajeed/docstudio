import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';

const here = join(import.meta.dirname, '..');
const app = join(here, '..', '..', 'examples', 'integration', 'medical-report-studio');
const TYPES: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
};

export interface Harness {
  readonly url: string;
  readonly out: string;
  close(): Promise<void>;
}

export async function startHarness(options: {
  readonly name: string;
  readonly port: number;
}): Promise<Harness> {
  const out = join(here, 'artifacts', options.name);
  execFileSync(
    join(app, 'node_modules', '.bin', 'vite'),
    ['build', '--outDir', out, '--emptyOutDir', '--logLevel', 'silent'],
    { cwd: app, stdio: 'ignore' },
  );
  const server = createServer((request, response) => {
    const path = (request.url ?? '/').split('?')[0] ?? '/';
    const file = path === '/' ? 'index.html' : path.slice(1);
    if (request.method !== 'GET' || (!/^[A-Za-z0-9._/-]+$/.test(file) && !file.includes('..'))) {
      response.writeHead(404).end();
      return;
    }
    readFile(join(out, file)).then(
      (body) => {
        response.writeHead(200, {
          'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
        });
        response.end(body);
      },
      () => {
        response.writeHead(404).end();
      },
    );
  });
  await new Promise<void>((resolve) => server.listen(options.port, '127.0.0.1', resolve));
  return {
    url: `http://127.0.0.1:${String(options.port)}/`,
    out,
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => {
          resolve();
        });
      }),
  };
}
