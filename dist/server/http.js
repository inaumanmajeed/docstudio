import { createServer } from 'node:http';
import { createDiagnostic } from '../core/index.js';
function send(response, status, diagnostics) {
    const body = JSON.stringify({ ok: false, diagnostics });
    response.writeHead(status, {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
        'x-content-type-options': 'nosniff',
    });
    response.end(body);
}
function problem(status, message, response) {
    send(response, status, [createDiagnostic('INVALID_PDF_REQUEST', 'error', message, '')]);
}
function concat(chunks, size) {
    const all = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
        all.set(chunk, offset);
        offset += chunk.length;
    }
    return all;
}
export function readBytes(request, maxBytes) {
    return new Promise((resolve) => {
        const chunks = [];
        let size = 0;
        let done = false;
        const finish = (value) => {
            if (done)
                return;
            done = true;
            resolve(value);
        };
        request.on('data', (chunk) => {
            if (done)
                return;
            size += chunk.length;
            if (size > maxBytes) {
                finish(undefined);
                return;
            }
            chunks.push(chunk);
        });
        request.on('end', () => {
            finish(concat(chunks, size));
        });
        request.on('error', () => {
            finish(undefined);
        });
    });
}
async function readBody(request, maxBytes) {
    const bytes = await readBytes(request, maxBytes);
    return bytes === undefined ? undefined : new TextDecoder().decode(bytes);
}
export function createPdfHandler(service, options = {}) {
    const maxBodyBytes = options.maxBodyBytes ?? 20 * 1024 * 1024;
    const handle = async (request, response) => {
        if (options.authorize?.(request.headers) === false) {
            response.writeHead(401, { 'cache-control': 'no-store' });
            response.end();
            return;
        }
        if (request.method !== 'POST') {
            response.writeHead(405, { allow: 'POST', 'cache-control': 'no-store' });
            response.end();
            return;
        }
        const type = request.headers['content-type'];
        if (typeof type !== 'string' || !type.toLowerCase().startsWith('application/json')) {
            problem(415, 'the content type must be application/json', response);
            return;
        }
        const text = await readBody(request, maxBodyBytes);
        if (text === undefined) {
            send(response, 413, [
                createDiagnostic('PDF_TOO_LARGE', 'error', 'the request body is too large', ''),
            ]);
            return;
        }
        let input;
        try {
            input = JSON.parse(text);
        }
        catch {
            problem(400, 'the request body is not valid JSON', response);
            return;
        }
        const result = await service.render(input);
        if (!result.ok) {
            send(response, result.status, result.diagnostics);
            return;
        }
        response.writeHead(200, {
            'content-type': 'application/pdf',
            'content-length': String(result.pdf.length),
            'cache-control': 'no-store',
            'x-content-type-options': 'nosniff',
            'x-docstudio-pages': String(result.pages),
        });
        response.end(result.pdf);
    };
    return (request, response) => {
        handle(request, response).catch(() => {
            if (!response.headersSent)
                send(response, 500, [
                    createDiagnostic('PDF_RENDER_FAILED', 'error', 'the request could not be handled', ''),
                ]);
            else
                response.end();
        });
    };
}
export function createPdfHttpServer(service, options = {}) {
    return createServer(createPdfHandler(service, options));
}
