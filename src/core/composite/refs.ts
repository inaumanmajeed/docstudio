export interface ParsedComponentRef {
  readonly name: string;
  readonly version: string | undefined;
}

export function parseComponentRef(ref: string): ParsedComponentRef {
  const at = ref.indexOf('@');
  if (at < 0) return { name: ref, version: undefined };
  return { name: ref.slice(0, at), version: ref.slice(at + 1) };
}
