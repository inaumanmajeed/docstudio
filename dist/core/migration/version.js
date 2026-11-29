const VERSION = /^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/;
export function parseVersion(text) {
    if (typeof text !== 'string')
        return undefined;
    const match = VERSION.exec(text);
    if (match === null)
        return undefined;
    return { major: Number(match[1]), minor: Number(match[2]), patch: Number(match[3]) };
}
export function compareVersions(a, b) {
    if (a.major !== b.major)
        return a.major - b.major;
    if (a.minor !== b.minor)
        return a.minor - b.minor;
    return a.patch - b.patch;
}
export function formatVersion(version) {
    return `${String(version.major)}.${String(version.minor)}.${String(version.patch)}`;
}
