import {
  APP_VERSION,
  SCHEMA_VERSION,
  createDefaultProfile,
  createDefaultSettings,
} from './defaults';
import type { AppSnapshot, BackupFile, BackupFormat, BaseRecord, ID } from '../types';
import { ENTITY_COLLECTIONS } from '../types';
import { now } from '../utils';

export interface ValidationResult {
  ok: boolean;
  errorsAr: string[];
  warningsAr: string[];
  preview?: { exportedAt: string; platform: string; counts: Record<string, number>; schemaVersion: number };
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isISODate = (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isId = (v: unknown): v is string => typeof v === 'string' && v.length > 0;

function recordProblems(value: unknown, path: string, errorsAr: string[]): void {
  if (!isObject(value)) {
    errorsAr.push(`${path}: السجل ليس كائناً صالحاً.`);
    return;
  }
  if (!isId(value.id)) errorsAr.push(`${path}: معرّف السجل مفقود.`);
  if (typeof value.createdAt !== 'string' || Number.isNaN(Date.parse(value.createdAt))) errorsAr.push(`${path}: تاريخ الإنشاء غير صالح.`);
  if (typeof value.updatedAt !== 'string' || Number.isNaN(Date.parse(value.updatedAt))) errorsAr.push(`${path}: تاريخ التعديل غير صالح.`);
}

/** Structural validation used before any import touches local data. */
export function validateBackup(value: unknown): ValidationResult {
  const errorsAr: string[] = [];
  const warningsAr: string[] = [];
  if (!isObject(value)) return { ok: false, errorsAr: ['الملف ليس كائناً صالحاً.'], warningsAr };
  const allowedFormats: BackupFormat[] = ['WIRD_BACKUP', 'MOOPX_QURAN_BACKUP'];
  if (typeof value.format !== 'string' || !allowedFormats.includes(value.format as BackupFormat)) {
    errorsAr.push('صيغة الملف غير صحيحة.');
  }
  const metadata = value.metadata;
  const data = value.data;
  const meta: Record<string, unknown> = isObject(metadata) ? metadata : {};
  if (!isObject(metadata)) {
    errorsAr.push('بيانات الملف الوصفية مفقودة.');
  } else {
    if (meta.app !== 'Wird' && meta.app !== 'MOOPX Quran Tracker') {
      errorsAr.push('الملف ليس نسخة احتياطية من هذا التطبيق.');
    }
    if (typeof meta.schemaVersion !== 'number' || meta.schemaVersion < 1) errorsAr.push('إصدار المخطط غير صالح.');
    if (typeof meta.schemaVersion === 'number' && meta.schemaVersion > SCHEMA_VERSION) {
      errorsAr.push(`الملف من إصدار أحدث (${meta.schemaVersion}) من إصدار التطبيق الحالي (${SCHEMA_VERSION}).`);
    }
  }
  if (!isObject(data)) {
    errorsAr.push('بيانات النسخة الاحتياطية مفقودة.');
    return { ok: false, errorsAr, warningsAr };
  }

  for (const key of ENTITY_COLLECTIONS) {
    const list = data[key];
    if (!Array.isArray(list)) {
      errorsAr.push(`الحقل ${key} يجب أن يكون قائمة.`);
      continue;
    }
    const ids = new Set<ID>();
    list.forEach((item, index) => {
      recordProblems(item, `${key}[${index}]`, errorsAr);
      if (isObject(item)) {
        if (isId(item.id)) {
          if (ids.has(item.id)) errorsAr.push(`${key}: معرّف مكرر ${item.id}.`);
          ids.add(item.id);
        }
        if ('date' in item && !isISODate(item.date)) errorsAr.push(`${key}[${index}]: التاريخ غير صالح.`);
      }
    });
  }
  if (data.profile != null) recordProblems(data.profile, 'profile', errorsAr);
  if (data.settings != null) recordProblems(data.settings, 'settings', errorsAr);

  const sessions = Array.isArray(data.sessions) ? data.sessions : [];
  const sessionIds = new Set(sessions.filter(isObject).map((s) => s.id));
  const portions = Array.isArray(data.portions) ? data.portions : [];
  for (const [index, portion] of portions.entries()) {
    if (isObject(portion) && !sessionIds.has(portion.sessionId)) {
      errorsAr.push(`portions[${index}]: جلسة غير موجودة (${String(portion.sessionId)}).`);
    }
  }

  if (errorsAr.length) return { ok: false, errorsAr, warningsAr };
  return {
    ok: true,
    errorsAr,
    warningsAr,
    preview: {
      exportedAt: String(meta.exportedAt ?? ''),
      platform: String(meta.platform ?? ''),
      schemaVersion: Number(meta.schemaVersion),
      counts: Object.fromEntries(ENTITY_COLLECTIONS.map((key) => [key, (data[key] as unknown[]).length])),
    },
  };
}

/** v0 snapshots lacked meta and goals; keep old files importable. */
function migrateSnapshot(data: Record<string, unknown>): AppSnapshot {
  const at = now();
  const base = data as unknown as AppSnapshot;
  if (!base.meta) base.meta = { lastBackupAt: '', createdAt: at };
  if (!base.goals) base.goals = [];
  if (!base.drafts) base.drafts = [];
  if (!base.activity) base.activity = [];
  base.schemaVersion = SCHEMA_VERSION;
  if (!base.profile) base.profile = createDefaultProfile(at);
  if (!base.settings) base.settings = createDefaultSettings(at);
  return base;
}

export function migrateBackup(backup: BackupFile): BackupFile {
  const version = backup.metadata.schemaVersion;
  if (version > SCHEMA_VERSION) throw new Error('إصدار النسخة الاحتياطية أحدث من التطبيق.');
  return { ...backup, metadata: { ...backup.metadata, schemaVersion: SCHEMA_VERSION }, data: migrateSnapshot(backup.data as unknown as Record<string, unknown>) };
}

export function createBackup(
  snapshot: AppSnapshot,
  platform: 'web' | 'desktop',
  at = now(),
): BackupFile {
  const counts = Object.fromEntries(ENTITY_COLLECTIONS.map((key) => [key, (snapshot[key] as unknown[]).length]));
  return {
    format: 'WIRD_BACKUP',
    metadata: {
      app: 'Wird',
      schemaVersion: SCHEMA_VERSION,
      exportedAt: at,
      platform,
      appVersion: APP_VERSION,
      quranEditionId: snapshot.settings?.quranEditionId ?? 'uthmani-madinah',
      counts,
    },
    data: snapshot,
  };
}

export function serializeBackup(backup: BackupFile): string {
  return JSON.stringify(backup, null, 2);
}

/** Full restore: caller must ask for confirmation before using this. */
export function restoreBackup(backup: BackupFile): AppSnapshot {
  const migrated = migrateBackup(backup);
  const validation = validateBackup(migrated);
  if (!validation.ok) throw new Error(validation.errorsAr.join('، '));
  return migrated.data;
}

export interface MergeResult {
  snapshot: AppSnapshot;
  added: number;
  updated: number;
  unchanged: number;
}

/** Merge by stable id; newer updatedAt wins. Never drops local-only records. */
export function mergeBackup(current: AppSnapshot, backup: BackupFile): MergeResult {
  const incoming = restoreBackup(backup);
  let added = 0;
  let updated = 0;
  let unchanged = 0;
  const result: AppSnapshot = { ...current };

  for (const key of ENTITY_COLLECTIONS) {
    const local = current[key] as BaseRecord[];
    const remote = incoming[key] as BaseRecord[];
    const byId = new Map(local.map((r) => [r.id, r]));
    const merged: BaseRecord[] = [...local];
    for (const record of remote) {
      const existing = byId.get(record.id);
      if (!existing) {
        merged.push(record);
        byId.set(record.id, record);
        added += 1;
      } else if (record.updatedAt > existing.updatedAt) {
        const index = merged.findIndex((r) => r.id === record.id);
        merged[index] = record;
        byId.set(record.id, record);
        updated += 1;
      } else {
        unchanged += 1;
      }
    }
    (result as unknown as Record<string, unknown>)[key] = merged;
  }

  if (incoming.profile && (!current.profile || incoming.profile.updatedAt > current.profile.updatedAt)) {
    result.profile = incoming.profile;
  }
  if (incoming.settings && (!current.settings || incoming.settings.updatedAt > current.settings.updatedAt)) {
    result.settings = incoming.settings;
  }
  result.meta = { ...current.meta, ...incoming.meta };
  return { snapshot: result, added, updated, unchanged };
}

export function backupFilename(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `Wird_Backup_${y}-${m}-${d}.json`;
}

/** Reference-integrity check after restore/merge/edit operations. */
export function checkIntegrity(snapshot: AppSnapshot): string[] {
  const errorsAr: string[] = [];
  const sessionIds = new Set(snapshot.sessions.map((s) => s.id));
  for (const portion of snapshot.portions) {
    if (!sessionIds.has(portion.sessionId)) errorsAr.push(`جزء ${portion.id} يشير إلى جلسة غير موجودة.`);
  }
  for (const schedule of snapshot.schedules) {
    if (schedule.sourcePortionId && !snapshot.portions.some((p) => p.id === schedule.sourcePortionId)) {
      errorsAr.push(`خطة ${schedule.id} تشير إلى جزء غير موجود.`);
    }
    for (const id of schedule.revisionRecordIds) {
      if (!snapshot.revisions.some((r) => r.id === id)) errorsAr.push(`سجل مراجعة مفقود داخل خطة ${schedule.id}.`);
    }
  }
  return errorsAr;
}
