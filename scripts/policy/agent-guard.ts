import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import {
  evaluateBash,
  evaluateWrite,
  type GuardContext,
  type GuardDecision,
} from './agent-guard-rules.js';

function str(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function currentBranch(cwd: string): string {
  try {
    return execFileSync('git', ['symbolic-ref', '--short', 'HEAD'], {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return '';
  }
}

function emit(decision: GuardDecision): void {
  if (decision.kind === 'allow') {
    if (decision.note === undefined) return;
    process.stdout.write(
      JSON.stringify({
        hookSpecificOutput: { hookEventName: 'PreToolUse', additionalContext: decision.note },
      }),
    );
    return;
  }
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: decision.kind,
        permissionDecisionReason: decision.reason,
      },
    }),
  );
}

const raw = readFileSync(0, 'utf8');
const payload: unknown = raw.trim().length > 0 ? JSON.parse(raw) : {};
const record = typeof payload === 'object' && payload !== null ? payload : {};
const toolName = 'tool_name' in record ? str(record.tool_name) : '';
const input =
  'tool_input' in record && typeof record.tool_input === 'object' && record.tool_input !== null
    ? record.tool_input
    : {};
const cwd = 'cwd' in record ? str(record.cwd) : process.cwd();
const projectDir = process.env['CLAUDE_PROJECT_DIR'] ?? cwd;

const ctx: GuardContext = {
  branch: currentBranch(cwd),
  projectDir,
  allowMain: process.env['ALLOW_MAIN_COMMIT'] === '1',
};

if (toolName === 'Bash' && 'command' in input) {
  emit(evaluateBash(str(input.command), ctx));
} else if (toolName === 'Write' && 'file_path' in input) {
  emit(evaluateWrite(str(input.file_path), 'content' in input ? str(input.content) : '', ctx));
} else if (toolName === 'Edit' && 'file_path' in input) {
  emit(
    evaluateWrite(str(input.file_path), 'new_string' in input ? str(input.new_string) : '', ctx),
  );
}
