import { compile } from '../../../src/core/index.js';
import { render, type AssetResolver } from '../../../src/render/index.js';

const template = {
  schemaVersion: '1.1.0',
  body: [
    {
      id: 'logo',
      type: 'image',
      src: { fn: 'concat', args: ['asset:', { path: 'tenant.logoAssetId' }] },
      alt: 'Company logo',
    },
  ],
};

const resolver: AssetResolver = {
  resolve: (id) =>
    id === 'acme-logo' || id === 'northwind-logo'
      ? { kind: 'url', url: `https://cdn.example.com/logos/${id}.png` }
      : undefined,
};

export function run(tenant: { readonly logoAssetId: string }): string {
  const compiled = compile({ template, data: { tenant } });
  if (compiled.tree === undefined) throw new Error('did not compile');
  return render(compiled.tree, { target: 'screen', assets: resolver }).html;
}
