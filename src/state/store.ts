import { create } from 'zustand';
import type {
  ActivityLog, AppSettings, AppSnapshot, AttendanceRecord, BackupFile, Goal, ID,
  MemorizationPortion, MemorizationSession, Reminder, RevisionRecord, RevisionSchedule, StudentProfile,
} from '../shared/types';
import { PROJECT_CREATION_DATE } from '../shared/appInfo';
import { createBackup, mergeBackup, restoreBackup } from '../shared/domain/backup';
import { createEmptySnapshot } from '../shared/domain/defaults';
import { now, uid } from '../shared/utils';
import { MemoryStorageAdapter } from '../storage/memoryAdapter';
import { DesktopStorageAdapter } from '../storage/desktopAdapter';
import { isDesktopRuntime, type StorageAdapter } from '../storage/adapter';

function detectAdapter(): StorageAdapter {
  if (typeof window === 'undefined') return new MemoryStorageAdapter();
  return isDesktopRuntime() ? new DesktopStorageAdapter() : new MemoryStorageAdapter();
}

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

interface AppState {
  snapshot: AppSnapshot;
  adapter: StorageAdapter;
  initialized: boolean;
  status: SaveStatus;
  errorAr: string | null;
  onboardingOpen: boolean;
  openOnboarding: () => void;
  closeOnboarding: () => void;
  initialize: () => Promise<void>;
  persist: (next: AppSnapshot) => Promise<void>;
  saveAttendance: (record: AttendanceRecord) => Promise<void>;
  removeAttendance: (id: ID) => Promise<void>;
  saveSession: (session: MemorizationSession, portions: MemorizationPortion[]) => Promise<void>;
  removeSession: (id: ID) => Promise<void>;
  saveRevision: (record: RevisionRecord) => Promise<void>;
  removeRevision: (id: ID) => Promise<void>;
  saveSchedule: (record: RevisionSchedule) => Promise<void>;
  removeSchedule: (id: ID) => Promise<void>;
  saveGoal: (record: Goal) => Promise<void>;
  removeGoal: (id: ID) => Promise<void>;
  saveReminder: (record: Reminder) => Promise<void>;
  removeReminder: (id: ID) => Promise<void>;
  updateProfile: (patch: Partial<StudentProfile>) => Promise<void>;
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  setDraft: (payload: unknown) => Promise<void>;
  clearDraft: () => Promise<void>;
  setMeta: (key: string, value: string) => Promise<void>;
  logActivity: (actionAr: string, entity: string, entityId: ID | null, detailsAr?: string) => Promise<void>;
  exportBackup: () => BackupFile;
  markBackupExported: () => Promise<void>;
  importBackup: (file: BackupFile, mode: 'replace' | 'merge') => Promise<void>;
  clearAll: () => Promise<void>;
}

const initialSnapshot = createEmptySnapshot();

export const useAppStore = create<AppState>((set, get) => ({
  snapshot: initialSnapshot,
  adapter: detectAdapter(),
  initialized: false,
  status: 'idle',
  errorAr: null,
  onboardingOpen: false,
  openOnboarding: () => set({ onboardingOpen: true }),
  closeOnboarding: () => set({ onboardingOpen: false }),

  initialize: async () => {
    if (get().initialized) return;
    try {
      const snapshot = await get().adapter.loadSnapshot();
      if (snapshot.meta.projectCreationDate !== PROJECT_CREATION_DATE || snapshot.meta.projectCreationDateConfirmed !== 'true') {
        const normalized: AppSnapshot = {
          ...snapshot,
          meta: {
            ...snapshot.meta,
            projectCreationDate: PROJECT_CREATION_DATE,
            projectCreationDateConfirmed: 'true',
          },
        };
        await get().adapter.persistSnapshot(normalized);
        set({ snapshot: normalized, initialized: true, status: 'saved', errorAr: null });
        return;
      }
      set({ snapshot, initialized: true, status: 'saved', errorAr: null });
    } catch (error) {
      set({ initialized: true, status: 'error', errorAr: error instanceof Error ? error.message : String(error) });
    }
  },

  persist: async (next) => {
    set({ snapshot: next, status: 'saving', errorAr: null });
    try {
      await get().adapter.persistSnapshot(next);
      set({ status: 'saved' });
    } catch (error) {
      set({ status: 'error', errorAr: error instanceof Error ? error.message : String(error) });
      throw error;
    }
  },

  saveAttendance: async (record) => {
    const current = get().snapshot;
    // One attendance record per calendar day, even if the incoming id differs
    // (for example after a merge). Keep the original id and creation time.
    const sameDay = current.attendance.find((a) => a.date === record.date);
    const stamped: AttendanceRecord = {
      ...record,
      id: sameDay?.id ?? record.id,
      createdAt: sameDay?.createdAt ?? record.createdAt,
      updatedAt: now(),
    };
    const next: AppSnapshot = {
      ...current,
      attendance: sameDay
        ? current.attendance.map((a) => (a.id === stamped.id ? stamped : a))
        : [...current.attendance, stamped],
    };
    await get().persist(next);
  },

  removeAttendance: async (id) => {
    const s = get().snapshot;
    await get().persist({ ...s, attendance: s.attendance.filter((a) => a.id !== id) });
  },

  saveSession: async (session, portions) => {
    const s = get().snapshot;
    const stamped = { ...session, updatedAt: now() };
    const others = s.portions.filter((p) => p.sessionId !== session.id);
    const next: AppSnapshot = {
      ...s,
      sessions: s.sessions.some((x) => x.id === session.id)
        ? s.sessions.map((x) => (x.id === session.id ? stamped : x))
        : [...s.sessions, stamped],
      portions: [...others, ...portions],
    };
    await get().persist(next);
  },

  removeSession: async (id) => {
    const s = get().snapshot;
    await get().persist({
      ...s,
      sessions: s.sessions.filter((x) => x.id !== id),
      portions: s.portions.filter((p) => p.sessionId !== id),
    });
  },

  saveRevision: async (record) => {
    const s = get().snapshot;
    const stamped = { ...record, updatedAt: now() };
    await get().persist({
      ...s,
      revisions: s.revisions.some((r) => r.id === record.id)
        ? s.revisions.map((r) => (r.id === record.id ? stamped : r))
        : [...s.revisions, stamped],
    });
  },

  removeRevision: async (id) => {
    const s = get().snapshot;
    await get().persist({
      ...s,
      revisions: s.revisions.filter((r) => r.id !== id),
      schedules: s.schedules.map((sc) => ({ ...sc, revisionRecordIds: sc.revisionRecordIds.filter((r) => r !== id) })),
    });
  },

  saveSchedule: async (record) => {
    const s = get().snapshot;
    const stamped = { ...record, updatedAt: now() };
    await get().persist({
      ...s,
      schedules: s.schedules.some((x) => x.id === record.id)
        ? s.schedules.map((x) => (x.id === record.id ? stamped : x))
        : [...s.schedules, stamped],
    });
  },

  removeSchedule: async (id) => {
    const s = get().snapshot;
    await get().persist({ ...s, schedules: s.schedules.filter((x) => x.id !== id) });
  },

  saveGoal: async (record) => {
    const s = get().snapshot;
    const stamped = { ...record, updatedAt: now() };
    await get().persist({
      ...s,
      goals: s.goals.some((g) => g.id === record.id)
        ? s.goals.map((g) => (g.id === record.id ? stamped : g))
        : [...s.goals, stamped],
    });
  },

  removeGoal: async (id) => {
    const s = get().snapshot;
    await get().persist({ ...s, goals: s.goals.filter((g) => g.id !== id) });
  },

  saveReminder: async (record) => {
    const s = get().snapshot;
    const stamped = { ...record, updatedAt: now() };
    await get().persist({
      ...s,
      reminders: s.reminders.some((r) => r.id === record.id)
        ? s.reminders.map((r) => (r.id === record.id ? stamped : r))
        : [...s.reminders, stamped],
    });
  },

  removeReminder: async (id) => {
    const s = get().snapshot;
    await get().persist({ ...s, reminders: s.reminders.filter((r) => r.id !== id) });
  },

  updateProfile: async (patch) => {
    const s = get().snapshot;
    if (!s.profile) return;
    await get().persist({ ...s, profile: { ...s.profile, ...patch, updatedAt: now() } });
  },

  updateSettings: async (patch) => {
    const s = get().snapshot;
    if (!s.settings) return;
    await get().persist({ ...s, settings: { ...s.settings, ...patch, updatedAt: now() } });
  },

  setDraft: async (payload) => {
    const s = get().snapshot;
    const existing = s.drafts.find((d) => d.kind === 'daily-session');
    const draft = {
      id: existing?.id ?? 'draft-daily-session',
      kind: 'daily-session' as const,
      payload,
      createdAt: existing?.createdAt ?? now(),
      updatedAt: now(),
    };
    await get().persist({
      ...s,
      drafts: existing ? s.drafts.map((d) => (d.id === draft.id ? draft : d)) : [...s.drafts, draft],
    });
  },

  clearDraft: async () => {
    const s = get().snapshot;
    await get().persist({ ...s, drafts: s.drafts.filter((d) => d.kind !== 'daily-session') });
  },

  setMeta: async (key, value) => {
    const s = get().snapshot;
    await get().persist({ ...s, meta: { ...s.meta, [key]: value } });
  },

  logActivity: async (actionAr, entity, entityId, detailsAr = '') => {
    const s = get().snapshot;
    const record: ActivityLog = {
      id: uid(), at: now(), actionAr, entity, entityId, detailsAr,
      createdAt: now(), updatedAt: now(),
    };
    await get().persist({ ...s, activity: [record, ...s.activity].slice(0, 500) });
  },

  exportBackup: () => {
    const snapshot = get().snapshot;
    return createBackup(snapshot, get().adapter.platform);
  },

  markBackupExported: async () => {
    const s = get().snapshot;
    await get().persist({ ...s, meta: { ...s.meta, lastBackupAt: now() } });
  },

  importBackup: async (file, mode) => {
    const current = get().snapshot;
    const next = mode === 'replace' ? restoreBackup(file) : mergeBackup(current, file).snapshot;
    await get().persist({ ...next, meta: { ...next.meta, lastBackupAt: now() } });
  },

  clearAll: async () => {
    await get().adapter.clear();
    set({ snapshot: await get().adapter.loadSnapshot(), status: 'saved', errorAr: null });
  },
}));

export function validateWeights(settings: AppSettings): string[] {
  const { performance: p } = settings;
  const errors: string[] = [];
  const sum = p.memorizationWeight + p.revisionWeight + p.attendanceWeight;
  if (Math.abs(sum - 100) > 1e-6) errors.push('مجموع الأوزان يجب أن يساوي 100٪.');
  for (const [label, value] of [
    ['الحفظ', p.memorizationWeight], ['المراجعة', p.revisionWeight], ['الحضور', p.attendanceWeight],
  ] as const) {
    if (value < 0 || value > 100) errors.push(`وزن ${label} يجب أن يكون بين 0 و 100.`);
  }
  return errors;
}
