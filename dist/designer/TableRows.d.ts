import { type JsonValue } from '../core/index.js';
import type { NodeScope } from './data-context.js';
export declare function TableRows(props: {
    readonly entryId: string;
    readonly columns: readonly JsonValue[];
    readonly rows: readonly JsonValue[];
    readonly scope: NodeScope;
    readonly onChange: (next: readonly JsonValue[], coalesce?: string) => void;
}): React.JSX.Element;
