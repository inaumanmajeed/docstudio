export const CODE128_PATTERNS = [
    '212222',
    '222122',
    '222221',
    '121223',
    '121322',
    '131222',
    '122213',
    '122312',
    '132212',
    '221213',
    '221312',
    '231212',
    '112232',
    '122132',
    '122231',
    '113222',
    '123122',
    '123221',
    '223211',
    '221132',
    '221231',
    '213212',
    '223112',
    '312131',
    '311222',
    '321122',
    '321221',
    '312212',
    '322112',
    '322211',
    '212123',
    '212321',
    '232121',
    '111323',
    '131123',
    '131321',
    '112313',
    '132113',
    '132311',
    '211313',
    '231113',
    '231311',
    '112133',
    '112331',
    '132131',
    '113123',
    '113321',
    '133121',
    '313121',
    '211331',
    '231131',
    '213113',
    '213311',
    '213131',
    '311123',
    '311321',
    '331121',
    '312113',
    '312311',
    '332111',
    '314111',
    '221411',
    '431111',
    '111224',
    '111422',
    '121124',
    '121421',
    '141122',
    '141221',
    '112214',
    '112412',
    '122114',
    '122411',
    '142112',
    '142211',
    '241211',
    '221114',
    '413111',
    '241112',
    '134111',
    '111242',
    '121142',
    '121241',
    '114212',
    '124112',
    '124211',
    '411212',
    '421112',
    '421211',
    '212141',
    '214121',
    '412121',
    '111143',
    '111341',
    '131141',
    '114113',
    '114311',
    '411113',
    '411311',
    '113141',
    '114131',
    '311141',
    '411131',
    '211412',
    '211214',
    '211232',
];
export const CODE128_STOP = '2331112';
export const CODE39_PATTERNS = {
    '0': 'nnnwwnwnn',
    '1': 'wnnwnnnnw',
    '2': 'nnwwnnnnw',
    '3': 'wnwwnnnnn',
    '4': 'nnnwwnnnw',
    '5': 'wnnwwnnnn',
    '6': 'nnwwwnnnn',
    '7': 'nnnwnnwnw',
    '8': 'wnnwnnwnn',
    '9': 'nnwwnnwnn',
    A: 'wnnnnwnnw',
    B: 'nnwnnwnnw',
    C: 'wnwnnwnnn',
    D: 'nnnnwwnnw',
    E: 'wnnnwwnnn',
    F: 'nnwnwwnnn',
    G: 'nnnnnwwnw',
    H: 'wnnnnwwnn',
    I: 'nnwnnwwnn',
    J: 'nnnnwwwnn',
    K: 'wnnnnnnww',
    L: 'nnwnnnnww',
    M: 'wnwnnnnwn',
    N: 'nnnnwnnww',
    O: 'wnnnwnnwn',
    P: 'nnwnwnnwn',
    Q: 'nnnnnnwww',
    R: 'wnnnnnwwn',
    S: 'nnwnnnwwn',
    T: 'nnnnwnwwn',
    U: 'wwnnnnnnw',
    V: 'nwwnnnnnw',
    W: 'wwwnnnnnn',
    X: 'nwnnwnnnw',
    Y: 'wwnnwnnnn',
    Z: 'nwwnwnnnn',
    '-': 'nwnnnnwnw',
    '.': 'wwnnnnwnn',
    ' ': 'nwwnnnwnn',
    '*': 'nwnnwnwnn',
    $: 'nwnwnwnnn',
    '/': 'nwnwnnnwn',
    '+': 'nwnnnwnwn',
    '%': 'nnnwnwnwn',
};
const EAN_L = [
    '0001101',
    '0011001',
    '0010011',
    '0111101',
    '0100011',
    '0110001',
    '0101111',
    '0111011',
    '0110111',
    '0001011',
];
const EAN_G = [
    '0100111',
    '0110011',
    '0011011',
    '0100001',
    '0011101',
    '0111001',
    '0000101',
    '0010001',
    '0001001',
    '0010111',
];
const EAN_R = [
    '1110010',
    '1100110',
    '1101100',
    '1000010',
    '1011100',
    '1001110',
    '1010000',
    '1000100',
    '1001000',
    '1110100',
];
const EAN_PARITY = [
    'LLLLLL',
    'LLGLGG',
    'LLGGLG',
    'LLGGGL',
    'LGLLGG',
    'LGGLLG',
    'LGGGLL',
    'LGLGLG',
    'LGLGGL',
    'LGGLGL',
];
export const BARCODE_MAX_LENGTH = 80;
function runsFromWidths(widths) {
    return Array.from(widths).map((digit) => Number(digit));
}
export function code128Bars(value) {
    if (value.length === 0 || value.length > BARCODE_MAX_LENGTH)
        return undefined;
    const codes = [104];
    for (const char of value) {
        const code = char.charCodeAt(0);
        if (char.length !== 1 || code < 32 || code > 126)
            return undefined;
        codes.push(code - 32);
    }
    let checksum = codes[0] ?? 0;
    for (let i = 1; i < codes.length; i += 1)
        checksum += (codes[i] ?? 0) * i;
    codes.push(checksum % 103);
    const runs = [];
    for (const code of codes)
        runs.push(...runsFromWidths(CODE128_PATTERNS[code] ?? ''));
    runs.push(...runsFromWidths(CODE128_STOP));
    return { modules: runs.reduce((a, b) => a + b, 0), runs };
}
export function code39Bars(value) {
    const upper = value.toUpperCase();
    if (upper.length === 0 || upper.length > BARCODE_MAX_LENGTH)
        return undefined;
    const runs = [];
    const text = `*${upper}*`;
    for (let i = 0; i < text.length; i += 1) {
        const pattern = CODE39_PATTERNS[text.charAt(i)];
        if (pattern === undefined || (i > 0 && i < text.length - 1 && text.charAt(i) === '*'))
            return undefined;
        for (const element of Array.from(pattern))
            runs.push(element === 'w' ? 3 : 1);
        if (i < text.length - 1)
            runs.push(1);
    }
    return { modules: runs.reduce((a, b) => a + b, 0), runs };
}
export function ean13Check(digits) {
    let sum = 0;
    for (let i = 0; i < 12; i += 1)
        sum += Number(digits.charAt(i)) * (i % 2 === 0 ? 1 : 3);
    return (10 - (sum % 10)) % 10;
}
export function ean13Bars(value) {
    if (!/^[0-9]{12,13}$/.test(value))
        return undefined;
    const digits = value.length === 12 ? value + String(ean13Check(value)) : value;
    if (Number(digits.charAt(12)) !== ean13Check(digits))
        return undefined;
    const parity = EAN_PARITY[Number(digits.charAt(0))] ?? '';
    let pattern = '101';
    for (let i = 1; i <= 6; i += 1) {
        const digit = Number(digits.charAt(i));
        pattern += (parity.charAt(i - 1) === 'L' ? EAN_L : EAN_G)[digit] ?? '';
    }
    pattern += '01010';
    for (let i = 7; i <= 12; i += 1)
        pattern += EAN_R[Number(digits.charAt(i))] ?? '';
    pattern += '101';
    const runs = [];
    let current = pattern.charAt(0);
    let length = 0;
    for (const char of pattern) {
        if (char === current) {
            length += 1;
        }
        else {
            runs.push(length);
            current = char;
            length = 1;
        }
    }
    runs.push(length);
    return { modules: pattern.length, runs };
}
export function barcodeBars(format, value) {
    switch (format) {
        case 'code128':
            return code128Bars(value);
        case 'code39':
            return code39Bars(value);
        case 'ean13':
            return ean13Bars(value);
    }
}
export function barcodeSvg(bars, label, startsWithBar = true) {
    const quiet = 10;
    const width = bars.modules + quiet * 2;
    let path = '';
    let x = quiet;
    bars.runs.forEach((run, index) => {
        const isBar = startsWithBar ? index % 2 === 0 : index % 2 === 1;
        if (isBar)
            path += `M${String(x)} 0h${String(run)}v50h-${String(run)}z`;
        x += run;
    });
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${String(width)} 50" role="img" aria-label="${label}" shape-rendering="crispEdges" preserveAspectRatio="none"><rect width="${String(width)}" height="50" fill="#fff"/><path d="${path}" fill="#000"/></svg>`;
}
