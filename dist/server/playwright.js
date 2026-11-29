export async function launchPlaywright(options = {}) {
    const playwright = await import('playwright');
    return playwright.chromium.launch({ args: [...(options.args ?? [])] });
}
