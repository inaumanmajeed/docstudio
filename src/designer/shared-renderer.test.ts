import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const DIRECTORY = import.meta.dirname;

interface Source {
  readonly name: string;
  readonly text: string;
}

function sources(): Source[] {
  return readdirSync(DIRECTORY)
    .filter((name) => /\.(ts|tsx)$/.test(name) && !/\.(test|fixture)\./.test(name))
    .map((name) => ({ name, text: readFileSync(join(DIRECTORY, name), 'utf8') }));
}

function importsOf(text: string): string[] {
  return [...text.matchAll(/from\s+'([^']+)'/g)].map((match) => match[1] ?? '');
}

describe('the designer shares the renderer', () => {
  it('produces document markup only through render', () => {
    const files = sources();
    expect(files.length).toBeGreaterThan(10);
    const producers = files
      .filter((file) =>
        /renderToString|renderToStaticMarkup|createRoot\(\)\.render|dangerouslySetInnerHTML|\.innerHTML\s*=|insertAdjacentHTML|document\.write/.test(
          file.text,
        ),
      )
      .map((file) => file.name);
    expect(producers).toEqual([]);
  });

  it('never imports a markup, template or sanitising library', () => {
    const forbidden =
      /^(react-dom\/server|handlebars|mustache|ejs|pug|marked|markdown-it|dompurify)/;
    const offenders = sources().flatMap((file) =>
      importsOf(file.text)
        .filter((specifier) => forbidden.test(specifier))
        .map((specifier) => `${file.name}: ${specifier}`),
    );
    expect(offenders).toEqual([]);
  });

  it('calls the render function from exactly one file and only to build the canvas', () => {
    const callers = sources()
      .filter((file) =>
        /import\s*\{[^}]*\brender\b[^}]*\}\s*from\s*'\.\.\/render\/index\.js'/.test(file.text),
      )
      .map((file) => file.name);
    expect(callers).toEqual(['canvas-html.ts']);
  });

  it('hands the frame only the output of the canvas builder', () => {
    const assignments = sources().flatMap((file) =>
      [...file.text.matchAll(/\.srcdoc\s*=\s*([^;]+);/g)].map((match) => ({
        file: file.name,
        value: (match[1] ?? '').trim(),
      })),
    );
    expect(assignments).toEqual([
      { file: 'Canvas.tsx', value: 'output.html' },
      { file: 'PreviewDialog.tsx', value: 'html' },
    ]);
  });

  it('feeds the preview dialog only with the output of the canvas builder module', () => {
    const dialog = readFileSync(join(DIRECTORY, 'PreviewDialog.tsx'), 'utf8');
    const bar = readFileSync(join(DIRECTORY, 'ActionBar.tsx'), 'utf8');
    expect(importsOf(dialog)).toContain('./canvas-html.js');
    expect(importsOf(bar)).toContain('./canvas-html.js');
    expect(importsOf(dialog).some((specifier) => specifier.startsWith('../render/'))).toBe(false);
    expect(importsOf(bar).some((specifier) => specifier.startsWith('../render/'))).toBe(false);
  });

  it('reads render output for content from no other module', () => {
    const imports = sources().flatMap((file) =>
      importsOf(file.text)
        .filter((specifier) => specifier.startsWith('../render/'))
        .map((specifier) => `${file.name}: ${specifier}`),
    );
    expect(imports.every((entry) => entry.endsWith('../render/index.js'))).toBe(true);
  });
});
