import { type Storage, type StorageLimits } from './storage.js';
export interface MemoryStorageOptions {
    readonly limits?: Partial<StorageLimits>;
    readonly now?: () => string;
}
export declare function createMemoryStorage(options?: MemoryStorageOptions): Storage;
