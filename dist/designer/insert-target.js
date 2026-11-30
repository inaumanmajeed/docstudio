const CONTAINERS = new Set(['stack', 'row', 'grid', 'section', 'fixed', 'repeater']);
export function insertTarget(index, selectedId) {
    const entry = selectedId === undefined ? undefined : index.entries.get(selectedId);
    if (entry === undefined)
        return { container: { kind: 'body' }, index: undefined };
    if (CONTAINERS.has(entry.type)) {
        return { container: { kind: 'node', id: entry.id, list: 'children' }, index: undefined };
    }
    return { container: entry.container, index: entry.index + 1 };
}
export function resolveInsertTarget(index, selection, region) {
    if (region !== undefined && selection.length === 0) {
        return { container: { kind: region }, index: undefined };
    }
    return insertTarget(index, selection[0]);
}
