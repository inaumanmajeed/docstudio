export const UNIT_FOR_KEY = {
    x: 'mm',
    y: 'mm',
    w: 'mm',
    h: 'mm',
    width: 'mm',
    height: 'mm',
    gap: 'mm',
    thickness: 'mm',
    strokeWidth: 'mm',
    radius: 'mm',
    size: 'mm',
    padding: 'mm',
    margin: 'mm',
    margins: 'mm',
    fontSize: 'pt',
    letterSpacing: 'pt',
    rotate: '°',
};
const TEXT_LIKE = new Set(['text', 'pageNumber', 'table']);
const CONTAINERS = new Set([
    'stack',
    'row',
    'grid',
    'section',
    'fixed',
    'repeater',
]);
export const TYPOGRAPHY_KEYS = [
    'fontFamily',
    'fontSize',
    'fontWeight',
    'fontStyle',
    'lineHeight',
    'letterSpacing',
    'textAlign',
    'textDecoration',
    'color',
    'direction',
];
export const GROUP_KEYS = {
    typography: TYPOGRAPHY_KEYS,
    fill: ['background'],
    border: ['border'],
    spacing: ['padding', 'margin'],
    effects: ['opacity'],
};
export function styleGroupsFor(type) {
    if (TEXT_LIKE.has(type)) {
        return type === 'table'
            ? ['typography', 'fill', 'border', 'effects']
            : ['typography', 'fill', 'border', 'spacing', 'effects'];
    }
    if (CONTAINERS.has(type))
        return ['fill', 'border', 'spacing', 'effects'];
    switch (type) {
        case 'image':
            return ['border', 'spacing', 'effects'];
        case 'shape':
        case 'divider':
            return ['effects'];
        case 'barcode':
        case 'qr':
            return ['fill', 'spacing', 'effects'];
        default:
            return [];
    }
}
export function shownStyleKeys(type) {
    return new Set(styleGroupsFor(type).flatMap((group) => GROUP_KEYS[group]));
}
const LAYOUT_KEYS = new Set(['gap', 'align', 'justify', 'columns']);
const HIDDEN_KEYS = new Set(['width', 'height', 'content', 'config']);
export function splitTypeFields(fields, skip) {
    const usable = fields.filter((field) => !HIDDEN_KEYS.has(field.key) &&
        !skip.has(field.key) &&
        !(field.key === 'size' && field.kind === 'json'));
    return {
        layout: usable.filter((field) => LAYOUT_KEYS.has(field.key)),
        data: usable.filter((field) => field.expression === true),
        own: usable.filter((field) => !LAYOUT_KEYS.has(field.key) && field.expression !== true),
    };
}
export function humanize(key) {
    const spaced = key.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[._-]+/g, ' ');
    return spaced.charAt(0).toUpperCase() + spaced.slice(1).toLowerCase();
}
export function labelFor(messages, key) {
    return messages.insp[key] ?? humanize(key);
}
