import { type TableTemplate } from './table-templates.js';
export declare function TableSetup(props: {
    readonly columnCount: number;
    readonly rowCount: number;
    readonly onResize: (rows: number, columns: number) => void;
    readonly onTemplate: (template: TableTemplate, rows: number, columns: number) => void;
}): React.JSX.Element;
