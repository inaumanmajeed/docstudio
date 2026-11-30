function isPrintDocument(value) {
    return (typeof value === 'object' &&
        value !== null &&
        typeof Reflect.get(value, 'createElement') === 'function');
}
const DEFAULT_TIMEOUT_MS = 120_000;
export function printHtml(html, options = {}) {
    const fallback = Reflect.get(globalThis, 'document');
    const host = options.document ?? (isPrintDocument(fallback) ? fallback : undefined);
    if (host === undefined) {
        return Promise.reject(new Error('printHtml needs a browser document'));
    }
    return new Promise((resolve, reject) => {
        const frame = host.createElement('iframe');
        frame.setAttribute('title', 'Print document');
        frame.setAttribute('aria-hidden', 'true');
        frame.setAttribute('sandbox', 'allow-same-origin allow-modals');
        frame.style.cssText = 'position:fixed;width:0;height:0;border:0;visibility:hidden';
        let timer;
        let finished = false;
        const finish = (failure) => {
            if (finished)
                return;
            finished = true;
            if (timer !== undefined)
                clearTimeout(timer);
            frame.remove();
            if (failure === undefined)
                resolve();
            else
                reject(failure);
        };
        frame.addEventListener('load', () => {
            const target = frame.contentWindow;
            if (target === null) {
                finish(new Error('the print frame has no window'));
                return;
            }
            target.addEventListener('afterprint', () => {
                finish();
            });
            timer = setTimeout(() => {
                finish();
            }, options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
            try {
                target.focus();
                target.print();
            }
            catch (error) {
                finish(error instanceof Error ? error : new Error('printing failed'));
            }
        });
        frame.srcdoc = html;
        host.body.append(frame);
    });
}
