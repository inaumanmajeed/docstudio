export interface SplitterProps {
    readonly label: string;
    readonly value: number;
    readonly min: number;
    readonly max: number;
    readonly growsOnRight: boolean;
    readonly onChange: (value: number) => void;
}
export declare function clampWidth(value: number, min: number, max: number): number;
export declare function Splitter(props: SplitterProps): React.JSX.Element;
