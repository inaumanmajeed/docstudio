import { type Expr } from '../core/index.js';
import { type NodeScope } from './data-context.js';
import { type PreviewPurpose } from './expression-preview.js';
export interface ExpressionEditorProps {
    readonly label: string;
    readonly value: Expr;
    readonly scope: NodeScope;
    readonly purpose: PreviewPurpose;
    readonly disabled: boolean;
    readonly onChange: (next: Expr) => void;
}
export declare function ExpressionEditor(props: ExpressionEditorProps): React.JSX.Element;
