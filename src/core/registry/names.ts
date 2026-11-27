const NAME_PATTERN = /^[A-Za-z][A-Za-z0-9_.-]{0,63}$/;
const FORBIDDEN_NAMES: ReadonlySet<string> = new Set(['__proto__', 'constructor', 'prototype']);

export function isValidRegistryName(name: string): boolean {
  return NAME_PATTERN.test(name) && !FORBIDDEN_NAMES.has(name);
}
