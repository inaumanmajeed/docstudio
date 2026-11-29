function isRecord(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}
export function isRdt(value) {
    if (!isRecord(value) || value['rdtVersion'] !== '1')
        return false;
    const page = value['page'];
    if (!isRecord(page))
        return false;
    const { width, height, margins } = page;
    if (typeof width !== 'number' || typeof height !== 'number')
        return false;
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0)
        return false;
    if (!Array.isArray(margins) || margins.length !== 4)
        return false;
    if (!Array.isArray(value['body']))
        return false;
    return true;
}
