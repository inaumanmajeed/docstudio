import { isNumericHost, isPrivateAddress, isStrictIpv4 } from './addresses.js';
import type { NetworkAdapter } from './types.js';

const HTTPS =
  /^https:\/\/([A-Za-z0-9.-]{1,253}|\[[0-9A-Fa-f:.]{2,45}\])(?::([0-9]{1,5}))?(\/[^\s"'<>\\]{0,1800})?$/;
const IMAGE_TYPES: ReadonlySet<string> = new Set([
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
]);

export type RemoteImage =
  | { readonly ok: true; readonly mime: string; readonly bytes: Uint8Array }
  | { readonly ok: false; readonly reason: string };

export async function fetchRemoteImage(
  url: string,
  network: NetworkAdapter,
  maxBytes: number,
  timeoutMs: number,
): Promise<RemoteImage> {
  const match = HTTPS.exec(url);
  if (match === null) return { ok: false, reason: 'the address is not a plain https address' };
  const hostname = (match[1] ?? '').toLowerCase();
  const port = match[2] === undefined ? 443 : Number(match[2]);
  if (port !== 443) return { ok: false, reason: 'only the default https port is allowed' };
  if (hostname.startsWith('[')) return { ok: false, reason: 'address literals are not allowed' };
  if (isNumericHost(hostname) && !isStrictIpv4(hostname))
    return { ok: false, reason: 'the host is not a valid name or address' };
  if (hostname.endsWith('.') || hostname.startsWith('.') || hostname.includes('..'))
    return { ok: false, reason: 'the host is not valid' };
  let addresses: readonly string[];
  if (isStrictIpv4(hostname)) {
    addresses = [hostname];
  } else {
    try {
      addresses = await network.lookup(hostname);
    } catch {
      return { ok: false, reason: 'the host could not be resolved' };
    }
  }
  if (addresses.length === 0) return { ok: false, reason: 'the host did not resolve' };
  if (addresses.some((address) => isPrivateAddress(address))) {
    return { ok: false, reason: 'the host resolves to a private or reserved address' };
  }
  const address = addresses[0] ?? '';
  try {
    const response = await network.get({
      address,
      hostname,
      port,
      path: match[3] ?? '/',
      timeoutMs,
      maxBytes,
    });
    if (response.status !== 200)
      return { ok: false, reason: `the host answered with status ${String(response.status)}` };
    const mime = response.contentType.split(';')[0]?.trim().toLowerCase() ?? '';
    if (!IMAGE_TYPES.has(mime))
      return { ok: false, reason: 'the response is not a supported image type' };
    if (response.body.length === 0 || response.body.length > maxBytes)
      return { ok: false, reason: 'the image is empty or too large' };
    return { ok: true, mime, bytes: response.body };
  } catch {
    return { ok: false, reason: 'the image could not be fetched' };
  }
}
