import { createEmptySnapshot } from '../shared/domain/defaults';
import type { AppSnapshot, ID } from '../shared/types';
import type { EntityCollection, EntityRecord, SingletonCollection, StorageAdapter } from './adapter';

/** Used by tests and as the SSR/build-time fallback. */
export class MemoryStorageAdapter implements StorageAdapter {
  readonly platform = 'web' as const;
  private snapshot: AppSnapshot = createEmptySnapshot();

  constructor(initial?: AppSnapshot) {
    if (initial) this.snapshot = structuredClone(initial);
  }

  async loadSnapshot(): Promise<AppSnapshot> {
    return structuredClone(this.snapshot);
  }

  async persistSnapshot(snapshot: AppSnapshot): Promise<void> {
    this.snapshot = structuredClone(snapshot);
  }

  async put<K extends EntityCollection>(collection: K, record: EntityRecord<K>): Promise<void> {
    const list = [...this.snapshot[collection]] as EntityRecord<K>[];
    const index = list.findIndex((r) => r.id === record.id);
    if (index >= 0) list[index] = record;
    else list.push(record);
    (this.snapshot as unknown as Record<string, unknown>)[collection] = list;
  }

  async putSingleton<K extends SingletonCollection>(collection: K, record: AppSnapshot[K]): Promise<void> {
    (this.snapshot as unknown as Record<string, unknown>)[collection] = structuredClone(record);
  }

  async remove(collection: EntityCollection, id: ID): Promise<void> {
    (this.snapshot as unknown as Record<string, unknown>)[collection] =
      (this.snapshot[collection] as Array<{ id: ID }>).filter((r) => r.id !== id);
  }

  async setMeta(key: string, value: string): Promise<void> {
    this.snapshot.meta[key] = value;
  }

  async clear(): Promise<void> {
    this.snapshot = createEmptySnapshot();
  }
}
