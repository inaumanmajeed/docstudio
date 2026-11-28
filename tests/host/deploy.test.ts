import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { parseConfig } from '../../examples/host/src/config.js';
import { run, startHost, type RunningHost } from '../../examples/host/src/main.js';
import { launchPlaywright } from '../../src/server/index.js';

const directories: string[] = [];
const hosts: RunningHost[] = [];

afterEach(async () => {
  for (const host of hosts.splice(0)) await host.stop();
  for (const directory of directories.splice(0))
    await rm(directory, { recursive: true, force: true });
});

async function temporary(): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), 'docstudio-deploy-'));
  directories.push(directory);
  return directory;
}

function configFor(directory: string, extra: Record<string, string> = {}) {
  const parsed = parseConfig({ DATA_DIR: directory, PORT: '1', HOST: '127.0.0.1', ...extra });
  if (!parsed.ok) throw new Error(parsed.errors.join('; '));
  return { ...parsed.config, port: 0 };
}

describe('configuration', () => {
  it('applies defaults and requires the data directory', () => {
    expect(parseConfig({})).toEqual({ ok: false, errors: ['DATA_DIR is required'] });
    const parsed = parseConfig({ DATA_DIR: '/data' });
    expect(parsed).toMatchObject({
      ok: true,
      config: {
        port: 8080,
        host: '127.0.0.1',
        pdfConcurrency: 2,
        pdfQueue: 16,
        pdfTimeoutMs: 60_000,
        noSandbox: false,
        shutdownGraceMs: 20_000,
        apiToken: undefined,
      },
    });
  });

  it('rejects every invalid value with a named message and never echoes secrets', () => {
    const result = parseConfig({
      DATA_DIR: '/data',
      PORT: '70000',
      HOST: 'bad host',
      API_TOKEN: 'short',
      PDF_CONCURRENCY: '0',
      PDF_QUEUE: 'x',
      PDF_TIMEOUT_MS: '5',
      CHROMIUM_NO_SANDBOX: 'yes',
      SHUTDOWN_GRACE_MS: '999999',
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors).toHaveLength(8);
      expect(result.errors.join('\n')).not.toContain('short');
      expect(result.errors.join('\n')).toContain('PORT');
      expect(result.errors.join('\n')).toContain('CHROMIUM_NO_SANDBOX');
    }
  });

  it('accepts a strong token and the sandbox flag', () => {
    const result = parseConfig({
      DATA_DIR: '/data',
      API_TOKEN: 'a'.repeat(32),
      CHROMIUM_NO_SANDBOX: 'true',
    });
    expect(result).toMatchObject({ ok: true, config: { noSandbox: true } });
  });

  it('fails fast without listening when the configuration is invalid', async () => {
    const lines: string[] = [];
    const running = await run({}, (line) => lines.push(line));
    expect(running).toBeUndefined();
    expect(lines).toEqual(['configuration error: DATA_DIR is required']);
  });
});

describe('running host', () => {
  it('answers health and readiness and enforces the token', async () => {
    const directory = await temporary();
    const token = 't'.repeat(24);
    const host = await startHost(configFor(directory, { API_TOKEN: token }));
    hosts.push(host);
    const base = `http://127.0.0.1:${String(host.port)}`;
    expect((await fetch(`${base}/healthz`)).status).toBe(200);
    expect((await fetch(`${base}/readyz`)).status).toBe(200);
    expect((await fetch(`${base}/api/templates`)).status).toBe(401);
    expect(
      (
        await fetch(`${base}/api/templates`, {
          headers: { authorization: `Bearer ${'x'.repeat(24)}` },
        })
      ).status,
    ).toBe(401);
    expect(
      (await fetch(`${base}/api/templates`, { headers: { authorization: `Bearer ${token}` } }))
        .status,
    ).toBe(200);
  });

  it('finishes a running job before shutting down and then refuses connections', async () => {
    const directory = await temporary();
    let launched: (() => void) | undefined;
    const started = new Promise<void>((resolve) => {
      launched = resolve;
    });
    const host = await startHost(configFor(directory), {
      launchBrowser: async () => {
        launched?.();
        return launchPlaywright();
      },
    });
    const base = `http://127.0.0.1:${String(host.port)}`;
    const template = {
      schemaVersion: '1.0.0',
      body: [{ id: 't', type: 'text', content: ['Bye'] }],
    };
    const saved = await fetch(`${base}/api/templates/doc`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json', 'if-match': '0' },
      body: JSON.stringify(template),
    });
    expect(saved.status).toBe(200);
    const pending = fetch(`${base}/api/pdf`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ templateId: 'doc' }),
    });
    await started;
    await host.stop();
    const response = await pending;
    expect(response.status).toBe(200);
    expect(
      Buffer.from(await response.arrayBuffer())
        .subarray(0, 5)
        .toString('latin1'),
    ).toBe('%PDF-');
    await expect(fetch(`${base}/healthz`)).rejects.toThrow();
  });
});
