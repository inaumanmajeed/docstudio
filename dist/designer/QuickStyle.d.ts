import type { JsonObject } from '../core/index.js';
export declare function QuickStyle(props: {
    readonly style: JsonObject;
    readonly label: string;
    readonly prefix: string;
    readonly onChange: (next: JsonObject, coalesce?: string) => void;
}): React.JSX.Element;
