import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import {
  evaluateBash,
  evaluateWrite,
  extractCommitMessage,
  type GuardContext,
} from './agent-guard-rules.js';

const ctx: GuardContext = { branch: 'phase/0-validation', projectDir: '/repo', allowMain: false };
const onMain: GuardContext = { ...ctx, branch: 'main' };
const EM = String.fromCharCode(0x2014);

describe('bash guard', () => {
  it('blocks force pushes and destructive resets', () => {
    expect(evaluateBash('git push --force origin phase/0-validation', ctx).kind).toBe('deny');
    expect(evaluateBash('git push -f', ctx).kind).toBe('deny');
    expect(evaluateBash('git reset --hard HEAD~1', ctx).kind).toBe('deny');
    expect(evaluateBash('git commit --no-verify -m "x"', ctx).kind).toBe('deny');
  });
  it('blocks pushes to main and commits on main', () => {
    expect(evaluateBash('git push origin main', ctx).kind).toBe('deny');
    expect(evaluateBash('git push', onMain).kind).toBe('deny');
    expect(evaluateBash('git commit -m "docs: x"', onMain).kind).toBe('deny');
  });
  it('never allows pushing to main, even with the bootstrap override', () => {
    expect(evaluateBash('git push origin main', { ...onMain, allowMain: true }).kind).toBe('deny');
    expect(evaluateBash('git push origin HEAD:main', ctx).kind).toBe('deny');
  });
  it('allows pull requests into main only from release branches', () => {
    const release: GuardContext = { ...ctx, branch: 'release/0-1-0' };
    expect(
      evaluateBash('gh pr create --base main --title "build: release" --body "ok"', ctx).kind,
    ).toBe('deny');
    expect(evaluateBash('gh pr create --title "build: release" --body "ok"', release).kind).toBe(
      'allow',
    );
  });
  it('allows work branches to open pull requests into phase branches', () => {
    for (const branch of ['feat/designer-ui-overhaul', 'fix/table-header-repeat', 'chore/docs']) {
      const work: GuardContext = { ...ctx, branch };
      expect(
        evaluateBash(
          'gh pr create --base phase/6-integration-and-production --title "feat: x" --body "ok"',
          work,
        ).kind,
        branch,
      ).toBe('allow');
    }
    for (const base of [
      'phase/0-validation',
      'phase/1-core',
      'phase/2-renderer-pdf',
      'phase/3-designer',
      'phase/4-data-and-tables',
      'phase/5-components-and-lifecycle',
    ]) {
      expect(
        evaluateBash(`gh pr create -B ${base} --head feat/x --title "feat: x" --body "ok"`, ctx)
          .kind,
        base,
      ).toBe('allow');
    }
  });
  it('keeps pull requests into main restricted to release branches', () => {
    const feature: GuardContext = { ...ctx, branch: 'feat/designer-ui-overhaul' };
    const phase: GuardContext = { ...ctx, branch: 'phase/6-integration-and-production' };
    const release: GuardContext = { ...ctx, branch: 'release/0.1.0' };
    expect(evaluateBash('gh pr create --base main --title "x" --body "ok"', feature).kind).toBe(
      'deny',
    );
    expect(evaluateBash('gh pr create --title "x" --body "ok"', feature).kind).toBe('deny');
    expect(evaluateBash('gh pr create --base main --title "x" --body "ok"', phase).kind).toBe(
      'deny',
    );
    expect(
      evaluateBash('gh pr create --base main --head feat/x --title "x" --body "ok"', release).kind,
    ).toBe('deny');
    expect(
      evaluateBash('gh pr create --base=main --head=inaumanmajeed:feat/x --title "x"', release)
        .kind,
    ).toBe('deny');
    expect(evaluateBash('gh pr create --base main --title "x" --body "ok"', release).kind).toBe(
      'allow',
    );
    expect(
      evaluateBash('gh pr create --base main --head release/0.1.0 --title "x" --body "ok"', feature)
        .kind,
    ).toBe('allow');
  });
  it('refuses pull requests into unknown bases and from main', () => {
    const feature: GuardContext = { ...ctx, branch: 'feat/x' };
    expect(evaluateBash('gh pr create --base develop --title "x" --body "ok"', feature).kind).toBe(
      'deny',
    );
    expect(
      evaluateBash('gh pr create --base phase/6-integration-and-production --title "x"', onMain)
        .kind,
    ).toBe('deny');
    expect(
      evaluateBash(
        'gh pr create --base phase/6-integration-and-production --head main --title "x"',
        feature,
      ).kind,
    ).toBe('deny');
  });
  it('permits main work when bootstrap override is set', () => {
    expect(evaluateBash('git commit -m "docs: x"', { ...onMain, allowMain: true }).kind).toBe(
      'allow',
    );
  });
  it('asks before merging', () => {
    expect(evaluateBash('gh pr merge 1 --squash', ctx).kind).toBe('ask');
  });
  it('validates commit messages including heredocs', () => {
    expect(evaluateBash('git commit -m "feat(core): add thing"', ctx).kind).toBe('allow');
    expect(evaluateBash('git commit -m "added thing"', ctx).kind).toBe('deny');
    expect(evaluateBash(`git commit -m "feat: a ${EM} b"`, ctx).kind).toBe('deny');
    const heredoc =
      'git commit -m "$(cat <<\'EOF\'\nfix(render): correct break\n\nbody text\nEOF\n)"';
    expect(extractCommitMessage(heredoc)).toBe('fix(render): correct break\n\nbody text');
    expect(evaluateBash(heredoc, ctx).kind).toBe('allow');
  });
  it('ignores earlier heredocs that are not the commit message', () => {
    const command = 'python3 - <<\'EOF\'\nprint(1)\nEOF\ngit commit -m "docs: update report"';
    expect(extractCommitMessage(command)).toBe('docs: update report');
    expect(evaluateBash(command, ctx).kind).toBe('allow');
  });
  it('adds a verification reminder on allowed commits', () => {
    const decision = evaluateBash('git commit -m "test: add cases"', ctx);
    expect(decision.kind === 'allow' && decision.note !== undefined).toBe(true);
  });
  it('checks pull request text on release branches', () => {
    const release: GuardContext = { ...ctx, branch: 'release/0-1-0' };
    expect(evaluateBash('gh pr create --title "build: x" --body "ok"', release).kind).toBe('allow');
    expect(evaluateBash(`gh pr create --title "build: x" --body "a ${EM} b"`, release).kind).toBe(
      'deny',
    );
  });
  it('judges command text, not documents that mention commands', () => {
    const verb = ['git', 'reset', '--hard'].join(' ');
    const doc = `cat > a.md <<'EOF'\nrun ${verb} and git config core.hooksPath x\nEOF`;
    expect(evaluateBash(doc, ctx).kind).toBe('allow');
    expect(evaluateBash('git config core.hooksPath .githooks', ctx).kind).toBe('allow');
    expect(evaluateBash('git config core.hooksPath /tmp/other', ctx).kind).toBe('deny');
    expect(evaluateBash(verb, ctx).kind).toBe('deny');
  });
  it('allows ordinary commands', () => {
    expect(evaluateBash('pnpm run test', ctx).kind).toBe('allow');
    expect(evaluateBash('git status', ctx).kind).toBe('allow');
  });
});

describe('write guard', () => {
  it('denies protected paths, the lockfile, and policy violations', () => {
    expect(evaluateWrite('/repo/node_modules/x.js', 'a', ctx).kind).toBe('deny');
    expect(evaluateWrite('/repo/pnpm-lock.yaml', 'a', ctx).kind).toBe('deny');
    expect(evaluateWrite('/repo/docs/a.md', `x ${EM} y`, ctx).kind).toBe('deny');
    expect(evaluateWrite('/repo/docs/a.md', 'plain text', onMain).kind).toBe('deny');
  });
  it('asks for paths outside the project', () => {
    expect(evaluateWrite('/elsewhere/a.md', 'text', ctx).kind).toBe('ask');
  });
  it('allows normal edits', () => {
    expect(evaluateWrite('/repo/docs/a.md', 'plain text', ctx).kind).toBe('allow');
  });
});

describe('hook command line', () => {
  it('prints a deny decision as hook JSON for a bad commit', () => {
    const result = spawnSync('pnpm', ['exec', 'tsx', 'scripts/policy/agent-guard.ts'], {
      input: JSON.stringify({
        tool_name: 'Bash',
        tool_input: { command: 'git commit -m "bad message"' },
        cwd: process.cwd(),
      }),
      encoding: 'utf8',
    });
    expect(result.status).toBe(0);
    const parsed: unknown = JSON.parse(result.stdout);
    expect(JSON.stringify(parsed)).toContain('"permissionDecision":"deny"');
  });
});
