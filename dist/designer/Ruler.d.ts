import { type RefObject } from 'react';
export interface RulerProps {
    readonly orientation: 'x' | 'y';
    readonly origin: number;
    readonly scroll: number;
    readonly zoom: number;
    readonly length: number;
    readonly pageMm: number;
    readonly range: {
        readonly start: number;
        readonly end: number;
    } | undefined;
    readonly label: string;
    readonly scroller: RefObject<HTMLElement | null>;
}
declare function RulerBase(props: RulerProps): React.JSX.Element;
export declare const Ruler: import("react").MemoExoticComponent<typeof RulerBase>;
export {};
