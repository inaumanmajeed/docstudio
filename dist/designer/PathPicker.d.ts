import { type NodeScope } from './data-context.js';
export interface PathPickerProps {
    readonly label: string;
    readonly value: string;
    readonly scope: NodeScope;
    readonly disabled: boolean;
    readonly onCommit: (path: string) => void;
}
export declare function PathPicker(props: PathPickerProps): React.JSX.Element;
