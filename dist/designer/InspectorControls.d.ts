import type { JsonValue } from '../core/index.js';
export declare function SpacingControl(props: {
    readonly label: string;
    readonly value: JsonValue | undefined;
    readonly disabled: boolean;
    readonly unit: string;
    readonly placeholder?: string;
    readonly mixed?: boolean;
    readonly onCommit: (value: JsonValue | undefined) => void;
    readonly title?: string;
}): React.JSX.Element;
export declare function BorderControl(props: {
    readonly value: JsonValue | undefined;
    readonly disabled: boolean;
    readonly onCommit: (value: JsonValue | undefined) => void;
    readonly onPatch?: (key: string, value: JsonValue | undefined) => void;
    readonly mixed?: boolean;
}): React.JSX.Element;
export declare function TextAlignControl(props: {
    readonly value: JsonValue | undefined;
    readonly disabled: boolean;
    readonly onCommit: (value: JsonValue | undefined) => void;
}): React.JSX.Element;
