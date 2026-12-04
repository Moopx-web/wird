import type { AppSettings, StudentProfile } from '../types';
import { APP_VERSION, PROJECT_CREATION_DATE, PROJECT_CREATION_DATE_CONFIRMED } from '../appInfo';
import { now } from '../utils';

export const SCHEMA_VERSION = 1;
export { APP_VERSION };

export function createDefaultSettings(at = now()): AppSettings {
  return {
    id: 'settings-primary',
    createdAt: at,
    updatedAt: at,
    defaultTarget: 1,
    defaultMemorizationType: 'new',
    startingPosition: { surahId: 114, ayah: 1 },
    quranEditionId: 'uthmani-madinah',
    performance: {
      memorizationWeight: 30,
      revisionWeight: 20,
      attendanceWeight: 50,
      achievementTarget: 80,
      curriculumTarget: 70,
      attendanceTarget: 85,
      scoring: {
        statusPoints: {
          present: 100,
          excused_absence: 0,
          unexcused_absence: 0,
          present_with_excuse: 80,
        },
        excludeExcusedFromDenominator: false,
        useWorkingDaysOnly: false,
      },
    },
    schedule: {
      workingDays: [0, 1, 2, 3, 4, 5, 6],
      holidays: [],
      requireNoteForExcuse: false,
      presentWithExcuseNeedsProof: false,
    },
    interface: {
      theme: 'dark',
      fontSize: 'medium',
      language: 'ar',
      showDashboardShortcuts: true,
      showRecentActivity: true,
      calendarWeekStartsOn: 'sat',
      compactTables: false,
    },
    remindersEnabled: false,
  };
}

export function createDefaultProfile(at = now()): StudentProfile {
  return {
    id: 'profile-primary',
    createdAt: at,
    updatedAt: at,
    nameAr: 'اسم الطالب',
    centerNameAr: 'اسم مركز التحفيظ',
    notesAr: '',
  };
}

export function createEmptySnapshot(at = now()) {
  return {
    schemaVersion: SCHEMA_VERSION,
    profile: createDefaultProfile(at),
    settings: createDefaultSettings(at),
    attendance: [],
    sessions: [],
    portions: [],
    revisions: [],
    schedules: [],
    goals: [
      { id: 'goal-weekly-memorization', type: 'weekly_memorization' as const, target: 5, active: true, createdAt: at, updatedAt: at },
      { id: 'goal-monthly-memorization', type: 'monthly_memorization' as const, target: 20, active: true, createdAt: at, updatedAt: at },
      { id: 'goal-weekly-revision', type: 'weekly_revision' as const, target: 10, active: true, createdAt: at, updatedAt: at },
      { id: 'goal-weekly-attendance', type: 'weekly_attendance' as const, target: 6, active: true, createdAt: at, updatedAt: at },
    ],
    reminders: [],
    activity: [],
    drafts: [],
    meta: {
      lastBackupAt: '',
      createdAt: at,
      projectCreationDate: PROJECT_CREATION_DATE,
      projectCreationDateConfirmed: PROJECT_CREATION_DATE_CONFIRMED ? 'true' : 'false',
    },
  };
}
