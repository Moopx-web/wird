/** Stable identifiers are generated with crypto.randomUUID (or a fallback). */
export type ID = string;
/** Calendar dates are always stored as local ISO dates: YYYY-MM-DD. */
export type ISODate = string;
/** UTC instant, ISO-8601. */
export type ISODateTime = string;

export interface BaseRecord {
  id: ID;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export type AttendanceStatus =
  | 'present'
  | 'excused_absence'
  | 'unexcused_absence'
  | 'present_with_excuse';

export type MemorizationType = 'new' | 'revision';
export type PortionKind = 'full_page' | 'partial';
export type Priority = 'low' | 'medium' | 'high';
export type ScheduleStatus = 'pending' | 'done' | 'snoozed';

export interface StudentProfile extends BaseRecord {
  nameAr: string;
  centerNameAr: string;
  notesAr: string;
}

export interface AttendanceScoringRules {
  /** Points awarded for each status; normalized score is capped to 0..100. */
  statusPoints: Record<AttendanceStatus, number>;
  /** When true, excused absences are removed from the denominator. */
  excludeExcusedFromDenominator: boolean;
  /** When true, holidays and non-working days are removed from the denominator. */
  useWorkingDaysOnly: boolean;
}

export interface PerformanceSettings {
  memorizationWeight: number;
  revisionWeight: number;
  attendanceWeight: number;
  /** Minimum acceptable achievement percentage for a session (0..100). */
  achievementTarget: number;
  /** Minimum acceptable curriculum progress percentage (0..100). */
  curriculumTarget: number;
  /** Minimum acceptable attendance percentage (0..100). */
  attendanceTarget: number;
  scoring: AttendanceScoringRules;
}

export interface WorkingDaySchedule {
  /** 0 = Sunday ... 6 = Saturday. */
  workingDays: number[];
  /** YYYY-MM-DD dates treated as holidays. */
  holidays: ISODate[];
  /** Excused absence requires a note. */
  requireNoteForExcuse: boolean;
  /** Points for present-with-excuse are configurable through scoring.statusPoints. */
  presentWithExcuseNeedsProof: boolean;
}

export interface InterfaceSettings {
  theme: 'dark' | 'dim' | 'high-contrast';
  fontSize: 'small' | 'medium' | 'large';
  language: 'ar';
  showDashboardShortcuts: boolean;
  showRecentActivity: boolean;
  calendarWeekStartsOn: 'sat' | 'sun';
  compactTables: boolean;
}

export interface AppSettings extends BaseRecord {
  defaultTarget: number;
  defaultMemorizationType: MemorizationType;
  startingPosition: { surahId: number; ayah: number };
  quranEditionId: string;
  performance: PerformanceSettings;
  schedule: WorkingDaySchedule;
  interface: InterfaceSettings;
  remindersEnabled: boolean;
}

export interface AttendanceRecord extends BaseRecord {
  date: ISODate;
  status: AttendanceStatus;
  noteAr: string;
}

export interface SessionNotes {
  recitationQuality: '' | 'excellent' | 'good' | 'acceptable' | 'needs_work';
  recitationErrorsAr: string;
  teacherNotesAr: string;
  reviewPointsAr: string;
}

export interface MemorizationSession extends BaseRecord {
  date: ISODate;
  type: MemorizationType;
  expectedTarget: number;
  /** True when the user overrode the global default for this session. */
  customTarget: boolean;
  notes: SessionNotes;
}

export interface MemorizationPortion extends BaseRecord {
  sessionId: ID;
  date: ISODate;
  kind: PortionKind;
  surahId: number;
  startAyah: number;
  endAyah: number;
  /** Only set for full_page portions. */
  pageNumber: number | null;
  /** Edition used to resolve the page/ayah map at recording time. */
  editionId: string;
  /** Cached value for display; statistics always recompute from ayah ranges. */
  amountPages: number;
}

export interface RevisionRecord extends BaseRecord {
  date: ISODate;
  type: 'new' | 'revision';
  surahId: number;
  startAyah: number;
  endAyah: number;
  amountPages: number;
  editionId: string;
  scheduleId: ID | null;
  quality: '' | 'excellent' | 'good' | 'acceptable' | 'needs_work';
  notesAr: string;
}

export interface RevisionSchedule extends BaseRecord {
  sourcePortionId: ID | null;
  surahId: number;
  startAyah: number;
  endAyah: number;
  nextRevisionDate: ISODate;
  priority: Priority;
  status: ScheduleStatus;
  notesAr: string;
  revisionRecordIds: ID[];
}

export type GoalType =
  | 'weekly_memorization'
  | 'monthly_memorization'
  | 'weekly_revision'
  | 'weekly_attendance';

export interface Goal extends BaseRecord {
  type: GoalType;
  target: number;
  active: boolean;
}

export type ReminderType = 'memorization' | 'revision' | 'attendance';

export interface Reminder extends BaseRecord {
  type: ReminderType;
  enabled: boolean;
  time: string;
  weekdays: number[];
  noteAr: string;
}

export interface ActivityLog extends BaseRecord {
  at: ISODateTime;
  actionAr: string;
  entity: string;
  entityId: ID | null;
  detailsAr: string;
}

/** Unsaved work is persisted so an unexpected closure never loses a session. */
export interface Draft extends BaseRecord {
  kind: 'daily-session';
  payload: unknown;
}

export interface AppSnapshot {
  schemaVersion: number;
  profile: StudentProfile | null;
  settings: AppSettings | null;
  attendance: AttendanceRecord[];
  sessions: MemorizationSession[];
  portions: MemorizationPortion[];
  revisions: RevisionRecord[];
  schedules: RevisionSchedule[];
  goals: Goal[];
  reminders: Reminder[];
  activity: ActivityLog[];
  drafts: Draft[];
  meta: Record<string, string>;
}

export type CollectionName = Exclude<keyof AppSnapshot, 'schemaVersion' | 'meta'>;

export const ENTITY_COLLECTIONS: CollectionName[] = [
  'attendance',
  'sessions',
  'portions',
  'revisions',
  'schedules',
  'goals',
  'reminders',
  'activity',
  'drafts',
];

export type BackupFormat = 'WIRD_BACKUP' | 'MOOPX_QURAN_BACKUP';
export type BackupAppName = 'Wird' | 'MOOPX Quran Tracker';

export interface BackupMetadata {
  app: BackupAppName;
  schemaVersion: number;
  exportedAt: ISODateTime;
  platform: 'web' | 'desktop';
  appVersion: string;
  quranEditionId: string;
  counts: Record<string, number>;
}

export interface BackupFile {
  format: BackupFormat;
  metadata: BackupMetadata;
  data: AppSnapshot;
}
