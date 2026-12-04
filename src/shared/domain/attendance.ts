import type { AppSettings, AttendanceRecord, AttendanceStatus, ISODate } from '../types';
import { clamp, diffDays, isWithin, parseDate, round, toISODate } from '../utils';

export const ATTENDANCE_STATUSES: readonly AttendanceStatus[] = [
  'present',
  'excused_absence',
  'unexcused_absence',
  'present_with_excuse',
];

export const ATTENDANCE_LABELS_AR: Record<AttendanceStatus, string> = {
  present: 'حاضر',
  excused_absence: 'غائب بعذر',
  unexcused_absence: 'غائب بدون عذر',
  present_with_excuse: 'حاضر بعذر',
};

export interface AttendanceCounts {
  total: number;
  present: number;
  excusedAbsence: number;
  unexcusedAbsence: number;
  presentWithExcuse: number;
  attended: number;
  percentage: number;
}

export function isAttended(status: AttendanceStatus): boolean {
  return status === 'present' || status === 'present_with_excuse';
}

function eligibleDates(from: ISODate, to: ISODate, settings: AppSettings): ISODate[] {
  const dates: ISODate[] = [];
  const cursor = parseDate(from);
  const end = parseDate(to).getTime();
  const { useWorkingDaysOnly } = settings.performance.scoring;
  const workingDays = settings.schedule.workingDays;
  const holidays = new Set(settings.schedule.holidays);
  while (cursor.getTime() <= end) {
    const iso = toISODate(cursor);
    const allowed = !useWorkingDaysOnly || (workingDays.includes(cursor.getDay()) && !holidays.has(iso));
    if (allowed) dates.push(iso);
    cursor.setDate(cursor.getDate() + 1);
  }
  return dates;
}

/**
 * Attendance counts for a period. Unrecorded working days count as absent when
 * "working days only" scoring is enabled. Excused absences are removed from the
 * denominator only when explicitly configured.
 */
export function attendanceCounts(
  records: readonly AttendanceRecord[],
  settings: AppSettings,
  from: ISODate,
  to: ISODate,
): AttendanceCounts {
  const byDate = new Map(records.filter((r) => isWithin(r.date, from, to)).map((r) => [r.date, r]));
  const dates = eligibleDates(from, to, settings);
  const counts: AttendanceCounts = {
    total: 0,
    present: 0,
    excusedAbsence: 0,
    unexcusedAbsence: 0,
    presentWithExcuse: 0,
    attended: 0,
    percentage: 0,
  };
  for (const date of dates) {
    const status = byDate.get(date)?.status ?? (settings.performance.scoring.useWorkingDaysOnly ? 'unexcused_absence' : undefined);
    if (!status) continue;
    if (status === 'excused_absence' && settings.performance.scoring.excludeExcusedFromDenominator) continue;
    counts.total += 1;
    if (status === 'present') counts.present += 1;
    if (status === 'excused_absence') counts.excusedAbsence += 1;
    if (status === 'unexcused_absence') counts.unexcusedAbsence += 1;
    if (status === 'present_with_excuse') counts.presentWithExcuse += 1;
    if (isAttended(status)) counts.attended += 1;
  }
  counts.percentage = counts.total === 0 ? 0 : round((counts.attended / counts.total) * 100);
  return counts;
}

/** Normalized attendance score in 0..100 using configurable per-status points. */
export function attendanceScore(
  records: readonly AttendanceRecord[],
  settings: AppSettings,
  from: ISODate,
  to: ISODate,
): number {
  const byDate = new Map(records.filter((r) => isWithin(r.date, from, to)).map((r) => [r.date, r]));
  const dates = eligibleDates(from, to, settings);
  let sum = 0;
  let counted = 0;
  for (const date of dates) {
    const status = byDate.get(date)?.status ?? (settings.performance.scoring.useWorkingDaysOnly ? 'unexcused_absence' : undefined);
    if (!status) continue;
    if (status === 'excused_absence' && settings.performance.scoring.excludeExcusedFromDenominator) continue;
    sum += clamp(settings.performance.scoring.statusPoints[status], 0, 100);
    counted += 1;
  }
  return counted === 0 ? 0 : round((sum / counted), 1);
}

export interface StreakResult {
  current: number;
  longest: number;
  lastActivity: ISODate | null;
}

/** Consecutive-day streak. A gap of one day is tolerated only if today has no activity. */
export function computeStreak(dates: readonly ISODate[], reference: ISODate): StreakResult {
  const unique = [...new Set(dates)].sort();
  if (!unique.length) return { current: 0, longest: 0, lastActivity: null };
  let longest = 1;
  let run = 1;
  for (let i = 1; i < unique.length; i += 1) {
    run = diffDays(unique[i - 1], unique[i]) === 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
  }
  const last = unique[unique.length - 1];
  const gap = diffDays(last, reference);
  const current = gap === 0 || gap === 1 ? runFromEnd(unique) : 0;
  return { current, longest, lastActivity: last };
}

function runFromEnd(sorted: readonly ISODate[]): number {
  let run = 1;
  for (let i = sorted.length - 1; i > 0; i -= 1) {
    if (diffDays(sorted[i - 1], sorted[i]) !== 1) break;
    run += 1;
  }
  return run;
}

export function attendedDates(records: readonly AttendanceRecord[]): ISODate[] {
  return records.filter((r) => isAttended(r.status)).map((r) => r.date);
}
