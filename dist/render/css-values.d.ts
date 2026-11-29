export declare function formatNumber(value: number): string;
export declare function finiteWithin(value: unknown, min: number, max: number): number | undefined;
export declare function length(value: unknown, unit: 'mm' | 'pt', min: number, max: number): string | undefined;
export declare function color(value: unknown): string | undefined;
export declare function fontFamilies(value: unknown): string | undefined;
export declare function sizeValue(value: unknown): string | undefined;
export declare function trackValue(value: unknown): string | undefined;
export declare function oneOf<T extends string>(value: unknown, allowed: readonly T[]): T | undefined;
export declare function familyNames(value: unknown): readonly string[];
