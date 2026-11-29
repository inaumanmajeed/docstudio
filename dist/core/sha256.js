const ROUND_CONSTANTS = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);
const INITIAL_STATE = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
];
const REPLACEMENT_CHARACTER = 0xfffd;
const HEX = '0123456789abcdef';
export class Sha256 {
    state = new Uint32Array(INITIAL_STATE);
    block = new Uint8Array(64);
    words = new Uint32Array(64);
    blockLength = 0;
    totalBytes = 0;
    pendingHighSurrogate = 0;
    finished = false;
    updateBytes(bytes) {
        this.assertOpen();
        for (let i = 0; i < bytes.length; i += 1)
            this.pushByte(bytes[i] ?? 0);
    }
    updateString(text) {
        this.assertOpen();
        for (let i = 0; i < text.length; i += 1) {
            const unit = text.charCodeAt(i);
            if (this.pendingHighSurrogate !== 0) {
                const high = this.pendingHighSurrogate;
                this.pendingHighSurrogate = 0;
                if (unit >= 0xdc00 && unit <= 0xdfff) {
                    this.writeCodePoint(0x10000 + ((high - 0xd800) << 10) + (unit - 0xdc00));
                    continue;
                }
                this.writeCodePoint(REPLACEMENT_CHARACTER);
            }
            if (unit < 0x80) {
                this.pushByte(unit);
            }
            else if (unit >= 0xd800 && unit <= 0xdbff) {
                this.pendingHighSurrogate = unit;
            }
            else if (unit >= 0xdc00 && unit <= 0xdfff) {
                this.writeCodePoint(REPLACEMENT_CHARACTER);
            }
            else {
                this.writeCodePoint(unit);
            }
        }
    }
    digestHex() {
        this.assertOpen();
        if (this.pendingHighSurrogate !== 0) {
            this.pendingHighSurrogate = 0;
            this.writeCodePoint(REPLACEMENT_CHARACTER);
        }
        this.finished = true;
        const bitLengthHigh = Math.floor(this.totalBytes / 0x20000000);
        const bitLengthLow = (this.totalBytes << 3) >>> 0;
        this.pushPadding(0x80);
        while (this.blockLength !== 56)
            this.pushPadding(0);
        this.pushLengthWord(bitLengthHigh);
        this.pushLengthWord(bitLengthLow);
        let hex = '';
        for (let i = 0; i < 8; i += 1) {
            const word = this.state[i] ?? 0;
            for (let shift = 28; shift >= 0; shift -= 4)
                hex += HEX.charAt((word >>> shift) & 0xf);
        }
        return hex;
    }
    assertOpen() {
        if (this.finished)
            throw new Error('Sha256 instance is already finalized');
    }
    writeCodePoint(codePoint) {
        if (codePoint < 0x80) {
            this.pushByte(codePoint);
        }
        else if (codePoint < 0x800) {
            this.pushByte(0xc0 | (codePoint >> 6));
            this.pushByte(0x80 | (codePoint & 0x3f));
        }
        else if (codePoint < 0x10000) {
            this.pushByte(0xe0 | (codePoint >> 12));
            this.pushByte(0x80 | ((codePoint >> 6) & 0x3f));
            this.pushByte(0x80 | (codePoint & 0x3f));
        }
        else {
            this.pushByte(0xf0 | (codePoint >> 18));
            this.pushByte(0x80 | ((codePoint >> 12) & 0x3f));
            this.pushByte(0x80 | ((codePoint >> 6) & 0x3f));
            this.pushByte(0x80 | (codePoint & 0x3f));
        }
    }
    pushByte(byte) {
        this.block[this.blockLength] = byte;
        this.blockLength += 1;
        this.totalBytes += 1;
        if (this.blockLength === 64)
            this.compress();
    }
    pushPadding(byte) {
        this.block[this.blockLength] = byte;
        this.blockLength += 1;
        if (this.blockLength === 64)
            this.compress();
    }
    pushLengthWord(word) {
        this.pushPadding((word >>> 24) & 0xff);
        this.pushPadding((word >>> 16) & 0xff);
        this.pushPadding((word >>> 8) & 0xff);
        this.pushPadding(word & 0xff);
    }
    compress() {
        const w = this.words;
        const block = this.block;
        for (let i = 0; i < 16; i += 1) {
            const offset = i * 4;
            w[i] =
                (((block[offset] ?? 0) << 24) |
                    ((block[offset + 1] ?? 0) << 16) |
                    ((block[offset + 2] ?? 0) << 8) |
                    (block[offset + 3] ?? 0)) >>>
                    0;
        }
        for (let i = 16; i < 64; i += 1) {
            const w15 = w[i - 15] ?? 0;
            const w2 = w[i - 2] ?? 0;
            const s0 = ((w15 >>> 7) | (w15 << 25)) ^ ((w15 >>> 18) | (w15 << 14)) ^ (w15 >>> 3);
            const s1 = ((w2 >>> 17) | (w2 << 15)) ^ ((w2 >>> 19) | (w2 << 13)) ^ (w2 >>> 10);
            w[i] = ((w[i - 16] ?? 0) + s0 + (w[i - 7] ?? 0) + s1) >>> 0;
        }
        const s = this.state;
        let a = s[0] ?? 0;
        let b = s[1] ?? 0;
        let c = s[2] ?? 0;
        let d = s[3] ?? 0;
        let e = s[4] ?? 0;
        let f = s[5] ?? 0;
        let g = s[6] ?? 0;
        let h = s[7] ?? 0;
        for (let i = 0; i < 64; i += 1) {
            const sum1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
            const choose = (e & f) ^ (~e & g);
            const temp1 = (h + sum1 + choose + (ROUND_CONSTANTS[i] ?? 0) + (w[i] ?? 0)) >>> 0;
            const sum0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
            const majority = (a & b) ^ (a & c) ^ (b & c);
            const temp2 = (sum0 + majority) >>> 0;
            h = g;
            g = f;
            f = e;
            e = (d + temp1) >>> 0;
            d = c;
            c = b;
            b = a;
            a = (temp1 + temp2) >>> 0;
        }
        s[0] = ((s[0] ?? 0) + a) >>> 0;
        s[1] = ((s[1] ?? 0) + b) >>> 0;
        s[2] = ((s[2] ?? 0) + c) >>> 0;
        s[3] = ((s[3] ?? 0) + d) >>> 0;
        s[4] = ((s[4] ?? 0) + e) >>> 0;
        s[5] = ((s[5] ?? 0) + f) >>> 0;
        s[6] = ((s[6] ?? 0) + g) >>> 0;
        s[7] = ((s[7] ?? 0) + h) >>> 0;
        this.blockLength = 0;
    }
}
export function sha256Hex(text) {
    const hasher = new Sha256();
    hasher.updateString(text);
    return hasher.digestHex();
}
