export function parseComponentRef(ref) {
    const at = ref.indexOf('@');
    if (at < 0)
        return { name: ref, version: undefined };
    return { name: ref.slice(0, at), version: ref.slice(at + 1) };
}
