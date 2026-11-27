export type ResolvedAsset =
  | { readonly kind: 'bytes'; readonly mime: string; readonly bytes: Uint8Array }
  | { readonly kind: 'url'; readonly url: string };

export interface AssetResolver {
  resolve(id: string): ResolvedAsset | undefined;
  resolveUrl?(url: string): ResolvedAsset | undefined;
  allowRemote?(url: string): boolean;
}

export const DEFAULT_MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const ASSET_ID = /^[A-Za-z0-9_./-]{1,200}$/;
const HTTPS_URL = /^https:\/\/[A-Za-z0-9.:[\]-]{1,253}(\/[^\s"'<>\\]{0,1800})?$/;

export function base64(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i] ?? 0;
    const b = bytes[i + 1] ?? 0;
    const c = bytes[i + 2] ?? 0;
    const triple = (a << 16) | (b << 8) | c;
    out += ALPHABET.charAt((triple >> 18) & 63) + ALPHABET.charAt((triple >> 12) & 63);
    out += i + 1 < bytes.length ? ALPHABET.charAt((triple >> 6) & 63) : '=';
    out += i + 2 < bytes.length ? ALPHABET.charAt(triple & 63) : '=';
  }
  return out;
}

function startsWith(bytes: Uint8Array, signature: readonly number[], offset = 0): boolean {
  return signature.every((value, index) => bytes[offset + index] === value);
}

function looksLikeSvg(bytes: Uint8Array): boolean {
  let head = '';
  for (let i = 0; i < Math.min(bytes.length, 512); i += 1)
    head += String.fromCharCode(bytes[i] ?? 0);
  return /^\s*(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*<svg[\s>]/i.test(head.replace(/^ï»¿/, ''));
}

export function matchesMime(mime: string, bytes: Uint8Array): boolean {
  switch (mime) {
    case 'image/png':
      return startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    case 'image/jpeg':
      return startsWith(bytes, [0xff, 0xd8, 0xff]);
    case 'image/gif':
      return startsWith(bytes, [0x47, 0x49, 0x46, 0x38]);
    case 'image/webp':
      return (
        startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) &&
        startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)
      );
    case 'image/svg+xml':
      return looksLikeSvg(bytes);
    default:
      return false;
  }
}

export type ImageSource =
  | { readonly ok: true; readonly src: string }
  | {
      readonly ok: false;
      readonly code: 'ASSET_NOT_FOUND' | 'ASSET_REJECTED';
      readonly message: string;
    };

function reject(message: string): ImageSource {
  return { ok: false, code: 'ASSET_REJECTED', message };
}

export function imageSource(
  reference: string,
  resolver: AssetResolver | undefined,
  maxBytes: number,
): ImageSource {
  if (resolver === undefined) {
    return { ok: false, code: 'ASSET_NOT_FOUND', message: 'no asset resolver was supplied' };
  }
  let asset: ResolvedAsset | undefined;
  if (reference.startsWith('asset:')) {
    const id = reference.slice('asset:'.length);
    if (!ASSET_ID.test(id) || id.split('/').includes('..'))
      return reject('the asset identifier is not valid');
    try {
      asset = resolver.resolve(id);
    } catch {
      return { ok: false, code: 'ASSET_NOT_FOUND', message: 'the asset resolver failed' };
    }
    if (asset === undefined)
      return { ok: false, code: 'ASSET_NOT_FOUND', message: `asset "${id}" was not found` };
  } else if (HTTPS_URL.test(reference)) {
    let prefetched: ResolvedAsset | undefined;
    try {
      prefetched = resolver.resolveUrl?.(reference);
    } catch {
      return reject('the remote address could not be resolved');
    }
    if (prefetched !== undefined) {
      asset = prefetched;
    } else if (resolver.allowRemote?.(reference) === true) {
      asset = { kind: 'url', url: reference };
    } else {
      return reject('the remote address is not allowed');
    }
  } else {
    return reject('the image source is not an asset identifier or an https address');
  }
  if (asset.kind === 'url') {
    return HTTPS_URL.test(asset.url)
      ? { ok: true, src: asset.url }
      : reject('the resolved address is not a plain https address');
  }
  if (asset.bytes.length === 0 || asset.bytes.length > maxBytes) {
    return reject(`the image is empty or larger than ${String(maxBytes)} bytes`);
  }
  if (!matchesMime(asset.mime, asset.bytes))
    return reject('the image content does not match its type');
  return { ok: true, src: `data:${asset.mime};base64,${base64(asset.bytes)}` };
}
