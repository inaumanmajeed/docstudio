import type { JsonObject } from '../core/index.js';
export declare function StyleProps(props: {
    readonly style: JsonObject;
    readonly label: string;
    readonly ordinal: string;
    readonly coalescePrefix: string;
    readonly onChange: (next: JsonObject, coalesce?: string) => void;
    readonly hide?: ReadonlySet<string>;
}): React.JSX.Element;
