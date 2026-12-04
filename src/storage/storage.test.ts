import { beforeEach, describe, expect, it } from 'vitest';
import { MemoryStorageAdapter } from './memoryAdapter';
import type { StorageAdapter } from './adapter';
// Type-only import: invoking Tauri commands is not available in unit tests.
import type { DesktopStorageAdapter } from './desktopAdapter';
import { createBackup, validateBackup } from '../shared/domain/backup';
import { createDefaultSettings, createEmptySnapshot } from '../shared/domain/defaults';
import { computeAmount } from '../shared/domain/portions';
import { useAppStore } from '../state/store';
import type {
  AppSnapshot, AttendanceRecord, MemorizationPortion,
  MemorizationSession, RevisionRecord, RevisionSchedule,
} from '../shared/types';

const AT = '2026-01-01T00:00:00.000Z';
const DATE = '2026-01-06';

type Assert<T extends true> = T;
type DesktopImplementsStorageAdapter = Assert<DesktopStorageAdapter extends StorageAdapter ? true : false>;

function attendance(id: string, status: AttendanceRecord['status'] = 'present'): AttendanceRecord {
  return { id, date: DATE, status, noteAr: '', createdAt: AT, updatedAt: AT };
}

function session(id: string, type: 'new' | 'revision' = 'new'): MemorizationSession {
  return {
    id, createdAt: AT, updatedAt: AT, date: DATE, type, expectedTarget: 1, customTarget: false,
    notes: { recitationQuality: 'good', recitationErrorsAr: '', teacherNotesAr: '', reviewPointsAr: '' },
  };
}

function portion(id: string, sessionId: string): MemorizationPortion {
  return {
    id, createdAt: AT, updatedAt: AT, sessionId, date: DATE, kind: 'full_page',
    surahId: 114, startAyah: 1, endAyah: 6, pageNumber: 604,
    editionId: 'uthmani-madinah', amountPages: 1,
  };
}

function revision(id: string): RevisionRecord {
  return {
    id, createdAt: AT, updatedAt: AT, date: DATE, type: 'revision', surahId: 78,
    startAyah: 1, endAyah: 30, amountPages: 1, editionId: 'uthmani-madinah',
    scheduleId: null, quality: 'good', notesAr: '',
  };
}

function schedule(id: string, revisionRecordIds: string[]): RevisionSchedule {
  return {
    id, createdAt: AT, updatedAt: AT, sourcePortionId: 'p-1', surahId: 78,
    startAyah: 1, endAyah: 30, nextRevisionDate: DATE, priority: 'medium',
    status: 'pending', notesAr: '', revisionRecordIds,
  };
}

async function resetStore(initial: AppSnapshot = createEmptySnapshot(AT)): Promise<MemoryStorageAdapter> {
  const adapter = new MemoryStorageAdapter(initial);
  useAppStore.setState({
    adapter,
    snapshot: await adapter.loadSnapshot(),
    initialized: true,
    status: 'idle',
    errorAr: null,
  });
  return adapter;
}

describe('StorageAdapter contract', () => {
  it('DesktopStorageAdapter satisfies the desktop persistence interface', () => {
    const check: DesktopImplementsStorageAdapter = true;
    expect(check).toBe(true);
  });
});

describe('MemoryStorageAdapter', () => {
  it('starts from a desktop snapshot with defaults and clones its input', async () => {
    const adapter = new MemoryStorageAdapter();
    const loaded = await adapter.loadSnapshot();
    expect(loaded.profile?.id).toBe('profile-primary');
    expect(loaded.settings?.id).toBe('settings-primary');
    expect(loaded.goals).toHaveLength(4);
    expect(loaded.attendance).toEqual([]);
    expect(loaded.meta.projectCreationDate).toBeTruthy();

    loaded.attendance.push(attendance('a-1'));
    expect((await adapter.loadSnapshot()).attendance).toEqual([]);

    const initial: AppSnapshot = createEmptySnapshot(AT);
    initial.attendance.push(attendance('a-2'));
    const seeded = new MemoryStorageAdapter(initial);
    expect((await seeded.loadSnapshot()).attendance).toEqual([attendance('a-2')]);
    expect((await seeded.loadSnapshot()).attendance[0]).not.toBe(initial.attendance[0]);
  });

  it('supports put, putSingleton, setMeta, remove, persistSnapshot and clear', async () => {
    const adapter = new MemoryStorageAdapter(createEmptySnapshot(AT));
    await adapter.put('attendance', attendance('a-1'));
    await adapter.put('attendance', attendance('a-2', 'unexcused_absence'));
    await adapter.putSingleton('settings', { ...createDefaultSettings(AT), defaultTarget: 5 });
    await adapter.setMeta('lastBackupAt', AT);

    let loaded = await adapter.loadSnapshot();
    expect(loaded.attendance.map((a) => a.id)).toEqual(['a-1', 'a-2']);
    expect(loaded.settings?.defaultTarget).toBe(5);
    expect(loaded.meta.lastBackupAt).toBe(AT);

    await adapter.remove('attendance', 'a-1');
    loaded = await adapter.loadSnapshot();
    expect(loaded.attendance.map((a) => a.id)).toEqual(['a-2']);

    const full: AppSnapshot = createEmptySnapshot(AT);
    full.sessions.push(session('s-1'));
    full.portions.push(portion('p-1', 's-1'));
    await adapter.persistSnapshot(full);
    expect(await adapter.loadSnapshot()).toEqual(full);

    await adapter.clear();
    loaded = await adapter.loadSnapshot();
    expect(loaded.attendance).toEqual([]);
    expect(loaded.portions).toEqual([]);
    expect(loaded.settings?.id).toBe('settings-primary');
    expect(loaded.goals).toHaveLength(4);
  });
});

describe('backup portability', () => {
  it('exports a Wird backup from one adapter and imports it into another', async () => {
    const source: AppSnapshot = createEmptySnapshot(AT);
    source.sessions.push(session('s-1'));
    source.portions.push(portion('p-1', 's-1'));
    source.attendance.push(attendance('a-1'));

    const sourceAdapter = new MemoryStorageAdapter(source);
    const snapshot = await sourceAdapter.loadSnapshot();
    const backup = createBackup(snapshot, 'desktop', AT);

    expect(backup.format).toBe('WIRD_BACKUP');
    expect(backup.metadata.app).toBe('Wird');
    expect(validateBackup(backup).ok).toBe(true);

    const target = new MemoryStorageAdapter();
    await target.persistSnapshot(backup.data);
    expect(await target.loadSnapshot()).toEqual(snapshot);
  });

  it('accepts legacy MOOPX backups for data preservation', async () => {
    const legacy = createEmptySnapshot(AT);
    const backup = createBackup(legacy, 'desktop', AT);
    const legacyBackup = {
      ...backup,
      format: 'MOOPX_QURAN_BACKUP' as const,
      metadata: { ...backup.metadata, app: 'MOOPX Quran Tracker' as const },
    };

    expect(validateBackup(legacyBackup).ok).toBe(true);
  });
});

describe('store attendance', () => {
  beforeEach(async () => {
    await resetStore();
  });

  it('records attendance and persists it through the adapter', async () => {
    await useAppStore.getState().saveAttendance(attendance('a-1'));
    expect(useAppStore.getState().snapshot.attendance).toMatchObject([{
      id: 'a-1', date: DATE, status: 'present', noteAr: '', createdAt: AT,
    }]);
    expect(useAppStore.getState().status).toBe('saved');
    expect((await useAppStore.getState().adapter.loadSnapshot()).attendance).toHaveLength(1);
  });

  it('deduplicates by date even when a second record arrives with a different id', async () => {
    await useAppStore.getState().saveAttendance(attendance('a-1'));
    await useAppStore.getState().saveAttendance(attendance('a-2', 'unexcused_absence'));
    await useAppStore.getState().saveAttendance(attendance('a-1', 'present_with_excuse'));

    const records = useAppStore.getState().snapshot.attendance;
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({ id: 'a-1', status: 'present_with_excuse', createdAt: AT });
    expect(records[0].updatedAt).not.toBe(AT);
  });

  it('removes attendance and persists the removal', async () => {
    await useAppStore.getState().saveAttendance(attendance('a-1'));
    await useAppStore.getState().removeAttendance('a-1');
    expect(useAppStore.getState().snapshot.attendance).toEqual([]);
  });
});

describe('store sessions, revisions and drafts', () => {
  beforeEach(async () => {
    await resetStore();
  });

  it('saves a session with several portions and removes them together', async () => {
    const portions = [
      portion('p-1', 's-1'),
      { ...portion('p-2', 's-1'), surahId: 78, startAyah: 1, endAyah: 30, pageNumber: 582 },
    ];
    await useAppStore.getState().saveSession(session('s-1'), portions);
    expect(useAppStore.getState().snapshot.portions.map((p) => p.id)).toEqual(['p-1', 'p-2']);

    await useAppStore.getState().saveSession(session('s-1'), [portion('p-3', 's-1')]);
    expect(useAppStore.getState().snapshot.portions.map((p) => p.id)).toEqual(['p-3']);

    await useAppStore.getState().removeSession('s-1');
    expect(useAppStore.getState().snapshot.sessions).toEqual([]);
    expect(useAppStore.getState().snapshot.portions).toEqual([]);
  });

  it('removes revision ids from schedules when a revision is removed', async () => {
    const initial: AppSnapshot = createEmptySnapshot(AT);
    initial.revisions.push(revision('r-1'), revision('r-2'));
    initial.schedules.push(schedule('sc-1', ['r-1', 'r-2']));
    await resetStore(initial);

    await useAppStore.getState().removeRevision('r-1');
    expect(useAppStore.getState().snapshot.schedules[0].revisionRecordIds).toEqual(['r-2']);
  });

  it('stores and clears a single daily-session draft', async () => {
    await useAppStore.getState().setDraft({ date: DATE });
    await useAppStore.getState().setDraft({ date: '2026-01-07' });
    expect(useAppStore.getState().snapshot.drafts).toHaveLength(1);
    expect(useAppStore.getState().snapshot.drafts[0].payload).toEqual({ date: '2026-01-07' });

    await useAppStore.getState().clearDraft();
    expect(useAppStore.getState().snapshot.drafts).toEqual([]);
  });
});

describe('store initialisation and metadata', () => {
  it('loads a snapshot from the adapter only once', async () => {
    const initial: AppSnapshot = createEmptySnapshot(AT);
    initial.attendance.push(attendance('a-1'));
    const adapter = await resetStore();
    await adapter.persistSnapshot(initial);
    useAppStore.setState({ snapshot: createEmptySnapshot(AT), initialized: false });

    await useAppStore.getState().initialize();
    expect(useAppStore.getState().snapshot.attendance.map((a) => a.id)).toEqual(['a-1']);
    await useAppStore.getState().initialize();
    expect(useAppStore.getState().snapshot.attendance.map((a) => a.id)).toEqual(['a-1']);
  });

  it('stores onboarding and project metadata without changing records', async () => {
    await resetStore();
    await useAppStore.getState().setMeta('onboardingCompleted', '1');
    await useAppStore.getState().setMeta('projectCreationDate', '2026-12-04');

    const snapshot = useAppStore.getState().snapshot;
    expect(snapshot.meta.onboardingCompleted).toBe('1');
    expect(snapshot.meta.projectCreationDate).toBe('2026-12-04');
    expect(snapshot.attendance).toEqual([]);
  });

  it('creates deterministic portion amounts for the active edition', () => {
    expect(computeAmount('full_page', 114, 1, 6)).toBe(1);
    expect(computeAmount('partial', 114, 1, 3)).toBeCloseTo(0.2, 3);
  });
});
