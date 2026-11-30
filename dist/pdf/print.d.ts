export interface PrintWindow {
    focus(): void;
    print(): void;
    addEventListener(name: string, listener: () => void): void;
}
export interface PrintFrame {
    readonly style: {
        cssText: string;
    };
    readonly contentWindow: PrintWindow | null;
    srcdoc: string;
    setAttribute(name: string, value: string): void;
    addEventListener(name: string, listener: () => void): void;
    remove(): void;
}
export interface PrintDocument {
    createElement(tag: 'iframe'): PrintFrame;
    readonly body: {
        append(node: PrintFrame): void;
    };
}
export interface PrintOptions {
    readonly document?: PrintDocument;
    readonly timeoutMs?: number;
}
export declare function printHtml(html: string, options?: PrintOptions): Promise<void>;
