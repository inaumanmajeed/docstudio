import type { BrowserLike } from './types.js';
export interface LaunchOptions {
    readonly args?: readonly string[];
}
export declare function launchPlaywright(options?: LaunchOptions): Promise<BrowserLike>;
