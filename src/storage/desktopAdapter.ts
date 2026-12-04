import { invoke } from '@tauri-apps/api/core';
import type { AppSnapshot, ID } from '../shared/types';
import type { EntityCollection, EntityRecord, SingletonCollection, StorageAdapter } from './adapter';

/** SQLite-backed adapter. Rust owns the database file; TS owns the schema. */
export class DesktopStorageAdapter implements StorageAdapter {
  readonly platform = 'desktop' as const;

  async loadSnapshot(): Promise<AppSnapshot> {
    return invoke<AppSnapshot>('storage_load');
  }

  async persistSnapshot(snapshot: AppSnapshot): Promise<void> {
    await invoke('storage_persist', { snapshot });
  }

  async put<K extends EntityCollection>(collection: K, record: EntityRecord<K>): Promise<void> {
    await invoke('storage_put', { collection, record });
  }

  async putSingleton<K extends SingletonCollection>(collection: K, record: AppSnapshot[K]): Promise<void> {
    await invoke('storage_put_singleton', { collection, record });
  }

  async remove(collection: EntityCollection, id: ID): Promise<void> {
    await invoke('storage_remove', { collection, id });
  }

  async setMeta(key: string, value: string): Promise<void> {
    await invoke('storage_set_meta', { key, value });
  }

  async clear(): Promise<void> {
    await invoke('storage_clear');
  }
}
