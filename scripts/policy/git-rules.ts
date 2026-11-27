import { findAttribution, findEmDashes } from './text-rules.js';

const COMMIT_TYPES = [
  'feat',
  'fix',
  'docs',
  'test',
  'build',
  'ci',
  'refactor',
  'perf',
  'chore',
  'style',
  'revert',
];

const COMMIT_HEADER = new RegExp(`^(${COMMIT_TYPES.join('|')})(\\([a-z0-9-]+\\))?!?: \\S.{0,98}$`);

export function validateCommitMessage(message: string): string[] {
  const problems: string[] = [];
  const header = message.split('\n')[0] ?? '';
  if (/^(Merge |Revert ")/.test(header)) return problems;
  if (!COMMIT_HEADER.test(header)) {
    problems.push(
      `header must match "<type>(<scope>): <subject>" with type in [${COMMIT_TYPES.join(', ')}] and at most 100 characters: "${header}"`,
    );
  }
  for (const finding of findAttribution(message)) problems.push(finding.detail);
  for (const finding of findEmDashes(message)) problems.push(finding.detail);
  return problems;
}

const BRANCH_PATTERNS: readonly RegExp[] = [
  /^main$/,
  /^phase\/[0-6]-[a-z0-9]+(-[a-z0-9]+)*$/,
  /^(feat|fix|docs|test|build|ci|refactor|chore|perf)\/[a-z0-9]+(-[a-z0-9]+)*$/,
];

export function validateBranchName(name: string): string[] {
  if (BRANCH_PATTERNS.some((p) => p.test(name))) return [];
  return [
    `branch "${name}" must be main, phase/<0-6>-<slug>, or <type>/<slug> (lowercase, digits, hyphens)`,
  ];
}
