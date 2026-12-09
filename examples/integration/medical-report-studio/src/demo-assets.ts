import type { AssetResolver } from 'docstudio/render';

export function createDemoAssetResolver(): AssetResolver {
  return {
    resolve: () => undefined,
    allowRemote: (url) => url.startsWith('https://placehold.co/'),
  };
}
