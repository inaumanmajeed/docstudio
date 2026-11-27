import { execFileSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';

export interface Violation {
  readonly rule: string;
  readonly file: string;
  readonly line: number;
  readonly message: string;
}

const BINARY_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.webp',
  '.pdf',
  '.woff',
  '.woff2',
  '.ttf',
  '.otf',
  '.ico',
  '.zip',
  '.gz',
]);

const MAX_TEXT_BYTES = 5 * 1024 * 1024;

export function repoRoot(): string {
  return execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
}

export function listRepoFiles(root: string): string[] {
  const out = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '-z'], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  return out.split('\0').filter((p) => p.length > 0);
}

export function isTextFile(root: string, relPath: string): boolean {
  if (BINARY_EXTENSIONS.has(extname(relPath).toLowerCase())) return false;
  try {
    return statSync(join(root, relPath)).size <= MAX_TEXT_BYTES;
  } catch {
    return false;
  }
}

export function readTextFile(root: string, relPath: string): string {
  return readFileSync(join(root, relPath), 'utf8');
}

export function lineOf(text: string, index: number): number {
  let line = 1;
  for (let i = 0; i < index; i += 1) {
    if (text.charCodeAt(i) === 10) line += 1;
  }
  return line;
}
