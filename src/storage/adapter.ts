import type { AppSnapshot, ID } from '../shared/types';

export type EntityCollection = Exclude<keyof AppSnapshot, 'schemaVersion' | 'meta' | 'profile' | 'settings'>;
export type SingletonCollection = 'profile' | 'settings';
export type EntityRecord<K extends EntityCollection> = AppSnapshot[K][number];

/**
 * Platform-neutral persistence contract. Application code only ever talks to
 * this interface; SQLite and in-memory test adapters are interchangeable.
 */
export interface StorageAdapter {
  readonly platform: 'web' | 'desktop';
  loadSnapshot(): Promise<AppSnapshot>;
  /** Full replacement used by restore/import. */
  persistSnapshot(snapshot: AppSnapshot): Promise<void>;
  put<K extends EntityCollection>(collection: K, record: EntityRecord<K>): Promise<void>;
  putSingleton<K extends SingletonCollection>(collection: K, record: AppSnapshot[K]): Promise<void>;
  remove(collection: EntityCollection, id: ID): Promise<void>;
  setMeta(key: string, value: string): Promise<void>;
  clear(): Promise<void>;
}

export function isDesktopRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}
