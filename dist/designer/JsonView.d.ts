import { type Diagnostic, type JsonValue } from '../core/index.js';
export type ApplyOutcome = {
    readonly ok: true;
} | {
    readonly ok: false;
    readonly message: string;
    readonly diagnostics: readonly Diagnostic[];
};
export declare function parseJsonText(text: string): {
    readonly ok: true;
    readonly value: JsonValue;
} | {
    readonly ok: false;
};
export declare function JsonView(): React.JSX.Element;
