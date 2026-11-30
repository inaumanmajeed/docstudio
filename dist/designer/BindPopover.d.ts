export interface BindPopoverProps {
    readonly nodeId: string;
    readonly anchor: DOMRect;
    readonly onClose: () => void;
}
export declare function BindPopover(props: BindPopoverProps): React.JSX.Element | null;
