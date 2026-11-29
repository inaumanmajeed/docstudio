import { join } from 'node:path';
import { loadContent } from './docs-content.js';

const root = join(import.meta.dirname, '..', '..', '..');

export async function buildDocsBundle(): Promise<string> {
  const { build } = await import('esbuild');
  const content = JSON.stringify(loadContent());
  const result = await build({
    entryPoints: [join(root, 'examples/host/src/docs/index.tsx')],
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    target: 'es2022',
    jsx: 'automatic',
    minify: true,
    define: { 'process.env.NODE_ENV': '"production"' },
    logLevel: 'silent',
    plugins: [
      {
        name: 'docstudio-docs',
        setup(api) {
          api.onResolve({ filter: /^docstudio-docs$/ }, () => ({
            path: 'docstudio-docs',
            namespace: 'docstudio-docs',
          }));
          api.onLoad({ filter: /.*/, namespace: 'docstudio-docs' }, () => ({
            contents: `export const content = ${content};`,
            loader: 'js',
          }));
        },
      },
    ],
  });
  return result.outputFiles.map((file) => file.text).join('\n');
}
