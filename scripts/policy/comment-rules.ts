import { extname } from 'node:path';
import ts from 'typescript';
import { lineOf } from './lib.js';
import type { TextFinding } from './text-rules.js';

const SCRIPT_KINDS: Readonly<Record<string, ts.ScriptKind>> = {
  '.ts': ts.ScriptKind.TS,
  '.mts': ts.ScriptKind.TS,
  '.cts': ts.ScriptKind.TS,
  '.tsx': ts.ScriptKind.TSX,
  '.js': ts.ScriptKind.JS,
  '.mjs': ts.ScriptKind.JS,
  '.cjs': ts.ScriptKind.JS,
  '.jsx': ts.ScriptKind.JSX,
  '.json': ts.ScriptKind.JSON,
};

function findScriptComments(path: string, text: string, kind: ts.ScriptKind): TextFinding[] {
  const source = ts.createSourceFile(path, text, ts.ScriptTarget.ES2023, false, kind);
  const starts = new Set<number>();
  const record = (ranges: readonly ts.CommentRange[] | undefined): void => {
    for (const range of ranges ?? []) starts.add(range.pos);
  };
  const visit = (node: ts.Node): void => {
    record(ts.getLeadingCommentRanges(text, node.pos));
    record(ts.getTrailingCommentRanges(text, node.end));
    for (const child of node.getChildren(source)) visit(child);
  };
  visit(source);
  return [...starts]
    .sort((a, b) => a - b)
    .map((pos) => ({ line: lineOf(text, pos), detail: 'code comment' }));
}

function findHashComments(text: string): TextFinding[] {
  const findings: TextFinding[] = [];
  text.split('\n').forEach((line, index) => {
    if (index === 0 && line.startsWith('#!')) return;
    let single = false;
    let double = false;
    for (let i = 0; i < line.length; i += 1) {
      const char = line.charAt(i);
      const previous = i === 0 ? ' ' : line.charAt(i - 1);
      if (char === "'" && !double) single = !single;
      else if (char === '"' && !single) double = !double;
      else if (char === '#' && !single && !double && /[\s;(]/.test(previous)) {
        findings.push({ line: index + 1, detail: 'code comment' });
        break;
      }
    }
  });
  return findings;
}

export function isCommentCheckedPath(path: string): boolean {
  if (path === 'pnpm-lock.yaml') return false;
  if (path.startsWith('validation/artifacts/')) return false;
  const extension = extname(path).toLowerCase();
  return (
    extension in SCRIPT_KINDS ||
    ['.sh', '.yml', '.yaml', '.css', '.html', '.md'].includes(extension) ||
    path.startsWith('.githooks/')
  );
}

export function findComments(path: string, text: string): TextFinding[] {
  if (!isCommentCheckedPath(path)) return [];
  const extension = extname(path).toLowerCase();
  const kind = SCRIPT_KINDS[extension];
  if (kind !== undefined) return findScriptComments(path, text, kind);
  if (extension === '.sh' || path.startsWith('.githooks/')) return findHashComments(text);
  if (extension === '.yml' || extension === '.yaml') return findHashComments(text);
  const findings: TextFinding[] = [];
  const marker = extension === '.css' ? '/*' : '<!--';
  let index = text.indexOf(marker);
  while (index !== -1) {
    findings.push({ line: lineOf(text, index), detail: 'code comment' });
    index = text.indexOf(marker, index + 1);
  }
  return findings;
}
