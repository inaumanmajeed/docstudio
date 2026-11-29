const TEXT_ENTITIES = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
};
const NEEDS_ESCAPE = /[&<>"']/;
const ESCAPE_ALL = /[&<>"']/g;
function isStrippedCode(code) {
    return (code <= 0x08 ||
        code === 0x0b ||
        code === 0x0c ||
        (code >= 0x0e && code <= 0x1f) ||
        code === 0x7f ||
        code === 0xfffe ||
        code === 0xffff);
}
function stripControls(value) {
    for (let i = 0; i < value.length; i += 1) {
        if (isStrippedCode(value.charCodeAt(i))) {
            let clean = '';
            for (let j = 0; j < value.length; j += 1) {
                if (!isStrippedCode(value.charCodeAt(j)))
                    clean += value.charAt(j);
            }
            return clean;
        }
    }
    return value;
}
export function escapeHtml(value) {
    const clean = stripControls(value);
    return NEEDS_ESCAPE.test(clean)
        ? clean.replace(ESCAPE_ALL, (char) => TEXT_ENTITIES[char] ?? char)
        : clean;
}
export function escapeText(value) {
    return escapeHtml(value).replaceAll('\r\n', '\n').replaceAll('\r', '\n').replaceAll('\n', '<br>');
}
