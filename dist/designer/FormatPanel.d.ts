import type { Expr } from '../core/index.js';
import { type FormatResult } from './formatting.js';
export declare function FormatPanel(props: {
    readonly label: string;
    readonly value: Expr;
    readonly disabled: boolean;
    readonly onResult: (result: FormatResult) => void;
}): React.JSX.Element;
