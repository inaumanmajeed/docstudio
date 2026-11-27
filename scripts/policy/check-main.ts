import { execFileSync } from 'node:child_process';
import { validateMainContents } from './main-rules.js';

const ref = process.argv[2] ?? 'origin/main';

function git(args: string[]): string {
  return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

try {
  git(['rev-parse', '--verify', '--quiet', `${ref}^{commit}`]);
} catch {
  console.log(`main contents: ${ref} not found, nothing to check`);
  process.exit(0);
}

const files = git(['ls-tree', '-r', '--name-only', ref])
  .split('\n')
  .filter((f) => f.length > 0);
const problems = validateMainContents(files);
for (const p of problems) console.error(`FAIL ${p}`);
if (problems.length > 0) {
  console.error(`main contents: ${String(problems.length)} violation(s) in ${ref}`);
  process.exit(1);
}
console.log(`main contents: OK (${String(files.length)} files in ${ref})`);
