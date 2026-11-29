export function statsOf(tree) {
    let nodes = 0;
    let tableRows = 0;
    let cells = 0;
    let textRuns = 0;
    const pending = [
        ...tree.body,
        ...(tree.header?.children ?? []),
        ...(tree.footer?.children ?? []),
    ];
    for (let node = pending.pop(); node !== undefined; node = pending.pop()) {
        nodes += 1;
        if (node.kind === 'text')
            textRuns += node.runs.length;
        if (node.kind === 'table') {
            tableRows += node.rows.length;
            for (const row of node.rows)
                cells += row.cells.length;
        }
        if ('children' in node)
            pending.push(...node.children);
    }
    return { nodes, tableRows, cells, textRuns };
}
export function countSeverities(diagnostics) {
    let errors = 0;
    let warnings = 0;
    for (const diagnostic of diagnostics) {
        if (diagnostic.severity === 'error')
            errors += 1;
        else
            warnings += 1;
    }
    return { errors, warnings };
}
