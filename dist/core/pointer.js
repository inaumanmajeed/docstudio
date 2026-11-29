export function escapePointerSegment(segment) {
    return segment.replaceAll('~', '~0').replaceAll('/', '~1');
}
export function unescapePointerSegment(segment) {
    return segment.replaceAll('~1', '/').replaceAll('~0', '~');
}
export function appendPointer(base, segment) {
    return `${base}/${escapePointerSegment(String(segment))}`;
}
export function parsePointer(pointer) {
    if (pointer === '')
        return [];
    if (!pointer.startsWith('/'))
        return undefined;
    return pointer.slice(1).split('/').map(unescapePointerSegment);
}
