import type { AssetResolver, IconNodeData, ResolvedAsset } from '../../../src/render/index.js';

const TINY_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

function tinyPngBytes(): Uint8Array {
  return Uint8Array.from(Buffer.from(TINY_PNG_BASE64, 'base64'));
}

export const sampleTemplate: unknown = {
  schemaVersion: '1.1.0',
  name: 'Studio adapter sample',
  page: {
    regions: [
      {
        id: 'header',
        slot: 'header',
        show: 'all',
        height: 14,
        gap: 0,
        children: [
          {
            id: 'headerRow',
            type: 'row',
            justify: 'between',
            align: 'center',
            style: { border: { bottom: { width: 0.4, color: '#D8DBDC' } } },
            children: [
              {
                id: 'logo',
                type: 'image',
                src: { path: 'meta.logoAssetId' },
                width: 24,
                height: 10,
              },
              {
                id: 'titleIconRow',
                type: 'row',
                gap: 2,
                align: 'center',
                children: [
                  { id: 'statusIcon', type: 'icon', name: 'check', size: 5 },
                  {
                    id: 'title',
                    type: 'text',
                    content: [{ text: { path: 'meta.title' }, style: { fontWeight: 'bold' } }],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        id: 'footer',
        slot: 'footer',
        show: 'all',
        height: 8,
        gap: 0,
        children: [
          {
            id: 'pageOf',
            type: 'pageNumber',
            format: 'Page {n} of {total}',
            counterStyle: 'lowerRoman',
          },
        ],
      },
    ],
  },
  body: [
    {
      id: 'table',
      type: 'table',
      source: { path: 'rows' },
      columns: [
        { id: 'label', header: 'Label', cell: { path: 'label' } },
        { id: 'value', header: 'Value', cell: { path: 'value' }, align: 'end' },
      ],
      rules: {
        outer: { width: 0.5, color: '#CBD5E1' },
        header: { width: 0.5, color: '#CBD5E1' },
        rows: { width: 0.3, color: '#E2E8F0' },
      },
    },
  ],
};

export const sampleData = {
  meta: { title: 'Sample document', logoAssetId: 'asset:logo' },
  rows: [
    { label: 'Alpha', value: 1 },
    { label: 'Beta', value: 2 },
  ],
};

export const sampleIcons: Readonly<Record<string, IconNodeData>> = {
  check: { viewBox: '0 0 24 24', elements: [{ tag: 'path', attrs: { d: 'M20 6 9 17l-5-5' } }] },
};

export function createSampleAssetResolver(): AssetResolver {
  const logo: ResolvedAsset = { kind: 'bytes', mime: 'image/png', bytes: tinyPngBytes() };
  return {
    resolve: (id) => (id === 'logo' ? logo : undefined),
  };
}
