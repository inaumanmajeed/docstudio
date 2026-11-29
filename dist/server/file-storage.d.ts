import { type Storage, type StorageLimits } from './storage.js';
export interface FileOperations {
    readonly writeFile: (path: string, data: string | Uint8Array) => Promise<void>;
    readonly rename: (from: string, to: string) => Promise<void>;
    readonly rm: (path: string) => Promise<void>;
}
export interface FileStorageOptions {
    readonly directory: string;
    readonly limits?: Partial<StorageLimits>;
    readonly now?: () => string;
    readonly operations?: Partial<FileOperations>;
}
export declare function createFileStorage(options: FileStorageOptions): Promise<Storage>;
