import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { validateCommitMessage } from './git-rules.js';

const [mode, value] = process.argv.slice(2).filter((arg) => arg !== '--');
let failed = false;

if (mode === '--file' && value !== undefined) {
  const problems = validateCommitMessage(readFileSync(value, 'utf8').replace(/^#.*$/gm, '').trim());
  for (const p of problems) console.error(`commit message: ${p}`);
  failed = problems.length > 0;
} else if (mode === '--range' && value !== undefined) {
  const [base = '', head = ''] = value.split('..');
  const baseKnown = spawnSync('git', ['cat-file', '-e', `${base}^{commit}`]).status === 0;
  const selection = baseKnown ? [value] : ['-1', head];
  const log = execFileSync('git', ['log', '--format=%H%x1f%B%x1e', ...selection], {
    encoding: 'utf8',
  });
  for (const record of log.split('\x1e')) {
    const [hash, body] = record.trim().split('\x1f');
    if (hash === undefined || body === undefined) continue;
    for (const p of validateCommitMessage(body.trim())) {
      console.error(`commit ${hash.slice(0, 9)}: ${p}`);
      failed = true;
    }
  }
} else {
  console.error('usage: check-commits.ts --file <path> | --range <base>..<head>');
  process.exit(2);
}
process.exit(failed ? 1 : 0);
