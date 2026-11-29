export declare class Sha256 {
    private readonly state;
    private readonly block;
    private readonly words;
    private blockLength;
    private totalBytes;
    private pendingHighSurrogate;
    private finished;
    updateBytes(bytes: Uint8Array): void;
    updateString(text: string): void;
    digestHex(): string;
    private assertOpen;
    private writeCodePoint;
    private pushByte;
    private pushPadding;
    private pushLengthWord;
    private compress;
}
export declare function sha256Hex(text: string): string;
