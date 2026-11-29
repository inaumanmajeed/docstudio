import { findComments } from './comment-rules.js';
import { validateCommitMessage } from './git-rules.js';
import { findAttribution, findEmDashes, findSecrets } from './text-rules.js';

export type GuardDecision =
  | { readonly kind: 'allow'; readonly note?: string }
  | { readonly kind: 'ask'; readonly reason: string }
  | { readonly kind: 'deny'; readonly reason: string };

export interface GuardContext {
  readonly branch: string;
  readonly projectDir: string;
  readonly allowMain: boolean;
}

const allow: GuardDecision = { kind: 'allow' };

export function extractCommitMessage(fullCommand: string): string | undefined {
  const start = fullCommand.search(/\bgit\s+commit\b/);
  const command = start === -1 ? fullCommand : fullCommand.slice(start);
  const heredoc = /<<-?\s*['"]?(\w+)['"]?\s*\n([\s\S]*?)\n\s*\1\b/.exec(command);
  if (heredoc?.[2] !== undefined) return heredoc[2].trim();
  const parts: string[] = [];
  for (const m of command.matchAll(/(?:-m|--message)[\s=]+(?:"([^"]*)"|'([^']*)')/g)) {
    parts.push(m[1] ?? m[2] ?? '');
  }
  return parts.length > 0 ? parts.join('\n\n') : undefined;
}

function textProblems(text: string): string[] {
  return [
    ...findEmDashes(text).map((f) => f.detail),
    ...findAttribution(text).map((f) => f.detail),
    ...findSecrets(text).map((f) => f.detail),
  ];
}

const DESTRUCTIVE: readonly { readonly pattern: RegExp; readonly reason: string }[] = [
  {
    pattern: /\bgit\s+push\b[^\n;&|]*(\s--force\b|\s-f\b|\s--force-with-lease\b|\s\+\S)/,
    reason: 'force push is not allowed',
  },
  {
    pattern: /\bgit\s+reset\s+--hard\b/,
    reason: 'git reset --hard discards work; use a safer alternative',
  },
  { pattern: /\bgit\s+clean\b[^\n;&|]*-\w*[fdx]/, reason: 'git clean deletes untracked files' },
  {
    pattern: /\bgit\s+branch\s+(-D|-d|--delete)\s+\S*\bmain\b/,
    reason: 'deleting main is not allowed',
  },
  {
    pattern: /\bgit\s+push\b[^\n;&|]*--delete\b/,
    reason: 'deleting remote branches is not allowed',
  },
  {
    pattern: /\bgit\s+(checkout|restore)\s+(--\s+)?\.\s*($|[;&|])/,
    reason: 'discarding all working tree changes is not allowed',
  },
  {
    pattern: /\brm\s+(-\w*r\w*f|-\w*f\w*r)\w*\s+(\/|~|\$HOME|\.\s|\*)/,
    reason: 'recursive forced removal of a broad path',
  },
  { pattern: /--no-verify\b/, reason: 'bypassing hooks is not allowed' },
  {
    pattern: /\bgit\s+config\b[^\n;&|]*core\.hooksPath(?!\s+\.githooks\s*($|[;&|]))/,
    reason: 'changing the hooks path is not allowed (only .githooks is permitted)',
  },
];

const PHASE_BRANCH = /^phase\/[0-9]+-[a-z0-9-]+$/;

function optionValue(command: string, names: readonly string[]): string | undefined {
  for (const name of names) {
    const escaped = name.replace(/[-]/g, '\\-');
    const match = new RegExp(`(?:^|\\s)${escaped}(?:\\s+|=)([^\\s;&|]+)`).exec(command);
    if (match?.[1] !== undefined) return match[1];
  }
  return undefined;
}

export function stripLiteralBodies(command: string): string {
  return command
    .replace(/<<-?\s*['"]?(\w+)['"]?\s*\n[\s\S]*?\n\s*\1\b/g, '<<HEREDOC')
    .replace(/((?:-m|--message|--body|--title)[\s=]+)(?:"[^"]*"|'[^']*')/g, '$1""');
}

export function evaluateBash(command: string, ctx: GuardContext): GuardDecision {
  const executable = stripLiteralBodies(command);
  for (const { pattern, reason } of DESTRUCTIVE) {
    if (pattern.test(executable)) return { kind: 'deny', reason };
  }

  if (/\bgit\s+push\b/.test(executable)) {
    const targetsMain =
      /\bgit\s+push\b[^\n;&|]*(\bmain\b|:main\b|HEAD:main)/.test(executable) ||
      (ctx.branch === 'main' && !/\bgit\s+push\b[^\n;&|]*\S+\s+\S+/.test(executable));
    if (targetsMain) {
      return {
        kind: 'deny',
        reason:
          'main receives only the published build through an authorized release; never push source to it',
      };
    }
  }

  if (/\bgh\s+pr\s+create\b/.test(executable)) {
    const base = optionValue(executable, ['--base', '-B']) ?? 'main';
    const rawHead = optionValue(executable, ['--head', '-H']) ?? ctx.branch;
    const head = rawHead.includes(':') ? (rawHead.split(':').pop() ?? rawHead) : rawHead;
    if (base === 'main') {
      if (!head.startsWith('release/')) {
        return {
          kind: 'deny',
          reason:
            'main receives only the published build; pull requests into main are opened only from release branches',
        };
      }
    } else if (!PHASE_BRANCH.test(base) || head === 'main') {
      return {
        kind: 'deny',
        reason:
          'pull requests target a phase branch from a work branch, or main from a release branch',
      };
    }
  }

  if (/\bgh\s+pr\s+merge\b/.test(executable)) {
    return { kind: 'ask', reason: 'merging requires explicit user authorization' };
  }

  if (
    /\bgh\s+(repo\s+edit|repo\s+delete|api\b[^\n]*(-X|--method)\s*(DELETE|PUT|PATCH))/.test(
      executable,
    )
  ) {
    return { kind: 'ask', reason: 'this changes repository settings or deletes data' };
  }

  if (/\bgit\s+commit\b/.test(executable)) {
    if (ctx.branch === 'main' && !ctx.allowMain) {
      return { kind: 'deny', reason: 'commits on main are not allowed; use a phase branch' };
    }
    const message = extractCommitMessage(command);
    if (message !== undefined) {
      const problems = [...validateCommitMessage(message), ...textProblems(message)];
      if (problems.length > 0) {
        return {
          kind: 'deny',
          reason: `invalid commit message: ${[...new Set(problems)].join('; ')}`,
        };
      }
    }
    return {
      kind: 'allow',
      note: 'Before committing: run pnpm run verify (or the applicable subset) and review the diff.',
    };
  }

  if (/\bgh\s+(pr|issue|release)\s+(create|edit|comment|review)\b/.test(executable)) {
    const problems = textProblems(command);
    if (problems.length > 0) {
      return { kind: 'deny', reason: `invalid GitHub text: ${[...new Set(problems)].join('; ')}` };
    }
  }

  return allow;
}

const PROTECTED_PATH = /(^|\/)(node_modules|\.git)(\/|$)/;

export function evaluateWrite(filePath: string, content: string, ctx: GuardContext): GuardDecision {
  if (PROTECTED_PATH.test(filePath)) {
    return {
      kind: 'deny',
      reason: 'node_modules and .git are managed by tools, not edited directly',
    };
  }
  if (!filePath.startsWith(`${ctx.projectDir}/`) && filePath !== ctx.projectDir) {
    return { kind: 'ask', reason: 'path is outside the project directory' };
  }
  if (ctx.branch === 'main' && !ctx.allowMain) {
    return { kind: 'deny', reason: 'do not edit files on main; switch to a phase branch' };
  }
  if (filePath.endsWith('pnpm-lock.yaml')) {
    return { kind: 'deny', reason: 'pnpm-lock.yaml is generated by pnpm install' };
  }
  const relative = filePath.slice(ctx.projectDir.length + 1);
  if (findComments(relative, content).length > 0) {
    return { kind: 'deny', reason: 'comments are not allowed in this repository; remove them' };
  }
  const policyCode = relative.startsWith('scripts/policy/');
  const problems = [
    ...findEmDashes(content).map((f) => f.detail),
    ...(policyCode ? [] : findAttribution(content).map((f) => f.detail)),
    ...(policyCode ? [] : findSecrets(content).map((f) => f.detail)),
  ];
  if (problems.length > 0) {
    return {
      kind: 'deny',
      reason: `content violates repository policy: ${[...new Set(problems)].join('; ')}`,
    };
  }
  return allow;
}
