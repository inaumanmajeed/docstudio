export function countPages(bytes: Uint8Array): number {
  let text = '';
  const step = 8192;
  for (let i = 0; i < bytes.length; i += step) {
    text += String.fromCharCode(...bytes.subarray(i, Math.min(i + step, bytes.length)));
  }
  let best = 0;
  for (const match of text.matchAll(/\/Count\s+([0-9]{1,7})/g))
    best = Math.max(best, Number(match[1]));
  if (best > 0) return best;
  return [...text.matchAll(/\/Type\s*\/Page(?![s\w])/g)].length;
}

export function isPdf(bytes: Uint8Array): boolean {
  return bytes.length > 8 && String.fromCharCode(...bytes.subarray(0, 5)) === '%PDF-';
}
