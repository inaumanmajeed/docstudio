function parseIpv4(text) {
    const parts = text.split('.');
    if (parts.length !== 4)
        return undefined;
    const octets = [];
    for (const part of parts) {
        if (!/^(0|[1-9][0-9]{0,2})$/.test(part))
            return undefined;
        const value = Number(part);
        if (value > 255)
            return undefined;
        octets.push(value);
    }
    return octets;
}
function isPrivateIpv4(octets) {
    const [a = 0, b = 0, c = 0] = octets;
    if (a === 0 || a === 10 || a === 127)
        return true;
    if (a === 100 && b >= 64 && b <= 127)
        return true;
    if (a === 169 && b === 254)
        return true;
    if (a === 172 && b >= 16 && b <= 31)
        return true;
    if (a === 192 && b === 0 && (c === 0 || c === 2))
        return true;
    if (a === 192 && b === 168)
        return true;
    if (a === 198 && (b === 18 || b === 19))
        return true;
    if (a === 198 && b === 51 && c === 100)
        return true;
    if (a === 203 && b === 0 && c === 113)
        return true;
    return a >= 224;
}
function parseIpv6(text) {
    let source = text;
    const zone = source.indexOf('%');
    if (zone >= 0)
        source = source.slice(0, zone);
    let tail = [];
    const lastColon = source.lastIndexOf(':');
    if (source.includes('.') && lastColon >= 0) {
        const octets = parseIpv4(source.slice(lastColon + 1));
        if (octets === undefined)
            return undefined;
        tail = [((octets[0] ?? 0) << 8) | (octets[1] ?? 0), ((octets[2] ?? 0) << 8) | (octets[3] ?? 0)];
        source = source.slice(0, lastColon + 1) + '0:0';
    }
    const halves = source.split('::');
    if (halves.length > 2)
        return undefined;
    const toGroups = (part) => {
        if (part === '')
            return [];
        const groups = [];
        for (const group of part.split(':')) {
            if (!/^[0-9a-fA-F]{1,4}$/.test(group))
                return undefined;
            groups.push(parseInt(group, 16));
        }
        return groups;
    };
    const head = toGroups(halves[0] ?? '');
    const rest = halves.length === 2 ? toGroups(halves[1] ?? '') : [];
    if (head === undefined || rest === undefined)
        return undefined;
    let groups;
    if (halves.length === 2) {
        const missing = 8 - head.length - rest.length;
        if (missing < 1)
            return undefined;
        groups = [...head, ...new Array(missing).fill(0), ...rest];
    }
    else {
        groups = head;
    }
    if (groups.length !== 8)
        return undefined;
    if (tail.length === 2)
        groups = [...groups.slice(0, 6), tail[0] ?? 0, tail[1] ?? 0];
    return groups;
}
function isPrivateIpv6(groups) {
    const [g0 = 0, g1 = 0, g2 = 0, g3 = 0, g4 = 0, g5 = 0, g6 = 0, g7 = 0] = groups;
    const embedded = [g6 >> 8, g6 & 255, g7 >> 8, g7 & 255];
    if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0) {
        if (g6 === 0 && (g7 === 0 || g7 === 1))
            return true;
        return isPrivateIpv4(embedded);
    }
    if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0xffff)
        return isPrivateIpv4(embedded);
    if (g0 === 0x64 && g1 === 0xff9b)
        return isPrivateIpv4(embedded);
    if (g0 === 0x2002)
        return isPrivateIpv4([g1 >> 8, g1 & 255, g2 >> 8, g2 & 255]);
    if ((g0 & 0xfe00) === 0xfc00)
        return true;
    if ((g0 & 0xffc0) === 0xfe80)
        return true;
    if ((g0 & 0xff00) === 0xff00)
        return true;
    if (g0 === 0x2001 && g1 === 0x0db8)
        return true;
    if (g0 === 0x2001 && g1 === 0)
        return true;
    return false;
}
export function isPrivateAddress(address) {
    const v4 = parseIpv4(address);
    if (v4 !== undefined)
        return isPrivateIpv4(v4);
    const v6 = parseIpv6(address);
    if (v6 !== undefined)
        return isPrivateIpv6(v6);
    return true;
}
export function isNumericHost(hostname) {
    return (/^[0-9.]+$/.test(hostname) || /^0[xX][0-9a-fA-F.]*$/.test(hostname) || hostname.includes(':'));
}
export function isStrictIpv4(hostname) {
    return parseIpv4(hostname) !== undefined;
}
