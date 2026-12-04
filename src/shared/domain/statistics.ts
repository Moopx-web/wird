import type { AppSnapshot, ISODate, MemorizationSession, MemorizationPortion, RevisionRecord } from '../types';
import { attendanceCounts, attendanceScore, attendedDates, computeStreak } from './attendance';
import { curriculumProgress } from './curriculum';
import { computeAmount, sumPortions } from './portions';
import { addDays, clamp, endOfMonth, round, startOfMonth, today } from '../utils';

export type TimeFilter = '7d' | '30d' | '90d' | 'year' | 'all' | 'custom';

export interface DateRange {
  from: ISODate;
  to: ISODate;
}

export function resolveRange(
  filter: TimeFilter,
  reference: ISODate = today(),
  custom: DateRange = { from: reference, to: reference },
  earliest: ISODate = reference,
): DateRange {
  switch (filter) {
    case '7d': return { from: addDays(reference, -6), to: reference };
    case '30d': return { from: addDays(reference, -29), to: reference };
    case '90d': return { from: addDays(reference, -89), to: reference };
    case 'year': return { from: `${reference.slice(0, 4)}-01-01`, to: reference };
    case 'custom': return custom;
    case 'all': return { from: earliest, to: reference };
  }
}

function inRange(date: ISODate, range: DateRange): boolean {
  return date >= range.from && date <= range.to;
}

export interface StatisticsResult {
  range: DateRange;
  memorization: {
    pages: number;
    fullPages: number;
    partialPagesEquivalent: number;
    portions: number;
    sessions: number;
    targetMetSessions: number;
    achievementRate: number;
    curriculumPercentage: number;
    score: number;
  };
  revision: {
    pages: number;
    records: number;
    days: number;
    consistency: number;
    score: number;
  };
  attendance: ReturnType<typeof attendanceCounts> & { score: number };
  scores: { memorization: number; revision: number; attendance: number; overall: number };
  streaks: {
    memorization: ReturnType<typeof computeStreak>;
    attendance: ReturnType<typeof computeStreak>;
  };
  trend: Array<{ date: ISODate; memorization: number; revision: number; attendance: number }>;
}

export function portionsBySession(portions: readonly MemorizationPortion[], sessionId: string) {
  return portions.filter((p) => p.sessionId === sessionId);
}

/**
 * Weighted score with weights stored as percentages:
 * overall = memScore*memWeight/100 + revScore*revWeight/100 + attScore*attWeight/100.
 * Mem score = 50% target achievement + 50% curriculum progress.
 * Revision score = 60% consistency + 40% weekly revision goal attainment.
 */
export function computeStatistics(
  snapshot: Pick<AppSnapshot, 'settings' | 'attendance' | 'sessions' | 'portions' | 'revisions' | 'goals'>,
  filter: TimeFilter,
  reference: ISODate = today(),
  custom: DateRange = { from: reference, to: reference },
): StatisticsResult {
  const settings = snapshot.settings!;
  const allDates = [
    ...snapshot.sessions.map((s) => s.date),
    ...snapshot.attendance.map((a) => a.date),
    ...snapshot.revisions.map((r) => r.date),
  ].sort();
  const range = resolveRange(filter, reference, custom, allDates[0] ?? reference);

  const sessions = snapshot.sessions.filter((s) => inRange(s.date, range));
  const sessionById = new Map(sessions.map((s) => [s.id, s]));
  // Memorization statistics count new memorization only. Revision sessions are
  // represented by RevisionRecord so their pages are never counted twice.
  const portions = snapshot.portions.filter(
    (p) => inRange(p.date, range) && sessionById.get(p.sessionId)?.type === 'new',
  );
  const revisions = snapshot.revisions.filter((r) => inRange(r.date, range));
  const attendanceRecords = snapshot.attendance.filter((a) => inRange(a.date, range));
  const newSessions = sessions.filter((s) => s.type === 'new');

  const amountsBySession = new Map<string, number>();
  for (const s of newSessions) amountsBySession.set(s.id, sumPortions(portionsBySession(portions, s.id)));
  const completed = newSessions.filter((s) => (amountsBySession.get(s.id) ?? 0) > 0);
  const targetMet = completed.filter((s) => (amountsBySession.get(s.id) ?? 0) + 1e-9 >= s.expectedTarget).length;
  const achievementRate = completed.length === 0 ? 0 : round((targetMet / completed.length) * 100, 1);

  const progress = curriculumProgress(snapshot.portions, snapshot.sessions);
  const revisionGoal = snapshot.goals.find((g) => g.type === 'weekly_revision' && g.active)?.target ?? 10;
  const revisionPages = round(revisions.reduce((sum, r) => sum + r.amountPages, 0), 2);
  const revisionDays = new Set(revisions.map((r) => r.date)).size;
  const eligibleDays = Math.max(1, Math.round((Date.parse(range.to) - Date.parse(range.from)) / 86_400_000) + 1);
  const consistency = clamp(round((revisionDays / Math.min(eligibleDays, 7)) * 100, 1), 0, 100);
  const goalAttainment = clamp(round((revisionPages / Math.max(1, revisionGoal)) * 100, 1), 0, 100);

  const memScore = clamp(round(achievementRate * 0.5 + progress.percentage * 0.5, 1), 0, 100);
  const revScore = clamp(round(consistency * 0.6 + goalAttainment * 0.4, 1), 0, 100);
  const attScore = attendanceScore(attendanceRecords, settings, range.from, range.to);
  const w = settings.performance;
  const overall = round(
    (memScore * w.memorizationWeight / 100) +
    (revScore * w.revisionWeight / 100) +
    (attScore * w.attendanceWeight / 100),
    1,
  );

  const memorizationDates = newSessions
    .filter((s) => (amountsBySession.get(s.id) ?? 0) > 0)
    .map((s) => s.date);
  const attendanceDates = attendedDates(attendanceRecords);

  const trendMap = new Map<ISODate, { date: ISODate; memorization: number; revision: number; attendance: number }>();
  for (let i = 0; i < eligibleDays && i <= 120; i += 1) {
    const date = addDays(range.from, i);
    trendMap.set(date, { date, memorization: 0, revision: 0, attendance: 0 });
  }
  for (const p of portions) {
    const entry = trendMap.get(p.date);
    if (entry) {
      const amount = computeAmount(p.kind, p.surahId, p.startAyah, p.endAyah);
      entry.memorization = round(entry.memorization + amount, 2);
    }
  }
  for (const r of revisions) {
    const entry = trendMap.get(r.date);
    if (entry) entry.revision = round(entry.revision + r.amountPages, 2);
  }
  for (const a of attendanceRecords) {
    const entry = trendMap.get(a.date);
    if (entry) entry.attendance = clamp(settings.performance.scoring.statusPoints[a.status] ?? 0, 0, 100);
  }

  return {
    range,
    memorization: {
      pages: sumPortions(portions),
      fullPages: portions.filter((p) => p.kind === 'full_page').length,
      partialPagesEquivalent: round(portions.filter((p) => p.kind === 'partial')
        .reduce((s, p) => s + computeAmount(p.kind, p.surahId, p.startAyah, p.endAyah), 0), 2),
      portions: portions.length,
      sessions: completed.length,
      targetMetSessions: targetMet,
      achievementRate,
      curriculumPercentage: progress.percentage,
      score: memScore,
    },
    revision: { pages: revisionPages, records: revisions.length, days: revisionDays, consistency, score: revScore },
    attendance: { ...attendanceCounts(attendanceRecords, settings, range.from, range.to), score: attScore },
    scores: { memorization: memScore, revision: revScore, attendance: attScore, overall },
    streaks: {
      memorization: computeStreak(memorizationDates, reference),
      attendance: computeStreak(attendanceDates, reference),
    },
    trend: [...trendMap.values()],
  };
}

export function weekRange(reference: ISODate = today(), weekStartsOn: 0 | 6 = 6): DateRange {
  const d = new Date(reference);
  const day = d.getDay();
  const delta = (day - weekStartsOn + 7) % 7;
  const from = addDays(reference, -delta);
  return { from, to: addDays(from, 6) };
}

export function monthRange(reference: ISODate = today()): DateRange {
  return { from: startOfMonth(reference), to: endOfMonth(reference) };
}

export function goalProgress(
  snapshot: Pick<AppSnapshot, 'sessions' | 'portions' | 'revisions' | 'attendance' | 'goals' | 'settings'>,
  reference: ISODate = today(),
) {
  const week = weekRange(reference, snapshot.settings?.interface.calendarWeekStartsOn === 'sun' ? 0 : 6);
  const month = monthRange(reference);
  const statsWeek = computeStatistics(snapshot as AppSnapshot, 'custom', reference, week);
  const statsMonth = computeStatistics(snapshot as AppSnapshot, 'custom', reference, month);
  return snapshot.goals.filter((g) => g.active).map((g) => {
    let current = 0;
    if (g.type === 'weekly_memorization') current = statsWeek.memorization.pages;
    if (g.type === 'monthly_memorization') current = statsMonth.memorization.pages;
    if (g.type === 'weekly_revision') current = statsWeek.revision.pages;
    if (g.type === 'weekly_attendance') current = statsWeek.attendance.attended;
    return {
      goal: g,
      current: round(current, 2),
      percentage: clamp(round((current / Math.max(1, g.target)) * 100), 0, 100),
    };
  });
}

export function recentActivity(snapshot: Pick<AppSnapshot, 'activity'>, limit = 8) {
  return [...snapshot.activity].sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
}

export function sessionTypeLabel(type: MemorizationSession['type']): string {
  return type === 'new' ? 'حفظ جديد' : 'مراجعة';
}

export function revisionLabel(_record: RevisionRecord): string {
  return 'مراجعة';
}
