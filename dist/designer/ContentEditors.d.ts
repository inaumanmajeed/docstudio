import { type NodeScope } from './data-context.js';
import { type NodeEntry } from './model.js';
export declare function SegmentsEditor(props: {
    readonly entry: NodeEntry;
    readonly scope: NodeScope;
}): React.JSX.Element;
export declare function ConditionEditor(props: {
    readonly entry: NodeEntry;
    readonly scope: NodeScope;
}): React.JSX.Element;
export declare function StyleWhenEditor(props: {
    readonly entry: NodeEntry;
    readonly scope: NodeScope;
}): React.JSX.Element;
export declare function RepeaterTools(props: {
    readonly entry: NodeEntry;
    readonly scope: NodeScope;
}): React.JSX.Element;
