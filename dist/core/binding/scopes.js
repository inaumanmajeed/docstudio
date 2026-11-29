export function enterItem(parent, item, index, rows) {
    return { root: parent.root, current: item, parent, index, rows, props: parent.props };
}
export function enterProps(scope, props) {
    return {
        root: scope.root,
        current: scope.current,
        parent: scope.parent,
        index: scope.index,
        rows: scope.rows,
        props,
    };
}
export function createItemCursor(parent, rows) {
    const scope = {
        root: parent.root,
        current: null,
        parent,
        index: 0,
        rows,
        props: parent.props,
    };
    return {
        at(index) {
            scope.current = rows[index] ?? null;
            scope.index = index;
            return scope;
        },
    };
}
