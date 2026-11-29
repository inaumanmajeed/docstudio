export interface StyleSheet {
    className(declarations: string): string;
    css(): string;
}
export declare function createStyleSheet(prefix?: string): StyleSheet;
