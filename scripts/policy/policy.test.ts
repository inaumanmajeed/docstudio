import { describe, expect, it } from 'vitest';
import { checkBoundaries, extractImports, findModuleCycles } from './boundary-rules.js';
import { checkRootManifest, checkWorkspaceMember } from './packaging-rules.js';
import { validateBranchName, validateCommitMessage } from './git-rules.js';
import { ALLOWED_LICENSES, evaluateLicenses, isAllowedExpression } from './license-rules.js';
import { validateMainContents } from './main-rules.js';
import { REQUIRED_PATHS, validateStructure } from './structure-rules.js';
import { findComments } from './comment-rules.js';
import { findAttribution, findEmDashes, findLegacyName, findSecrets } from './text-rules.js';

const EM = String.fromCharCode(0x2014);
const word = (...parts: string[]): string => parts.join('');

describe('em dash rule', () => {
  it('reports the line of each occurrence', () => {
    const findings = findEmDashes(`ok\nbad ${EM} here\nfine\n${EM}`);
    expect(findings.map((f) => f.line)).toEqual([2, 4]);
  });
  it('accepts hyphens and en dashes', () => {
    expect(findEmDashes('a - b and 1–2')).toEqual([]);
  });
});

describe('comment rule', () => {
  const slash = '/'.repeat(2);
  it('flags line, block and trailing comments in scripts', () => {
    expect(findComments('a.ts', `const a = 1;\n${slash} note\n`)).toHaveLength(1);
    expect(findComments('a.ts', `/* note */ const a = 1;`)).toHaveLength(1);
    expect(findComments('a.ts', `const a = 1; ${slash} note`)).toHaveLength(1);
    expect(findComments('a.ts', `/** doc */\nexport const a = 1;`)).toHaveLength(1);
    expect(findComments('a.mjs', `${slash} x`)).toHaveLength(1);
  });
  it('does not flag comment-like text inside strings, templates or regexes', () => {
    expect(
      findComments('a.ts', `const u = 'https://example.com'; const t = \`${slash} x\`;`),
    ).toEqual([]);
    expect(findComments('a.ts', `const r = /a${slash}b/; const s = "/* x */";`)).toEqual([]);
  });
  it('allows a shebang line', () => {
    expect(findComments('a.mjs', `#!/usr/bin/env node\nconst a = 1;`)).toEqual([]);
  });
  it('flags hash comments in shell and yaml but not quoted hashes', () => {
    expect(findComments('a.sh', `#!/usr/bin/env bash\n# note\necho ok`)).toHaveLength(1);
    expect(findComments('a.sh', `echo ok # note`)).toHaveLength(1);
    expect(findComments('a.sh', `echo "a # b" \${'$'}{#x}`)).toEqual([]);
    expect(findComments('a.yml', `key: value # note`)).toHaveLength(1);
    expect(findComments('a.yml', `key: 'a # b'`)).toEqual([]);
    expect(findComments('.githooks/pre-commit', `#!/usr/bin/env bash\n# note`)).toHaveLength(1);
  });
  it('flags html comments in markdown and css comments', () => {
    expect(findComments('a.md', ['text <', '!', '-- hidden -->'].join(''))).toHaveLength(1);
    expect(findComments('a.css', '/* x */ a { color: red }')).toHaveLength(1);
  });
  it('ignores files that are not checked', () => {
    expect(findComments('pnpm-lock.yaml', '# generated')).toEqual([]);
    expect(findComments('a.txt', `${slash} x`)).toEqual([]);
  });
});

describe('legacy name rule', () => {
  const old = (...parts: string[]): string => parts.join('');
  it('flags the previous name in every spelling', () => {
    expect(findLegacyName(old('Docu', 'ment ', 'Stu', 'dio'))).toHaveLength(1);
    expect(findLegacyName(old('docu', 'ment-', 'stu', 'dio'))).toHaveLength(1);
    expect(findLegacyName(old('Docu', 'ment', 'Stu', 'dio'))).toHaveLength(1);
  });
  it('allows the current name and ordinary document terminology', () => {
    expect(
      findLegacyName('DocStudio and docstudio, a studio apartment and a document layout'),
    ).toEqual([]);
    expect(findLegacyName('document composition and parity document')).toEqual([]);
  });
});

describe('attribution rule', () => {
  it('flags tool and vendor names', () => {
    expect(findAttribution(`Written by ${word('Cla', 'ude')}`)).toHaveLength(1);
    expect(findAttribution(`${word('Anthr', 'opic')} wrote this`)).toHaveLength(1);
    expect(findAttribution('This is AI generated')).toHaveLength(1);
    expect(findAttribution('Co-Authored-By: someone')).toHaveLength(1);
  });
  it('allows the tool configuration directory and instruction file name', () => {
    expect(findAttribution('see .cla' + 'ude/settings.json and CLA' + 'UDE.md')).toEqual([]);
    expect(findAttribution('$CLA' + 'UDE_PROJECT_DIR/hooks/x.sh')).toEqual([]);
  });
  it('does not flag ordinary words', () => {
    expect(findAttribution('maintain the main branch, said the paid agent')).toEqual([]);
  });
});

describe('secret rule', () => {
  it('flags key material', () => {
    expect(findSecrets('-----BEGIN RSA PRIVATE KEY-----')).toHaveLength(1);
    expect(findSecrets(`const k = "AKIA${'A'.repeat(16)}"`)).toHaveLength(1);
    expect(findSecrets(`token: "${'a'.repeat(32)}"`)).toHaveLength(1);
  });
  it('passes ordinary code', () => {
    expect(findSecrets('const tokenCount = 3;')).toEqual([]);
  });
});

describe('commit messages', () => {
  it('accepts conventional commits', () => {
    expect(validateCommitMessage('feat(core): add template validation')).toEqual([]);
    expect(validateCommitMessage('docs: initialize DocStudio repository')).toEqual([]);
    expect(validateCommitMessage('ci!: change required checks')).toEqual([]);
  });
  it('rejects other formats', () => {
    expect(validateCommitMessage('Added stuff')).not.toEqual([]);
    expect(validateCommitMessage('feat(Core): bad scope case')).not.toEqual([]);
    expect(validateCommitMessage('feat(core):no space')).not.toEqual([]);
  });
  it('rejects attribution and em dashes anywhere in the message', () => {
    expect(validateCommitMessage(`feat: x\n\nCo-Authored-By: ${word('Cla', 'ude')}`)).not.toEqual(
      [],
    );
    expect(validateCommitMessage(`feat: a ${EM} b`)).not.toEqual([]);
  });
});

describe('branch names', () => {
  it('accepts main, phase and typed branches', () => {
    for (const name of ['main', 'phase/0-validation', 'phase/6-integration-and-production']) {
      expect(validateBranchName(name)).toEqual([]);
    }
    expect(validateBranchName('fix/table-header-repeat')).toEqual([]);
  });
  it('rejects others', () => {
    for (const name of ['phase/7-extra', 'Feature/X', 'wip', 'phase/0_validation']) {
      expect(validateBranchName(name)).not.toEqual([]);
    }
  });
});

describe('structure', () => {
  const required = REQUIRED_PATHS;
  it('passes with the required files', () => {
    expect(validateStructure(required)).toEqual([]);
  });
  it('reports missing files and unexpected entries', () => {
    const problems = validateStructure([...required.slice(1), 'stray.txt']);
    expect(problems).toContain(`missing required file: ${required[0] ?? ''}`);
    expect(problems).toContain('unexpected top-level entry: stray.txt');
  });
  it('rejects a packages directory (single-package layout)', () => {
    expect(validateStructure([...required, 'packages/core/index.ts'])).toContain(
      'unexpected top-level entry: packages',
    );
  });
});

describe('module boundaries', () => {
  it('extracts static and dynamic imports', () => {
    expect(
      extractImports(`import a from 'x'; const b = await import("y"); export * from './z'`),
    ).toEqual(['x', 'y', './z']);
  });
  it('rejects wrong module direction and internals imports', () => {
    const problems = checkBoundaries([
      { path: 'src/core/a.ts', content: `import { x } from '../render/index.js'` },
      { path: 'src/render/b.ts', content: `import { x } from '../designer/index.js'` },
      { path: 'src/render/c.ts', content: `import { x } from '../core/internal/secret.js'` },
    ]);
    expect(problems).toHaveLength(3);
  });
  it('allows the permitted direction through module indexes', () => {
    expect(
      checkBoundaries([
        { path: 'src/designer/a.ts', content: `import { x } from '../core/index.js'` },
        { path: 'src/server/b.ts', content: `import { y } from '../pdf/index.js'` },
        { path: 'src/index.ts', content: `export * from './core/index.js'` },
      ]),
    ).toEqual([]);
  });
  it('lets the designer use the pdf module but not the other way round', () => {
    expect(
      checkBoundaries([
        { path: 'src/designer/a.ts', content: `import { x } from '../pdf/index.js'` },
      ]),
    ).toEqual([]);
    expect(
      checkBoundaries([
        { path: 'src/pdf/b.ts', content: `import { x } from '../designer/index.js'` },
      ]),
    ).toHaveLength(1);
  });
  it('keeps framework and server-only code out of the light modules', () => {
    const problems = checkBoundaries([
      { path: 'src/core/a.ts', content: `import r from 'react'` },
      { path: 'src/core/b.ts', content: `import fs from 'node:fs'` },
      { path: 'src/render/c.ts', content: `import { chromium } from 'playwright'` },
      { path: 'src/pdf/d.ts', content: `import fs from 'node:fs'` },
      { path: 'src/designer/e.ts', content: `import { chromium } from 'playwright'` },
      { path: 'src/server/f.ts', content: `import r from 'react'` },
    ]);
    expect(problems).toHaveLength(6);
  });
  it('allows React in the designer and Node and Playwright in the server', () => {
    expect(
      checkBoundaries([
        { path: 'src/designer/a.ts', content: `import r from 'react'` },
        {
          path: 'src/server/b.ts',
          content: `import { chromium } from 'playwright'; import fs from 'node:fs'`,
        },
      ]),
    ).toEqual([]);
  });
  it('rejects self-imports through the package name', () => {
    expect(
      checkBoundaries([{ path: 'src/render/a.ts', content: `import x from 'docstudio/core'` }]),
    ).toHaveLength(1);
  });
  it('rejects dynamic code evaluation constructs outside tests', () => {
    const evalName = word('ev', 'al');
    expect(checkBoundaries([{ path: 'src/core/a.ts', content: `${evalName}('1')` }])).toHaveLength(
      1,
    );
    expect(checkBoundaries([{ path: 'src/core/a.test.ts', content: `${evalName}('1')` }])).toEqual(
      [],
    );
  });
  it('has an acyclic direction table and detects cycles', () => {
    expect(findModuleCycles()).toEqual([]);
    expect(
      findModuleCycles({
        core: ['render'],
        render: ['core'],
        designer: [],
        pdf: [],
        server: [],
        root: [],
      }),
    ).not.toEqual([]);
  });
});

describe('main contents', () => {
  it('accepts the published build and nothing else', () => {
    expect(
      validateMainContents([
        'README.md',
        'package.json',
        'dist/index.js',
        'dist/index.d.ts',
        'dist/core/index.js',
      ]),
    ).toEqual([]);
    expect(validateMainContents(['README.md'])).toEqual([]);
  });
  it('rejects source, tests, tooling, workflows and documentation', () => {
    for (const file of [
      'src/core/index.ts',
      'scripts/verify.sh',
      '.github/workflows/verify.yml',
      'docs/a.md',
      'CLAUDE.md',
      'pnpm-lock.yaml',
      'dist/index.js.map',
      'dist/a.test.js',
      'dist/notes.txt',
      'tsconfig.json',
    ]) {
      expect(validateMainContents(['README.md', file]).length).toBeGreaterThan(0);
    }
  });
  it('requires a README', () => {
    expect(validateMainContents(['package.json'])).not.toEqual([]);
  });
});

describe('single package manifest', () => {
  const valid = {
    name: 'docstudio',
    type: 'module',
    sideEffects: false,
    files: ['dist', 'README.md'],
    exports: {
      '.': { types: './dist/index.d.ts', default: './dist/index.js' },
      './core': { types: './dist/core/index.d.ts', default: './dist/core/index.js' },
      './render': { types: './dist/render/index.d.ts', default: './dist/render/index.js' },
      './designer': { types: './dist/designer/index.d.ts', default: './dist/designer/index.js' },
      './pdf': { types: './dist/pdf/index.d.ts', default: './dist/pdf/index.js' },
      './server': {
        types: './dist/server/index.d.ts',
        node: './dist/server/index.js',
        default: null,
      },
      './package.json': './package.json',
    },
    peerDependenciesMeta: {
      react: { optional: true },
      'react-dom': { optional: true },
      playwright: { optional: true },
      '@dnd-kit/core': { optional: true },
      '@cantoo/pdf-lib': { optional: true },
    },
  };
  it('accepts the expected manifest', () => {
    expect(checkRootManifest(valid)).toEqual([]);
  });
  it('rejects runtime dependencies, install scripts and missing exports', () => {
    expect(checkRootManifest({ ...valid, dependencies: { lodash: '1' } })).not.toEqual([]);
    expect(checkRootManifest({ ...valid, scripts: { postinstall: 'x' } })).not.toEqual([]);
    expect(checkRootManifest({ ...valid, exports: { '.': valid.exports['.'] } })).not.toEqual([]);
    expect(checkRootManifest({ ...valid, name: '@docstudio/core' })).not.toEqual([]);
    expect(checkRootManifest({ ...valid, peerDependenciesMeta: {} })).not.toEqual([]);
  });
  it('rejects a server export that browsers can resolve', () => {
    const exposed = {
      ...valid.exports,
      './server': { types: './dist/server/index.d.ts', default: './dist/server/index.js' },
    };
    expect(checkRootManifest({ ...valid, exports: exposed })).not.toEqual([]);
  });
  it('requires other manifests to be private and unscoped', () => {
    expect(checkWorkspaceMember('validation/package.json', { name: 'x', private: true })).toEqual(
      [],
    );
    expect(checkWorkspaceMember('a/package.json', { name: 'x' })).not.toEqual([]);
    expect(
      checkWorkspaceMember('a/package.json', { name: '@docstudio/core', private: true }),
    ).not.toEqual([]);
  });
});

describe('licenses', () => {
  it('evaluates SPDX expressions', () => {
    expect(isAllowedExpression('MIT', ALLOWED_LICENSES)).toBe(true);
    expect(isAllowedExpression('(MIT OR GPL-3.0)', ALLOWED_LICENSES)).toBe(true);
    expect(isAllowedExpression('MIT AND GPL-3.0', ALLOWED_LICENSES)).toBe(false);
    expect(isAllowedExpression('UNKNOWN', ALLOWED_LICENSES)).toBe(false);
  });
  it('matches wildcard exceptions for per-platform packages', () => {
    const exception = { name: 'lightningcss*', license: 'MPL-2.0', reason: 'dev only' };
    for (const name of ['lightningcss', 'lightningcss-linux-x64-gnu', 'lightningcss-darwin-x64']) {
      expect(evaluateLicenses([{ name, version: '1', license: 'MPL-2.0' }], [exception])).toEqual(
        [],
      );
    }
    expect(
      evaluateLicenses([{ name: 'other', version: '1', license: 'MPL-2.0' }], [exception]),
    ).toHaveLength(1);
  });
  it('requires a matching exception for disallowed licenses', () => {
    const pkg = { name: 'x', version: '1.0.0', license: 'MPL-2.0' };
    expect(evaluateLicenses([pkg], [])).toHaveLength(1);
    expect(
      evaluateLicenses([pkg], [{ name: 'x', license: 'MPL-2.0', reason: 'dev only' }]),
    ).toEqual([]);
  });
});
