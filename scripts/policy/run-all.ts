import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkBoundaries, findModuleCycles } from './boundary-rules.js';
import { checkRootManifest, checkWorkspaceMember } from './packaging-rules.js';
import { validateBranchName } from './git-rules.js';
import { isTextFile, listRepoFiles, readTextFile, repoRoot, type Violation } from './lib.js';
import { validateStructure } from './structure-rules.js';
import { findComments } from './comment-rules.js';
import { findAttribution, findEmDashes, findLegacyName, findSecrets } from './text-rules.js';

const root = repoRoot();
const violations: Violation[] = [];
const files = listRepoFiles(root);

const structureOnly = process.argv.includes('--structure-only');
for (const message of validateStructure(files)) {
  violations.push({ rule: 'structure', file: '.', line: 0, message });
}
if (structureOnly) report();

const sources: { path: string; content: string }[] = [];
for (const file of files) {
  if (!isTextFile(root, file)) continue;
  const content = readTextFile(root, file);
  const isPolicyCode = file.startsWith('scripts/policy/');
  for (const f of findEmDashes(content)) {
    violations.push({ rule: 'no-em-dash', file, line: f.line, message: f.detail });
  }
  for (const f of findComments(file, content)) {
    violations.push({ rule: 'no-comments', file, line: f.line, message: f.detail });
  }
  if (!isPolicyCode) {
    for (const f of findLegacyName(content)) {
      violations.push({ rule: 'naming', file, line: f.line, message: f.detail });
    }
    for (const f of findAttribution(content)) {
      violations.push({ rule: 'no-attribution', file, line: f.line, message: f.detail });
    }
    for (const f of findSecrets(content)) {
      violations.push({ rule: 'no-secrets', file, line: f.line, message: f.detail });
    }
  }
  if (/^(src|examples)\/.+\.(ts|tsx|js|mjs)$/.test(file)) sources.push({ path: file, content });
}

for (const message of checkBoundaries(sources)) {
  violations.push({ rule: 'boundaries', file: '.', line: 0, message });
}

for (const message of findModuleCycles()) {
  violations.push({ rule: 'boundaries', file: '.', line: 0, message });
}

for (const file of files) {
  if (!/(^|\/)package\.json$/.test(file)) continue;
  const parsed: unknown = JSON.parse(readFileSync(join(root, file), 'utf8'));
  const problems =
    file === 'package.json' ? checkRootManifest(parsed) : checkWorkspaceMember(file, parsed);
  for (const message of problems) {
    violations.push({ rule: 'packaging', file, line: 0, message });
  }
}

const branch = process.env['GITHUB_HEAD_REF'] ?? process.env['GITHUB_REF_NAME'];
if (branch !== undefined && branch.length > 0 && !branch.includes('/merge')) {
  for (const message of validateBranchName(branch)) {
    violations.push({ rule: 'branch-name', file: '.', line: 0, message });
  }
}

report();

function report(): never {
  if (violations.length > 0) {
    for (const v of violations) {
      const where = v.line > 0 ? `${v.file}:${String(v.line)}` : v.file;
      console.error(`FAIL [${v.rule}] ${where} ${v.message}`);
    }
    console.error(`policy: ${String(violations.length)} violation(s)`);
    process.exit(1);
  }
  console.log('policy: OK');
  process.exit(0);
}
