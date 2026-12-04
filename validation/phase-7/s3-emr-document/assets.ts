import type { AssetResolver } from '../../../src/index.js';
import { encodePng } from '../../lib/png.js';

function logoBytes(): Uint8Array {
  const width = 320;
  const height = 112;
  const rgba = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const edge = x < 4 || y < 4 || x >= width - 4 || y >= height - 4;
      const inner = x > 24 && x < 96 && y > 20 && y < 92;
      const offset = (y * width + x) * 4;
      const [r, g, b] = edge ? [30, 58, 95] : inner ? [30, 58, 95] : [231, 237, 245];
      rgba[offset] = r;
      rgba[offset + 1] = g;
      rgba[offset + 2] = b;
      rgba[offset + 3] = 255;
    }
  }
  return new Uint8Array(encodePng(width, height, rgba));
}

export function createAssets(): AssetResolver {
  const logo = logoBytes();
  return {
    resolve(id) {
      if (id === 'hospital-logo') return { kind: 'bytes', mime: 'image/png', bytes: logo };
      return undefined;
    },
  };
}
