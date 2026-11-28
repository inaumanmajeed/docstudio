import { timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import {
  launchPlaywright,
  type BrowserLike,
  type HostRequestLike,
} from '../../../src/server/index.js';
import { parseConfig, type Environment, type HostConfig } from './config.js';
import { createExampleHost } from './server.js';

export interface RunningHost {
  readonly port: number;
  stop(): Promise<void>;
}

function tokenMatches(expected: string, header: string | string[] | undefined): boolean {
  if (typeof header !== 'string' || !header.startsWith('Bearer ')) return false;
  const given = Buffer.from(header.slice('Bearer '.length));
  const wanted = Buffer.from(expected);
  return given.length === wanted.length && timingSafeEqual(given, wanted);
}

export interface StartOverrides {
  readonly launchBrowser?: () => Promise<BrowserLike>;
}

export async function startHost(
  config: HostConfig,
  overrides: StartOverrides = {},
): Promise<RunningHost> {
  const token = config.apiToken;
  const bundlePath = config.appBundlePath;
  const host = await createExampleHost({
    directory: config.dataDirectory,
    limits: {
      concurrency: config.pdfConcurrency,
      queueSize: config.pdfQueue,
      jobTimeoutMs: config.pdfTimeoutMs,
    },
    launchBrowser:
      overrides.launchBrowser ??
      (() => launchPlaywright(config.noSandbox ? { args: ['--no-sandbox'] } : undefined)),
    ...(token === undefined
      ? {}
      : {
          authorize: (request: HostRequestLike) =>
            tokenMatches(token, request.headers['authorization']),
        }),
    ...(bundlePath === undefined ? {} : { appBundle: () => readFile(bundlePath, 'utf8') }),
  });
  const server = createServer(host.handler);
  server.requestTimeout = 120_000;
  server.headersTimeout = 20_000;
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(config.port, config.host, () => {
      server.off('error', reject);
      resolve();
    });
  });
  const address = server.address();
  const port = typeof address === 'object' && address !== null ? address.port : config.port;
  let stopping: Promise<void> | undefined;
  const stop = (): Promise<void> => {
    stopping ??= (async (): Promise<void> => {
      const closed = new Promise<void>((resolve) => {
        server.close(() => {
          resolve();
        });
      });
      server.closeIdleConnections();
      const deadline = setTimeout(() => {
        server.closeAllConnections();
      }, config.shutdownGraceMs);
      await host.close();
      await closed;
      clearTimeout(deadline);
    })();
    return stopping;
  };
  return { port, stop };
}

export async function run(
  env: Environment,
  log: (line: string) => void,
): Promise<RunningHost | undefined> {
  const parsed = parseConfig(env);
  if (!parsed.ok) {
    for (const error of parsed.errors) log(`configuration error: ${error}`);
    return undefined;
  }
  const running = await startHost(parsed.config);
  log(`listening on ${parsed.config.host}:${String(running.port)}`);
  return running;
}
