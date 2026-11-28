import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const file = readFileSync(
  join(import.meta.dirname, '..', '..', 'examples/host/Dockerfile'),
  'utf8',
);
const lines = file.split('\n').map((line) => line.trim());
const ignore = readFileSync(join(import.meta.dirname, '..', '..', '.dockerignore'), 'utf8');

describe('container file', () => {
  it('pins every base image to an exact version', () => {
    const bases = lines.filter((line) => line.startsWith('FROM '));
    expect(bases).toHaveLength(2);
    for (const line of bases) {
      expect(line).toMatch(/^FROM node:\d+\.\d+\.\d+-[a-z0-9-]+( AS [a-z]+)?$/);
      expect(line).not.toContain('latest');
    }
  });

  it('runs as a numeric non-root user and never disables the sandbox by default', () => {
    const users = lines.filter((line) => line.startsWith('USER '));
    expect(users).toEqual(['USER 10001']);
    expect(file).not.toContain('--no-sandbox');
    expect(file).not.toMatch(/CHROMIUM_NO_SANDBOX/);
  });

  it('declares a health check, one port and a data volume', () => {
    expect(lines.some((line) => line.startsWith('HEALTHCHECK '))).toBe(true);
    expect(file).toContain('/healthz');
    expect(lines.filter((line) => line.startsWith('EXPOSE '))).toEqual(['EXPOSE 8080']);
    expect(lines).toContain('VOLUME /data');
  });

  it('carries no secrets, comments or latest tags, and installs without scripts', () => {
    expect(file).not.toMatch(/API_TOKEN|PASSWORD|SECRET|KEY=/i);
    expect(lines.filter((line) => line.startsWith('#'))).toEqual([]);
    expect(file).toContain('--ignore-scripts');
    expect(file).not.toMatch(/:latest|ADD http/);
  });

  it('keeps secrets and build output out of the build context', () => {
    for (const entry of ['.env', 'node_modules', '.git', 'host-dist']) {
      expect(ignore.split('\n')).toContain(entry);
    }
  });
});
