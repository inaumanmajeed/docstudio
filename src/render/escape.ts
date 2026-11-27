const TEXT_ENTITIES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

const NEEDS_ESCAPE = /[&<>"']/;
const ESCAPE_ALL = /[&<>"']/g;
function isStrippedCode(code: number): boolean {
  return (
    code <= 0x08 ||
    code === 0x0b ||
    code === 0x0c ||
    (code >= 0x0e && code <= 0x1f) ||
    code === 0x7f ||
    code === 0xfffe ||
    code === 0xffff
  );
}

function stripControls(value: string): string {
  for (let i = 0; i < value.length; i += 1) {
    if (isStrippedCode(value.charCodeAt(i))) {
      let clean = '';
      for (let j = 0; j < value.length; j += 1) {
        if (!isStrippedCode(value.charCodeAt(j))) clean += value.charAt(j);
      }
      return clean;
    }
  }
  return value;
}

export function escapeHtml(value: string): string {
  const clean = stripControls(value);
  return NEEDS_ESCAPE.test(clean)
    ? clean.replace(ESCAPE_ALL, (char) => TEXT_ENTITIES[char] ?? char)
    : clean;
}

export function escapeText(value: string): string {
  return escapeHtml(value).replaceAll('\r\n', '\n').replaceAll('\r', '\n').replaceAll('\n', '<br>');
}
