import { type DocumentOutput } from './canvas-html.js';
export interface PreviewDialogProps {
    readonly result: DocumentOutput;
    readonly onClose: () => void;
}
export declare function PreviewDialog(props: PreviewDialogProps): React.JSX.Element;
