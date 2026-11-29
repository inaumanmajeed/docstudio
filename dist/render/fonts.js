import { createDiagnostic } from '../core/index.js';
import { base64 } from './assets.js';
import { finiteWithin, formatNumber, oneOf } from './css-values.js';
export const MAX_FONT_BYTES = 8 * 1024 * 1024;
const FAMILY = /^[A-Za-z0-9 _-]{1,64}$/;
const RANGE = /^U\+[0-9A-Fa-f?]{1,6}(-[0-9A-Fa-f]{1,6})?(,\s?U\+[0-9A-Fa-f?]{1,6}(-[0-9A-Fa-f]{1,6})?){0,200}$/;
const MIME = {
    woff2: 'font/woff2',
    woff: 'font/woff',
    truetype: 'font/ttf',
    opentype: 'font/otf',
};
function startsWith(data, signature) {
    return signature.every((value, index) => data[index] === value);
}
function signatureMatches(format, data) {
    switch (format) {
        case 'woff2':
            return startsWith(data, [0x77, 0x4f, 0x46, 0x32]);
        case 'woff':
            return startsWith(data, [0x77, 0x4f, 0x46, 0x46]);
        case 'truetype':
            return (startsWith(data, [0x00, 0x01, 0x00, 0x00]) || startsWith(data, [0x74, 0x72, 0x75, 0x65]));
        case 'opentype':
            return startsWith(data, [0x4f, 0x54, 0x54, 0x4f]);
    }
}
function problem(message) {
    return createDiagnostic('FONT_REJECTED', 'error', message, '');
}
export function createFontRegistry() {
    const faces = [];
    return {
        register(face) {
            if (!FAMILY.test(face.family))
                return problem('the font family name is not valid');
            if (oneOf(face.format, ['woff2', 'woff', 'truetype', 'opentype']) === undefined) {
                return problem('the font format is not supported');
            }
            if (face.weight !== undefined && finiteWithin(face.weight, 1, 1000) === undefined) {
                return problem('the font weight is not valid');
            }
            if (face.style !== undefined &&
                oneOf(face.style, ['normal', 'italic']) === undefined) {
                return problem('the font style is not valid');
            }
            if (face.unicodeRange !== undefined && !RANGE.test(face.unicodeRange)) {
                return problem('the unicode range is not valid');
            }
            if (face.data.length === 0 || face.data.length > MAX_FONT_BYTES) {
                return problem(`the font data is empty or larger than ${String(MAX_FONT_BYTES)} bytes`);
            }
            if (!signatureMatches(face.format, face.data))
                return problem('the font data does not match its format');
            faces.push(face);
            return undefined;
        },
        faces: () => faces,
    };
}
export function fontFaceCss(registry, families) {
    if (registry === undefined)
        return '';
    let css = '';
    for (const face of registry.faces()) {
        if (!families.has(face.family))
            continue;
        const range = face.unicodeRange === undefined ? '' : `;unicode-range:${face.unicodeRange}`;
        css += `@font-face{font-family:"${face.family}";font-style:${face.style ?? 'normal'};font-weight:${formatNumber(face.weight ?? 400)};font-display:block;src:url(data:${MIME[face.format]};base64,${base64(face.data)}) format("${face.format}")${range}}`;
    }
    return css;
}
