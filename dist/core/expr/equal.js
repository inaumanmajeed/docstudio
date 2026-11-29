export function deepEqual(left, right) {
    if (left === right)
        return true;
    if (left === undefined || right === undefined)
        return false;
    const stack = [[left, right]];
    while (stack.length > 0) {
        const pair = stack.pop();
        if (pair === undefined)
            break;
        const [a, b] = pair;
        if (a === b)
            continue;
        if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null)
            return false;
        const aIsArray = Array.isArray(a);
        if (aIsArray !== Array.isArray(b))
            return false;
        if (Array.isArray(a) && Array.isArray(b)) {
            if (a.length !== b.length)
                return false;
            for (let i = 0; i < a.length; i += 1) {
                const x = a[i];
                const y = b[i];
                if (x === undefined || y === undefined)
                    return false;
                stack.push([x, y]);
            }
            continue;
        }
        if (Array.isArray(a) || Array.isArray(b))
            return false;
        const aKeys = Object.keys(a);
        if (aKeys.length !== Object.keys(b).length)
            return false;
        for (const key of aKeys) {
            if (!Object.hasOwn(b, key))
                return false;
            const x = a[key];
            const y = b[key];
            if (x === undefined || y === undefined)
                return false;
            stack.push([x, y]);
        }
    }
    return true;
}
const POWERS_OF_TEN = [1, 10, 100, 1e3, 1e4, 1e5, 1e6, 1e7, 1e8, 1e9, 1e10];
const FAST_PATH_LIMIT = 1e12;
const BOUNDARY_TOLERANCE = 1e-6;
function shiftDecimal(value, places) {
    const [mantissa = '0', exponent = '0'] = value.toExponential().split('e');
    return Number(`${mantissa}e${String(Number(exponent) + places)}`);
}
const INTEGER_THRESHOLD = 4_503_599_627_370_496;
export function roundHalfAwayFromZeroExact(value, digits) {
    if (Math.abs(value) >= INTEGER_THRESHOLD)
        return value;
    const sign = value < 0 ? -1 : 1;
    const rounded = Math.round(shiftDecimal(Math.abs(value), digits));
    return sign * shiftDecimal(rounded, -digits) || 0;
}
export function roundHalfAwayFromZero(value, digits) {
    const factor = POWERS_OF_TEN[digits];
    if (factor !== undefined) {
        const scaled = Math.abs(value) * factor;
        if (scaled < FAST_PATH_LIMIT) {
            const floor = Math.floor(scaled);
            const fraction = scaled - floor;
            if (Math.abs(fraction - 0.5) > BOUNDARY_TOLERANCE) {
                const rounded = fraction > 0.5 ? floor + 1 : floor;
                return (value < 0 ? -rounded : rounded) / factor || 0;
            }
        }
    }
    return roundHalfAwayFromZeroExact(value, digits);
}
