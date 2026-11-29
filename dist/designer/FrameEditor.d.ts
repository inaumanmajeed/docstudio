import type { JsonObject } from '../core/index.js';
import { type FrameValue } from './frame-math.js';
import type { Box } from './geometry.js';
export declare const OVERSHOOT_MM = 5;
export declare const ROTATE_STEP = 15;
export interface FrameEditorProps {
    readonly frame: FrameValue;
    readonly z: number | undefined;
    readonly container: Box;
    readonly containerMm: {
        readonly w: number;
        readonly h: number;
    };
    readonly siblings: readonly FrameValue[];
    readonly zoom: number;
    readonly label: string;
    readonly onPreview?: (frame: FrameValue | undefined) => void;
    readonly onCommit: (value: JsonObject, coalesceKey: string | undefined) => void;
}
export declare function frameToJson(frame: FrameValue, z: number | undefined): JsonObject;
export declare function FrameEditor(props: FrameEditorProps): React.JSX.Element;
