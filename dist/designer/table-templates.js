import { resizeBodyRows, resizeColumns, MAX_BODY_ROWS, MAX_COLUMNS } from './table-edit.js';
const LINE = { width: 0.3, style: 'solid', color: '#98a2b3' };
const SOFT_LINE = { width: 0.3, style: 'solid', color: '#d0d5dd' };
const PADDING = 1.5;
function totalFooter(columnCount) {
    const label = { text: 'Total', style: { fontWeight: 'bold' } };
    if (columnCount > 1) {
        return [
            {
                style: { background: '#f2f4f7' },
                cells: [
                    { ...label, span: columnCount - 1 },
                    { text: '', align: 'end', style: { fontWeight: 'bold' } },
                ],
            },
        ];
    }
    return [{ style: { background: '#f2f4f7' }, cells: [label] }];
}
export const TABLE_TEMPLATES = [
    {
        id: 'blank',
        preview: {
            header: '#ffffff',
            headerText: '#667085',
            stripe: false,
            lines: false,
            footer: false,
        },
        rows: 3,
        columns: 3,
        data: false,
        build: () => ({ zebra: false }),
    },
    {
        id: 'grid',
        preview: {
            header: '#f2f4f7',
            headerText: '#1d2939',
            stripe: false,
            lines: true,
            footer: false,
        },
        rows: 3,
        columns: 3,
        data: false,
        build: () => ({
            columnStyle: { border: LINE, padding: PADDING },
            headerStyle: { fontWeight: 'bold', background: '#f2f4f7' },
            zebra: false,
        }),
    },
    {
        id: 'striped',
        preview: {
            header: '#e4e7ec',
            headerText: '#1d2939',
            stripe: true,
            lines: false,
            footer: false,
        },
        rows: 4,
        columns: 3,
        data: false,
        build: () => ({
            columnStyle: { padding: PADDING },
            headerStyle: { fontWeight: 'bold', background: '#e4e7ec' },
            zebra: true,
        }),
    },
    {
        id: 'dark',
        preview: { header: '#1d2939', headerText: '#ffffff', stripe: true, lines: true, footer: false },
        rows: 4,
        columns: 3,
        data: false,
        build: () => ({
            columnStyle: { border: SOFT_LINE, padding: PADDING },
            headerStyle: { fontWeight: 'bold', color: '#ffffff', background: '#1d2939' },
            zebra: true,
        }),
    },
    {
        id: 'accent',
        preview: { header: '#3b5bdb', headerText: '#ffffff', stripe: true, lines: true, footer: false },
        rows: 4,
        columns: 3,
        data: false,
        build: () => ({
            columnStyle: { border: { width: 0.3, style: 'solid', color: '#c7d7fe' }, padding: PADDING },
            headerStyle: { fontWeight: 'bold', color: '#ffffff', background: '#3b5bdb' },
            zebra: true,
        }),
    },
    {
        id: 'minimal',
        preview: {
            header: '#ffffff',
            headerText: '#101828',
            stripe: false,
            lines: false,
            footer: false,
        },
        rows: 3,
        columns: 3,
        data: false,
        build: () => ({
            columnStyle: { padding: PADDING },
            headerStyle: { fontWeight: 'bold' },
            zebra: false,
        }),
    },
    {
        id: 'totals',
        preview: { header: '#f2f4f7', headerText: '#1d2939', stripe: false, lines: true, footer: true },
        rows: 4,
        columns: 3,
        data: false,
        build: (columnCount) => ({
            columnStyle: { border: LINE, padding: PADDING },
            headerStyle: { fontWeight: 'bold', background: '#f2f4f7' },
            zebra: false,
            footer: totalFooter(columnCount),
        }),
    },
    {
        id: 'data',
        preview: {
            header: '#1d2939',
            headerText: '#ffffff',
            stripe: true,
            lines: false,
            footer: false,
        },
        rows: 0,
        columns: 3,
        data: true,
        build: () => ({
            columnStyle: { padding: PADDING },
            headerStyle: { fontWeight: 'bold', color: '#ffffff', background: '#1d2939' },
            zebra: true,
        }),
    },
];
function columnsFor(existing, count, styling, data) {
    return resizeColumns(existing, count).map((column) => {
        if (typeof column !== 'object' || column === null || Array.isArray(column))
            return column;
        const next = { ...column };
        Reflect.deleteProperty(next, 'style');
        Reflect.deleteProperty(next, 'headerStyle');
        if (styling.columnStyle !== undefined)
            next['style'] = styling.columnStyle;
        if (data) {
            const id = typeof next['id'] === 'string' ? next['id'] : 'value';
            next['cell'] = { path: id };
        }
        else {
            Reflect.deleteProperty(next, 'cell');
        }
        return next;
    });
}
export function applyTemplate(template, current, columnCount, rowCount) {
    const count = Math.min(Math.max(1, columnCount), MAX_COLUMNS);
    const styling = template.build(count);
    const rows = template.data ? 0 : Math.min(Math.max(0, rowCount), MAX_BODY_ROWS);
    return {
        columns: columnsFor(current.columns, count, styling, template.data),
        headerStyle: styling.headerStyle,
        rows: template.data ? undefined : resizeBodyRows(current.rows, rows, count),
        footer: styling.footer === undefined ? undefined : [...styling.footer],
        zebra: styling.zebra ? true : undefined,
        source: template.data ? { path: 'rows' } : undefined,
    };
}
