import type { BrowserLike } from './types.js';

export interface LaunchOptions {
  readonly args?: readonly string[];
}

export async function launchPlaywright(options: LaunchOptions = {}): Promise<BrowserLike> {
  const playwright = await import('playwright');
  return playwright.chromium.launch({ args: [...(options.args ?? [])] });
}
