import type { NodeScope } from './data-context.js';
import { type NodeEntry } from './model.js';
export declare function validPropName(name: string): boolean;
export declare function InstanceTools(props: {
    readonly entry: NodeEntry;
    readonly scope: NodeScope;
}): React.JSX.Element;
