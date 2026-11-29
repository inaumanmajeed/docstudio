import type { JsonValue } from '../core/index.js';
export interface LayerNode {
    readonly id: string;
    readonly type: string;
    readonly name: string | undefined;
    readonly children: readonly LayerNode[];
    readonly region?: {
        readonly owner: string;
        readonly kind: 'empty';
    } | {
        readonly owner: string;
        readonly kind: 'slot';
        readonly name: string;
    };
}
export interface LayerGroup {
    readonly key: 'header' | 'body' | 'footer';
    readonly nodes: readonly LayerNode[];
}
export declare function layerGroups(document: JsonValue, slotsOf?: (ref: unknown) => readonly string[]): LayerGroup[];
export declare function dropZone(rectTop: number, rectHeight: number, pointerY: number, canContain: boolean): 'before' | 'inside' | 'after';
export declare function canContain(type: string): boolean;
export declare function Layers(props: {
    readonly hidden: ReadonlySet<string>;
    readonly toggleHidden: (id: string) => void;
}): React.JSX.Element;
