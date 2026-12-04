import { describe, expect, it } from 'vitest';
import {
  CURRICULUM_END_SURAH, JUZ_AMMA_START_SURAH, TOTAL_PAGES, ayahKeysInRange,
  editionByIdOrThrow, editions, getAyah, getSurah, getSurahOrThrow,
  isValidAyahRange, juzBounds, pageEquivalentAmount, pageRanges, referenceLabel,
  resolvePageReference, roundAmount, surahs, surahsOnPage, totalAyahsInSurahRange,
} from '../quran/quran';
import {
  ValidationError, computeAmount, createPortion, fullPageCount, partialPageCount,
  sumPortions, validatePortionInput, type PortionInput,
} from './portions';
import {
  ATTENDANCE_LABELS_AR, ATTENDANCE_STATUSES, attendedDates, attendanceCounts,
  attendanceScore, computeStreak, isAttended,
} from './attendance';
import {
  CURRICULUM_START_SURAH, curriculumAyahKeys, curriculumJourneyLabel,
  curriculumProgress, currentPosition, pageOfPosition, referenceIsInCurriculum,
  type CurriculumProgress,
} from './curriculum';
import {
  computeStatistics, goalProgress, recentActivity, resolveRange, weekRange,
  monthRange, type TimeFilter,
} from './statistics';
import { addDays } from '../utils';
import { validateWeights } from '../../state/store';
import {
  backupFilename, checkIntegrity, createBackup, mergeBackup, migrateBackup,
  restoreBackup, serializeBackup, validateBackup,
} from './backup';
import { APP_VERSION, SCHEMA_VERSION, createDefaultSettings, createEmptySnapshot } from './defaults';
import {
  ENTITY_COLLECTIONS, type AppSnapshot, type AppSettings, type AttendanceRecord,
  type AttendanceStatus, type BackupFile, type MemorizationPortion,
  type MemorizationSession, type RevisionRecord,
} from '../types';

const AT = '2026-01-01T00:00:00.000Z';
const LATER = '2026-01-02T00:00:00.000Z';
const DATE = '2026-01-06';

describe('Quran reference validation', () => {
  it('accepts in-bounds ayah ranges and rejects invalid ones', () => {
    expect(isValidAyahRange(1, 1, 7)).toBe(true);
    expect(isValidAyahRange(1, 7, 7)).toBe(true);
    expect(isValidAyahRange(114, 1, 6)).toBe(true);
    expect(isValidAyahRange(1, 0, 7)).toBe(false);
    expect(isValidAyahRange(1, 8, 8)).toBe(false);
    expect(isValidAyahRange(1, 6, 5)).toBe(false);
    expect(isValidAyahRange(0, 1, 1)).toBe(false);
    expect(isValidAyahRange(115, 1, 1)).toBe(false);
    expect(isValidAyahRange(1, 1.5, 2)).toBe(false);
    expect(isValidAyahRange(1, 2, 2.5)).toBe(false);
  });

  it('resolves page references to the ayah range of one surah on that page', () => {
    expect(resolvePageReference(582, 78)).toEqual({ surahId: 78, startAyah: 1, endAyah: 30 });
    expect(resolvePageReference(1, 1)).toEqual({ surahId: 1, startAyah: 1, endAyah: 7 });
    expect(resolvePageReference(604, 114)).toEqual({ surahId: 114, startAyah: 1, endAyah: 6 });
    expect(resolvePageReference(1, 2)).toBeNull();
    expect(resolvePageReference(2, 1)).toBeNull();
    expect(resolvePageReference(999, 1)).toBeNull();
  });

  it('lists surahs and their ranges on mixed-surah pages', () => {
    expect(pageRanges(583)).toEqual([
      { surahId: 78, startAyah: 31, endAyah: 40 },
      { surahId: 79, startAyah: 1, endAyah: 15 },
    ]);
    expect(surahsOnPage(583).map((s) => s.id)).toEqual([78, 79]);
    expect(surahsOnPage(604).map((s) => s.id)).toEqual([112, 113, 114]);
    expect(surahsOnPage(1).map((s) => s.id)).toEqual([1]);
    expect(surahsOnPage(999)).toEqual([]);
  });

  it('exposes ayah metadata, editions and labels', () => {
    expect(getAyah(78, 1)).toEqual({ surahId: 78, ayah: 1, page: 582, juz: 30 });
    expect(getAyah(1, 8)).toBeUndefined();
    expect(getSurah(0)).toBeUndefined();
    expect(() => getSurahOrThrow(0)).toThrow('Unknown surah: 0');
    expect(() => editionByIdOrThrow('missing')).toThrow('Unknown Quran edition: missing');
    expect(editions().map((e) => e.id)).toContain('uthmani-madinah');
    expect(surahs()).toHaveLength(114);
    expect(TOTAL_PAGES).toBe(604);
    expect(referenceLabel({ surahId: 114, startAyah: 1, endAyah: 1 }, 'ar'))
      .toBe(`${getSurahOrThrow(114).nameAr} (1)`);
    expect(referenceLabel({ surahId: 114, startAyah: 1, endAyah: 3 }))
      .toBe(`${getSurahOrThrow(114).nameAr} (1–3)`);
  });

  it('enumerates only existing ayahs in a range', () => {
    expect(ayahKeysInRange(114, 1, 6)).toEqual([
      '114:1', '114:2', '114:3', '114:4', '114:5', '114:6',
    ]);
    expect(ayahKeysInRange(114, 5, 20)).toEqual(['114:5', '114:6']);
  });
});

describe('Page-equivalent amounts', () => {
  it('counts a range covering every ayah of an exclusively single-surah page as exactly 1', () => {
    expect(pageEquivalentAmount(1, 1, 7)).toBe(1);
    expect(pageEquivalentAmount(78, 1, 30)).toBe(1);
  });

  it('counts a smaller range as strictly less than 1', () => {
    expect(pageEquivalentAmount(1, 1, 6)).toBeCloseTo(6 / 7, 3);
    expect(pageEquivalentAmount(1, 1, 6)).toBeLessThan(1);
    expect(pageEquivalentAmount(78, 2, 30)).toBeCloseTo(29 / 30, 3);
    expect(pageEquivalentAmount(78, 2, 30)).toBeLessThan(1);
  });

  it('sums fractions across pages and across surahs sharing a page', () => {
    // 30 ayahs on page 582 (all of them) + 1 of the 25 ayahs on page 583.
    expect(pageEquivalentAmount(78, 1, 31)).toBeCloseTo(1 + 1 / 25, 3);
    expect(pageEquivalentAmount(78, 1, 31)).toBeGreaterThan(1);
    // Page 604 has 15 ayahs from three surahs; An-Naas contributes 6 of them.
    expect(pageEquivalentAmount(114, 1, 6)).toBeCloseTo(6 / 15, 3);
    expect(pageEquivalentAmount(114, 1, 3)).toBeCloseTo(3 / 15, 3);
    expect(pageEquivalentAmount(114, 1, 6)).toBeLessThan(1);
  });

  it('returns zero for invalid ranges and rounds to three decimals', () => {
    expect(pageEquivalentAmount(1, 0, 7)).toBe(0);
    expect(pageEquivalentAmount(1, 8, 9)).toBe(0);
    expect(pageEquivalentAmount(999, 1, 1)).toBe(0);
    expect(roundAmount(1 / 3)).toBe(0.333);
  });
});

describe('Curriculum reference constants', () => {
  it('starts Juz Amma at 78:1 on page 582 and includes every surah down to 1', () => {
    expect(JUZ_AMMA_START_SURAH).toBe(78);
    expect(CURRICULUM_END_SURAH).toBe(1);
    expect(juzBounds(30)?.start).toEqual([78, 1, 582, 30]);
    expect(juzBounds(30)?.firstPage).toBe(582);
    expect(juzBounds(30)?.end).toEqual([114, 6, 604, 30]);
    expect(getAyah(JUZ_AMMA_START_SURAH, 1)?.page).toBe(582);
    expect(getSurahOrThrow(48).nameAr).toBeTruthy();
    expect(totalAyahsInSurahRange(CURRICULUM_END_SURAH, 114)).toBe(6236);
  });
});

function portionInput(overrides: Partial<PortionInput> = {}): PortionInput {
  return {
    sessionId: 'session-1',
    date: DATE,
    kind: 'partial',
    surahId: 114,
    startAyah: 1,
    endAyah: 3,
    pageNumber: null,
    editionId: 'uthmani-madinah',
    ...overrides,
  };
}

describe('computeAmount', () => {
  it('worths exactly one page for every full_page portion', () => {
    expect(computeAmount('full_page', 114, 1, 6)).toBe(1);
    expect(computeAmount('full_page', 78, 1, 30)).toBe(1);
    // full pages are explicit and are not recalculated from the ayah range
    expect(computeAmount('full_page', 1, 1, 1)).toBe(1);
  });

  it('worths the sum of per-ayah page fractions for partial portions', () => {
    expect(computeAmount('partial', 1, 1, 7)).toBe(1);
    expect(computeAmount('partial', 1, 1, 6)).toBeCloseTo(6 / 7, 3);
    expect(computeAmount('partial', 78, 1, 31)).toBeCloseTo(1 + 1 / 25, 3);
    expect(computeAmount('partial', 114, 1, 6)).toBeCloseTo(6 / 15, 3);
    expect(computeAmount('partial', 1, 8, 9)).toBe(0);
  });
});

describe('portion validation and creation', () => {
  it('creates valid portions with deterministic ids, timestamps and cached amounts', () => {
    const full = createPortion(portionInput({ kind: 'full_page', surahId: 78, startAyah: 1, endAyah: 30, pageNumber: 582 }), AT);
    const partial = createPortion(portionInput(), AT);

    expect(full).toMatchObject({
      sessionId: 'session-1', date: DATE, kind: 'full_page',
      surahId: 78, startAyah: 1, endAyah: 30, pageNumber: 582,
      editionId: 'uthmani-madinah', amountPages: 1,
      createdAt: AT, updatedAt: AT,
    });
    expect(partial).toMatchObject({ kind: 'partial', amountPages: 0.2, pageNumber: null });
    expect(full.id).toBeTruthy();
    expect(full.id).not.toBe(partial.id);
  });

  it('rejects invalid ayah ranges, surahs, page numbers and full-page mismatches', () => {
    expect(validatePortionInput(portionInput({ surahId: 0 }))).toContain('اختر سورة صحيحة.');
    expect(validatePortionInput(portionInput({ surahId: 115 }))).toContain('اختر سورة صحيحة.');
    expect(validatePortionInput(portionInput({ startAyah: 0, endAyah: 3 })))
      .toContain('نطاق الآيات غير صالح داخل السورة.');
    expect(validatePortionInput(portionInput({ startAyah: 5, endAyah: 4 })))
      .toContain('نطاق الآيات غير صالح داخل السورة.');
    expect(validatePortionInput(portionInput({ surahId: 1, startAyah: 8, endAyah: 9 })))
      .toContain('نطاق الآيات غير صالح داخل السورة.');

    expect(validatePortionInput(portionInput({ kind: 'full_page', pageNumber: 0 }))).toContain('رقم الصفحة غير صالح.');
    expect(validatePortionInput(portionInput({ kind: 'full_page', pageNumber: 605 }))).toContain('رقم الصفحة غير صالح.');
    expect(validatePortionInput(portionInput({ kind: 'full_page', surahId: 1, pageNumber: 1, startAyah: 1, endAyah: 7 }))).toEqual([]);
    expect(validatePortionInput(portionInput({ kind: 'full_page', surahId: 78, pageNumber: 582, startAyah: 1, endAyah: 29 })))
      .toContain('آيات الصفحة لا تطابق النطاق المحدد.');
    expect(validatePortionInput(portionInput({ kind: 'full_page', surahId: 1, pageNumber: 582, startAyah: 1, endAyah: 7 })))
      .toContain('هذه السورة غير موجودة في الصفحة المختارة.');
    expect(validatePortionInput(portionInput({ kind: 'unknown' as 'partial' }))).toContain('نوع الجزء غير معروف.');

    try {
      createPortion(portionInput({ startAyah: 7, endAyah: 6 }), AT);
      throw new Error('expected createPortion to throw');
    } catch (error) {
      expect(error).toBeInstanceOf(ValidationError);
      expect((error as ValidationError).errorsAr).toContain('نطاق الآيات غير صالح داخل السورة.');
    }
  });
});

describe('portion aggregates', () => {
  it('sums cached values through the shared computeAmount logic and counts kinds', () => {
    const portions: MemorizationPortion[] = [
      createPortion(portionInput({ kind: 'full_page', surahId: 114, startAyah: 1, endAyah: 6, pageNumber: 604 }), AT),
      createPortion(portionInput(), AT), // 114:1-3 → 0.2
      createPortion(portionInput({ surahId: 1, startAyah: 1, endAyah: 6 }), AT), // 6/7 → 0.857
    ];

    expect(sumPortions(portions)).toBeCloseTo(1 + 0.2 + 6 / 7, 3);
    expect(fullPageCount(portions)).toBe(1);
    expect(partialPageCount(portions)).toBe(2);
    expect(sumPortions([])).toBe(0);
  });
});

function attendanceSettings(overrides: (s: AppSettings) => void = () => {}): AppSettings {
  const value = structuredClone(createDefaultSettings(AT));
  overrides(value);
  return value;
}

function attendanceRecordHelper(id: string, date: string, status: AttendanceStatus, noteAr = ''): AttendanceRecord {
  return { id, date, status, noteAr, createdAt: AT, updatedAt: AT };
}

const attendanceWeek = { from: '2026-01-05', to: '2026-01-08' } as const;

describe('attendance status helpers', () => {
  it('treats only present variants as attended', () => {
    expect(ATTENDANCE_STATUSES).toEqual([
      'present', 'excused_absence', 'unexcused_absence', 'present_with_excuse',
    ]);
    expect(isAttended('present')).toBe(true);
    expect(isAttended('present_with_excuse')).toBe(true);
    expect(isAttended('excused_absence')).toBe(false);
    expect(isAttended('unexcused_absence')).toBe(false);
    expect(ATTENDANCE_LABELS_AR.present).toBeTruthy();
    expect(attendedDates([
      attendanceRecordHelper('a1', '2026-01-05', 'present'),
      attendanceRecordHelper('a2', '2026-01-06', 'excused_absence'),
      attendanceRecordHelper('a3', '2026-01-07', 'present_with_excuse'),
    ])).toEqual(['2026-01-05', '2026-01-07']);
  });
});

describe('attendanceCounts', () => {
  it('counts each recorded status in range with default rules', () => {
    const records = [
      attendanceRecordHelper('a1', '2026-01-05', 'present'),
      attendanceRecordHelper('a2', '2026-01-06', 'excused_absence'),
      attendanceRecordHelper('a3', '2026-01-07', 'present_with_excuse'),
      attendanceRecordHelper('a4', '2026-01-08', 'unexcused_absence'),
      attendanceRecordHelper('a5', '2026-01-09', 'present'), // outside range
    ];

    expect(attendanceCounts(records, attendanceSettings(), attendanceWeek.from, attendanceWeek.to)).toEqual({
      total: 4, present: 1, excusedAbsence: 1, unexcusedAbsence: 1,
      presentWithExcuse: 1, attended: 2, percentage: 50,
    });
    expect(attendanceCounts([], attendanceSettings(), attendanceWeek.from, attendanceWeek.to).percentage).toBe(0);
  });

  it('removes excused absences from the denominator only when configured', () => {
    const records = [
      attendanceRecordHelper('a1', '2026-01-05', 'present'),
      attendanceRecordHelper('a2', '2026-01-06', 'excused_absence'),
      attendanceRecordHelper('a3', '2026-01-07', 'present_with_excuse'),
    ];
    expect(attendanceCounts(records, attendanceSettings(), attendanceWeek.from, attendanceWeek.to)).toMatchObject({
      total: 3, attended: 2, percentage: 66.7,
    });
    expect(attendanceCounts(records, attendanceSettings((s) => {
      s.performance.scoring.excludeExcusedFromDenominator = true;
    }), attendanceWeek.from, attendanceWeek.to)).toMatchObject({ total: 2, attended: 2, percentage: 100 });
  });

  it('uses only working days and treats unrecorded working days as absent when configured', () => {
    const s = attendanceSettings((value) => {
      value.performance.scoring.useWorkingDaysOnly = true;
      value.schedule.workingDays = [1, 3, 5]; // Mon, Wed, Fri
      value.schedule.holidays = ['2026-01-07']; // Wednesday holiday
    });
    const range = { from: '2026-01-05', to: '2026-01-09' };
    // Eligible dates: Mon 05 and Fri 09. The Wednesday record is on a holiday and is ignored.
    const records = [attendanceRecordHelper('a1', '2026-01-05', 'present'), attendanceRecordHelper('a2', '2026-01-07', 'present')];

    expect(attendanceCounts(records, s, range.from, range.to)).toMatchObject({
      total: 2, present: 1, unexcusedAbsence: 1, attended: 1, percentage: 50,
    });
    expect(attendanceScore(records, s, range.from, range.to)).toBe(50);

    const withFriday = [...records, attendanceRecordHelper('a3', '2026-01-09', 'present_with_excuse')];
    expect(attendanceCounts(withFriday, s, range.from, range.to)).toMatchObject({
      total: 2, attended: 2, percentage: 100, presentWithExcuse: 1,
    });
    expect(attendanceScore(withFriday, s, range.from, range.to)).toBe(90);
  });
});

describe('attendanceScore', () => {
  it('uses configurable status points, clamped to 0..100', () => {
    const records = [
      attendanceRecordHelper('a1', '2026-01-05', 'present'),
      attendanceRecordHelper('a2', '2026-01-06', 'excused_absence'),
      attendanceRecordHelper('a3', '2026-01-07', 'unexcused_absence'),
      attendanceRecordHelper('a4', '2026-01-08', 'present_with_excuse'),
    ];
    const s = attendanceSettings((value) => {
      value.performance.scoring.statusPoints = {
        present: 70, excused_absence: 10, unexcused_absence: 0, present_with_excuse: 50,
      };
    });
    expect(attendanceScore(records, s, attendanceWeek.from, attendanceWeek.to)).toBe(32.5);

    const clamped = attendanceSettings((value) => {
      value.performance.scoring.statusPoints.present = 150;
      value.performance.scoring.statusPoints.unexcused_absence = -20;
    });
    expect(attendanceScore([
      attendanceRecordHelper('a1', '2026-01-05', 'present'),
      attendanceRecordHelper('a2', '2026-01-06', 'unexcused_absence'),
    ], clamped, attendanceWeek.from, attendanceWeek.to)).toBe(50);
    expect(attendanceScore([], attendanceSettings(), attendanceWeek.from, attendanceWeek.to)).toBe(0);
  });
});

describe('computeStreak', () => {
  it('counts consecutive unique days and tolerates a one-day gap', () => {
    const dates = ['2026-01-01', '2026-01-02', '2026-01-02', '2026-01-03', '2026-01-05', '2026-01-06'];
    expect(computeStreak(dates, '2026-01-07')).toEqual({
      current: 2, longest: 3, lastActivity: '2026-01-06',
    });
    expect(computeStreak(dates, '2026-01-08').current).toBe(0);
    expect(computeStreak(dates, '2026-01-06').current).toBe(2);
    expect(computeStreak([], '2026-01-05')).toEqual({ current: 0, longest: 0, lastActivity: null });
  });
});

function curriculumSession(id: string, type: 'new' | 'revision' = 'new'): MemorizationSession {
  return {
    id, createdAt: AT, updatedAt: AT, date: DATE, type,
    expectedTarget: 1, customTarget: false,
    notes: { recitationQuality: '', recitationErrorsAr: '', teacherNotesAr: '', reviewPointsAr: '' },
  };
}

function curriculumPortion(
  id: string,
  surahId: number,
  startAyah: number,
  endAyah: number,
  options: { sessionId?: string; kind?: 'partial' | 'full_page'; pageNumber?: number | null } = {},
): MemorizationPortion {
  const kind = options.kind ?? 'partial';
  return {
    id, createdAt: AT, updatedAt: AT,
    sessionId: options.sessionId ?? 'session-1', date: DATE, kind,
    surahId, startAyah, endAyah,
    pageNumber: options.pageNumber ?? null,
    editionId: 'uthmani-madinah',
    amountPages: computeAmount(kind, surahId, startAyah, endAyah),
  };
}

function progressWithKeys(keys: string[]): CurriculumProgress {
  return { memorizedKeys: new Set(keys) } as CurriculumProgress;
}

describe('reverse curriculum layout', () => {
  it('runs from An-Naas (114) backwards to surah 1 over every surah', () => {
    expect(CURRICULUM_START_SURAH).toBe(114);
    expect(CURRICULUM_END_SURAH).toBe(1);
    expect(getAyah(78, 1)?.page).toBe(582);
    expect(totalAyahsInSurahRange(CURRICULUM_END_SURAH, 114)).toBe(6236);

    const empty = curriculumProgress([]);
    expect(empty.surahs).toHaveLength(114);
    expect(empty.surahs[0].surahId).toBe(114);
    expect(empty.surahs[empty.surahs.length - 1].surahId).toBe(1);
    expect(empty.surahs.map((s) => s.surahId)).toEqual(
      Array.from({ length: 114 }, (_, index) => 114 - index),
    );
    expect(empty.totalAyahs).toBe(6236);
    expect(empty.memorizedAyahs).toBe(0);
    expect(empty.percentage).toBe(0);
    expect(empty.completedSurahs).toBe(0);
    expect(empty.partialSurahs).toBe(0);
    expect(curriculumJourneyLabel()).toBe(
      `من ${getSurahOrThrow(114).nameAr} إلى ${getSurahOrThrow(1).nameAr}`,
    );
    expect(referenceIsInCurriculum(114)).toBe(true);
    expect(referenceIsInCurriculum(48)).toBe(true);
    expect(referenceIsInCurriculum(47)).toBe(true);
    expect(referenceIsInCurriculum(1)).toBe(true);
    expect(referenceIsInCurriculum(115)).toBe(false);
  });
});

describe('curriculum progress', () => {
  it('de-duplicates overlapping portions and ignores revision-session portions', () => {
    const portions = [
      curriculumPortion('p1', 114, 1, 6, { kind: 'full_page', pageNumber: 604 }),
      curriculumPortion('p2', 114, 4, 6),
      curriculumPortion('p3', 114, 1, 3),
      curriculumPortion('p4', 113, 1, 5, { sessionId: 'revision-session', kind: 'full_page', pageNumber: 604 }),
    ];
    const sessions = [curriculumSession('session-1', 'new'), curriculumSession('revision-session', 'revision')];
    const progress = curriculumProgress(portions, sessions);

    expect(curriculumAyahKeys(portions).size).toBe(11); // 6 keys of 114 + 5 keys of 113
    expect(progress.memorizedKeys.size).toBe(6);
    expect(progress.memorizedKeys).toEqual(new Set([
      '114:1', '114:2', '114:3', '114:4', '114:5', '114:6',
    ]));
    expect(progress.memorizedAyahs).toBe(6);
    expect(progress.remainingAyahs).toBe(6236 - 6);
    expect(progress.percentage).toBe(0.1);
    expect(progress.completedSurahs).toBe(1);
    expect(progress.partialSurahs).toBe(0);
    expect(progress.surahs[0]).toMatchObject({ surahId: 114, ayahCount: 6, memorizedAyahs: 6, percentage: 100, status: 'completed' });
    expect(progress.surahs[1]).toMatchObject({ surahId: 113, memorizedAyahs: 0, status: 'not_started' });

    // Portions whose session is unknown are treated as new memorization.
    expect(curriculumProgress(portions.slice(0, 3)).memorizedAyahs).toBe(6);
  });

  it('recognises completed and partially memorised surahs', () => {
    const progress = curriculumProgress([
      curriculumPortion('p1', 114, 1, 6, { kind: 'full_page', pageNumber: 604 }),
      curriculumPortion('p2', 113, 1, 2),
    ], [curriculumSession('session-1')]);

    expect(progress.surahs[0].status).toBe('completed');
    expect(progress.surahs[1]).toMatchObject({
      surahId: 113, ayahCount: 5, memorizedAyahs: 2, percentage: 40, status: 'partial',
    });
    expect(progress.completedSurahs).toBe(1);
    expect(progress.partialSurahs).toBe(1);
    expect(progress.memorizedAyahs).toBe(8);
  });
});

describe('currentPosition', () => {
  const starting = { surahId: 114, ayah: 1 };

  it('returns the configured starting point when nothing is memorised', () => {
    expect(currentPosition(curriculumProgress([]), starting)).toEqual({
      surahId: 114, ayah: 1, labelAr: `${getSurahOrThrow(114).nameAr} (1)`,
    });
    expect(currentPosition(curriculumProgress([]), { surahId: 114, ayah: 1, labelAr: 'بداية' })).toEqual({
      surahId: 114, ayah: 1, labelAr: 'بداية',
    });
  });

  it('steps back to the previous surah when a surah is fully memorised', () => {
    const progress = curriculumProgress([
      curriculumPortion('p1', 114, 1, 6, { kind: 'full_page', pageNumber: 604 }),
    ], [curriculumSession('session-1')]);
    const previous = getSurahOrThrow(113);

    expect(currentPosition(progress, starting)).toEqual({
      surahId: 113, ayah: previous.ayahCount,
      labelAr: `${previous.nameAr} (${previous.ayahCount})`,
    });
  });

  it('keeps the curriculum endpoint when every surah is memorised', () => {
    const keys: string[] = [];
    for (let id = 1; id <= 114; id += 1) {
      for (let ayah = 1; ayah <= getSurahOrThrow(id).ayahCount; ayah += 1) keys.push(`${id}:${ayah}`);
    }
    expect(currentPosition(progressWithKeys(keys), starting)).toEqual({
      surahId: 1, ayah: 1, labelAr: `${getSurahOrThrow(1).nameAr} (1)`,
    });
  });

  it('picks the lowest-numbered (furthest) surah regardless of insertion order', () => {
    const target = getSurahOrThrow(49);
    expect(currentPosition(progressWithKeys(['114:6', '60:1', '50:1']), starting)).toEqual({
      surahId: 49, ayah: target.ayahCount,
      labelAr: `${target.nameAr} (${target.ayahCount})`,
    });
  });

  it('steps one ayah backwards within a partially memorised surah', () => {
    const progress = progressWithKeys(['114:5']);
    expect(currentPosition(progress, starting)).toEqual({
      surahId: 114, ayah: 4, labelAr: `${getSurahOrThrow(114).nameAr} (4)`,
    });
  });

  it('maps a position to its page', () => {
    expect(pageOfPosition({ surahId: 78, ayah: 1, labelAr: '' })).toBe(582);
    expect(pageOfPosition({ surahId: 114, ayah: 1, labelAr: '' })).toBe(604);
    expect(pageOfPosition({ surahId: 1, ayah: 99, labelAr: '' })).toBeNull();
  });
});

function statisticsSnapshot(): AppSnapshot {
  return createEmptySnapshot(AT);
}

function statisticsSession(id: string, date: string, type: 'new' | 'revision' = 'new', expectedTarget = 1): MemorizationSession {
  return {
    id, createdAt: AT, updatedAt: AT, date, type, expectedTarget, customTarget: false,
    notes: { recitationQuality: 'good', recitationErrorsAr: '', teacherNotesAr: '', reviewPointsAr: '' },
  };
}

function statisticsPortion(
  id: string, sessionId: string, date: string, surahId: number, startAyah: number, endAyah: number,
  kind: 'full_page' | 'partial' = 'full_page', pageNumber: number | null = 604,
): MemorizationPortion {
  return {
    id, createdAt: AT, updatedAt: AT, sessionId, date, kind, surahId, startAyah, endAyah,
    pageNumber, editionId: 'uthmani-madinah', amountPages: kind === 'full_page' ? 1 : 0.2,
  };
}

function statisticsRevision(id: string, date: string, amountPages: number): RevisionRecord {
  return {
    id, createdAt: AT, updatedAt: AT, date, type: 'revision', surahId: 78,
    startAyah: 1, endAyah: 30, amountPages, editionId: 'uthmani-madinah',
    scheduleId: null, quality: 'good', notesAr: '',
  };
}

function statisticsAttendance(id: string, date: string, status: AttendanceStatus): AttendanceRecord {
  return { id, createdAt: AT, updatedAt: AT, date, status, noteAr: '' };
}

describe('weighted statistics', () => {
  it('applies the 30/20/50 weights to known category scores', () => {
    const snap = statisticsSnapshot();
    snap.sessions.push(statisticsSession('s1', DATE));
    snap.portions.push(statisticsPortion('p1', 's1', DATE, 114, 1, 6));
    snap.revisions.push(statisticsRevision('r1', DATE, 5));
    snap.attendance.push(statisticsAttendance('a1', DATE, 'present'));

    const stats = computeStatistics(snap, '7d', DATE);
    // memorization: 100% target achievement and 6/6236 ayahs of curriculum → 50.1
    // revision: 1 of 7 days (14.3) and 5/10 goal pages (50) → 14.3*0.6 + 50*0.4 = 28.6
    // attendance: a single present day → 100
    expect(stats.memorization).toMatchObject({
      pages: 1, fullPages: 1, partialPagesEquivalent: 0, portions: 1,
      sessions: 1, targetMetSessions: 1, achievementRate: 100,
      curriculumPercentage: 0.1, score: 50.1,
    });
    expect(stats.revision).toMatchObject({
      pages: 5, records: 1, days: 1, consistency: 14.3, score: 28.6,
    });
    expect(stats.attendance).toMatchObject({ total: 1, attended: 1, percentage: 100, score: 100 });
    expect(stats.scores).toEqual({
      memorization: 50.1, revision: 28.6, attendance: 100, overall: 70.8,
    });
    expect(stats.range).toEqual({ from: '2025-12-31', to: DATE });

    const changed = { ...snap, settings: structuredClone(snap.settings!) };
    changed.settings!.performance.memorizationWeight = 50;
    changed.settings!.performance.revisionWeight = 50;
    changed.settings!.performance.attendanceWeight = 0;
    expect(computeStatistics(changed, '7d', DATE).scores).toEqual({
      memorization: 50.1, revision: 28.6, attendance: 100, overall: 39.4,
    });
  });

  it('validates that weights are non-negative and total exactly 100', () => {
    expect(validateWeights(createDefaultSettings(AT))).toEqual([]);

    const badSum = structuredClone(createDefaultSettings(AT));
    badSum.performance.revisionWeight = 19;
    expect(validateWeights(badSum)).toEqual(['مجموع الأوزان يجب أن يساوي 100٪.']);

    const badRange = structuredClone(createDefaultSettings(AT));
    badRange.performance.memorizationWeight = -10;
    badRange.performance.attendanceWeight = 90;
    expect(validateWeights(badRange)).toEqual([
      'وزن الحفظ يجب أن يكون بين 0 و 100.',
    ]);
  });
});

describe('new memorization versus revision', () => {
  it('recomputes memorization amounts from ayah ranges, never from a stale cache', () => {
    const snap = statisticsSnapshot();
    snap.sessions.push(statisticsSession('s1', DATE));
    const stale = statisticsPortion('p1', 's1', DATE, 114, 1, 3, 'partial', null);
    stale.amountPages = 99; // e.g. an old or edited backup value
    snap.portions.push(stale);

    const stats = computeStatistics(snap, '7d', DATE);
    expect(stats.memorization.pages).toBeCloseTo(0.2, 3);
    expect(stats.memorization.partialPagesEquivalent).toBeCloseTo(0.2, 3);
    expect(stats.trend.find((point) => point.date === DATE)?.memorization).toBeCloseTo(0.2, 2);
  });

  it('never double counts pages or curriculum ayahs', () => {
    const snap = statisticsSnapshot();
    snap.sessions.push(statisticsSession('s1', DATE, 'new'), statisticsSession('s2', DATE, 'revision'));
    snap.portions.push(
      statisticsPortion('p1', 's1', DATE, 114, 1, 6),
      statisticsPortion('p2', 's2', DATE, 113, 1, 5), // belongs to a revision session
    );
    snap.revisions.push(statisticsRevision('r1', DATE, 2));

    const stats = computeStatistics(snap, '7d', DATE);
    expect(stats.memorization.pages).toBe(1);
    expect(stats.memorization.fullPages).toBe(1);
    expect(stats.memorization.portions).toBe(1);
    expect(stats.memorization.curriculumPercentage).toBe(0.1);
    expect(stats.revision.pages).toBe(2);
    expect(stats.revision.records).toBe(1);
    expect(stats.trend.find((point) => point.date === DATE)).toMatchObject({
      memorization: 1, revision: 2, attendance: 0,
    });
  });
});

describe('time filters and goal progress', () => {
  it('resolves preset, custom and all-time ranges', () => {
    const reference = '2026-01-10';
    expect(resolveRange('7d', reference)).toEqual({ from: '2026-01-04', to: reference });
    expect(resolveRange('30d', reference)).toEqual({ from: addDays(reference, -29), to: reference });
    expect(resolveRange('90d', reference)).toEqual({ from: addDays(reference, -89), to: reference });
    expect(resolveRange('year', reference)).toEqual({ from: '2026-01-01', to: reference });

    const custom = { from: '2025-02-01', to: '2025-02-28' };
    expect(resolveRange('custom', reference, custom)).toEqual(custom);
    expect(resolveRange('all' as TimeFilter, reference, custom, '2024-06-01'))
      .toEqual({ from: '2024-06-01', to: reference });

    expect(weekRange('2026-01-07')).toEqual({ from: '2026-01-03', to: '2026-01-09' });
    expect(monthRange('2026-01-07')).toEqual({ from: '2026-01-01', to: '2026-01-31' });
  });

  it('excludes records outside the selected range', () => {
    const snap = statisticsSnapshot();
    snap.sessions.push(statisticsSession('old', '2025-12-20'), statisticsSession('recent', DATE));
    snap.portions.push(statisticsPortion('p-old', 'old', '2025-12-20', 114, 1, 6), statisticsPortion('p-recent', 'recent', DATE, 113, 1, 5));

    expect(computeStatistics(snap, '7d', DATE).memorization.pages).toBe(1);
    expect(computeStatistics(snap, 'all', DATE).memorization.pages).toBe(2);
  });

  it('reports active goals against weekly/monthly statistics', () => {
    const snap = statisticsSnapshot();
    snap.sessions.push(statisticsSession('s1', DATE), statisticsSession('s2', DATE));
    snap.portions.push(statisticsPortion('p1', 's1', DATE, 114, 1, 6), statisticsPortion('p2', 's2', DATE, 113, 1, 5));
    snap.revisions.push(statisticsRevision('r1', DATE, 3));
    snap.attendance.push(statisticsAttendance('a1', DATE, 'present'), statisticsAttendance('a2', '2026-01-07', 'present'));
    snap.goals.push({
      id: 'goal-inactive', type: 'weekly_attendance', target: 99,
      active: false, createdAt: AT, updatedAt: AT,
    });

    const progress = goalProgress(snap, DATE);
    expect(progress.map((p) => p.goal.type)).toEqual([
      'weekly_memorization', 'monthly_memorization', 'weekly_revision', 'weekly_attendance',
    ]);
    expect(progress.map((p) => p.current)).toEqual([2, 2, 3, 2]);
    expect(progress.map((p) => p.percentage)).toEqual([40, 10, 30, 33.3]);

    snap.goals[0].target = 1;
    expect(goalProgress(snap, DATE)[0]).toMatchObject({ current: 2, percentage: 100 });
  });

  it('sorts recent activity newest first and respects the limit', () => {
    const snap = statisticsSnapshot();
    snap.activity = [
      { id: 'a1', createdAt: AT, updatedAt: AT, at: '2026-01-01T00:00:00.000Z', actionAr: 'أ', entity: 'session', entityId: null, detailsAr: '' },
      { id: 'a2', createdAt: AT, updatedAt: AT, at: '2026-01-05T00:00:00.000Z', actionAr: 'ب', entity: 'session', entityId: null, detailsAr: '' },
      { id: 'a3', createdAt: AT, updatedAt: AT, at: '2026-01-03T00:00:00.000Z', actionAr: 'ج', entity: 'session', entityId: null, detailsAr: '' },
    ];
    expect(recentActivity(snap).map((a) => a.id)).toEqual(['a2', 'a3', 'a1']);
    expect(recentActivity(snap, 2).map((a) => a.id)).toEqual(['a2', 'a3']);
  });
});

function backupAttendance(id: string, updatedAt = AT, status: 'present' | 'excused_absence' = 'present'): AppSnapshot['attendance'][number] {
  return { id, date: DATE, status, noteAr: '', createdAt: AT, updatedAt };
}

function backupSession(id: string, updatedAt = AT): AppSnapshot['sessions'][number] {
  return {
    id, createdAt: AT, updatedAt, date: DATE, type: 'new', expectedTarget: 1, customTarget: false,
    notes: { recitationQuality: '', recitationErrorsAr: '', teacherNotesAr: '', reviewPointsAr: '' },
  };
}

function backupPortion(id: string, sessionId: string, updatedAt = AT): AppSnapshot['portions'][number] {
  return {
    id, createdAt: AT, updatedAt, sessionId, date: DATE, kind: 'full_page',
    surahId: 114, startAyah: 1, endAyah: 6, pageNumber: 604,
    editionId: 'uthmani-madinah', amountPages: 1,
  };
}

function backupBaseSnapshot(): AppSnapshot {
  const snap: AppSnapshot = createEmptySnapshot(AT);
  snap.sessions.push(backupSession('s-1'));
  snap.portions.push(backupPortion('p-1', 's-1'));
  snap.attendance.push(backupAttendance('a-1'));
  return snap;
}

describe('createBackup and validateBackup', () => {
  it('creates a valid JSON-serialisable backup with metadata and counts', () => {
    const data = backupBaseSnapshot();
    const backup = createBackup(data, 'web', AT);

    expect(backup.format).toBe('WIRD_BACKUP');
    expect(backup.metadata).toEqual({
      app: 'Wird',
      schemaVersion: SCHEMA_VERSION,
      exportedAt: AT,
      platform: 'web',
      appVersion: APP_VERSION,
      quranEditionId: 'uthmani-madinah',
      counts: Object.fromEntries(ENTITY_COLLECTIONS.map((key) => [key, (data[key] as unknown[]).length])),
    });
    expect(backup.data).toBe(data);
    expect(backup.metadata.counts.attendance).toBe(1);
    expect(backup.metadata.counts.sessions).toBe(1);
    expect(JSON.parse(serializeBackup(backup))).toEqual(backup);
    expect(createBackup(data, 'desktop', AT).metadata.platform).toBe('desktop');

    const validation = validateBackup(backup);
    expect(validation.ok).toBe(true);
    expect(validation.errorsAr).toEqual([]);
    expect(validation.preview).toEqual({
      exportedAt: AT, platform: 'web', schemaVersion: SCHEMA_VERSION,
      counts: backup.metadata.counts,
    });
  });

  it('rejects corrupt files, wrong formats, duplicate ids and invalid records', () => {
    expect(validateBackup(null).errorsAr).toEqual(['الملف ليس كائناً صالحاً.']);
    expect(validateBackup({}).errorsAr).toEqual(expect.arrayContaining([
      'صيغة الملف غير صحيحة.', 'بيانات الملف الوصفية مفقودة.', 'بيانات النسخة الاحتياطية مفقودة.',
    ]));

    const valid = createBackup(backupBaseSnapshot(), 'web', AT);
    expect(validateBackup({ ...valid, format: 'SOMETHING_ELSE' }).errorsAr)
      .toContain('صيغة الملف غير صحيحة.');
    expect(validateBackup({
      ...valid, metadata: { ...valid.metadata, app: 'Other App' },
    }).errorsAr).toContain('الملف ليس نسخة احتياطية من هذا التطبيق.');
    expect(validateBackup({
      ...valid, metadata: { ...valid.metadata, schemaVersion: SCHEMA_VERSION + 1 },
    }).errorsAr.join(' ')).toContain('إصدار أحدث');
    expect(validateBackup({
      ...valid, metadata: { ...valid.metadata, schemaVersion: 0 },
    }).errorsAr).toContain('إصدار المخطط غير صالح.');

    const duplicated = structuredClone(valid);
    duplicated.data.attendance.push({ ...duplicated.data.attendance[0] });
    expect(validateBackup(duplicated).errorsAr.join(' ')).toContain('معرّف مكرر a-1');

    const badDate = structuredClone(valid);
    badDate.data.attendance[0].date = '06-01-2026';
    expect(validateBackup(badDate).errorsAr.join(' ')).toContain('التاريخ غير صالح.');

    const danglingSession = structuredClone(valid);
    danglingSession.data.portions[0].sessionId = 'missing-session';
    expect(validateBackup(danglingSession).errorsAr.join(' ')).toContain('جلسة غير موجودة');

    const missingId = structuredClone(valid) as unknown as { data: { attendance: Array<Record<string, unknown>> } };
    delete missingId.data.attendance[0].id;
    expect(validateBackup(missingId).errorsAr.join(' ')).toContain('معرّف السجل مفقود.');
  });
});

describe('restore and migrate', () => {
  it('restores a valid backup unchanged', () => {
    const data = backupBaseSnapshot();
    expect(restoreBackup(createBackup(data, 'web', AT))).toEqual(data);
  });

  it('refuses to restore an invalid backup', () => {
    const valid = createBackup(backupBaseSnapshot(), 'web', AT);
    const invalid = { ...valid, format: 'INVALID' } as unknown as BackupFile;
    expect(() => restoreBackup(invalid)).toThrow('صيغة الملف غير صحيحة.');
  });

  it('migrates v0 snapshots that lack meta, goals, profile and settings', () => {
    const legacyData = backupBaseSnapshot() as unknown as Record<string, unknown>;
    delete legacyData.meta;
    delete legacyData.goals;
    delete legacyData.drafts;
    delete legacyData.activity;
    delete legacyData.profile;
    delete legacyData.settings;
    const legacy = {
      format: 'WIRD_BACKUP',
      metadata: {
        app: 'Wird', schemaVersion: 0, exportedAt: AT,
        platform: 'web' as const, appVersion: '0.9.0',
        quranEditionId: 'uthmani-madinah', counts: {},
      },
      data: legacyData,
    } as unknown as BackupFile;

    const migrated = migrateBackup(legacy);
    expect(migrated.metadata.schemaVersion).toBe(SCHEMA_VERSION);
    expect(migrated.data.schemaVersion).toBe(SCHEMA_VERSION);
    expect(migrated.data.goals).toEqual([]);
    expect(migrated.data.drafts).toEqual([]);
    expect(migrated.data.activity).toEqual([]);
    expect(migrated.data.profile?.id).toBe('profile-primary');
    expect(migrated.data.settings?.id).toBe('settings-primary');
    expect(migrated.data.meta.createdAt).toBeTruthy();
    expect(validateBackup(migrated).ok).toBe(true);

    const restored = restoreBackup(legacy);
    expect(restored.schemaVersion).toBe(SCHEMA_VERSION);
    expect(restored.attendance.map((a) => a.id)).toEqual(['a-1']);
    expect(() => migrateBackup({
      ...createBackup(backupBaseSnapshot(), 'web', AT),
      metadata: { ...createBackup(backupBaseSnapshot(), 'web', AT).metadata, schemaVersion: SCHEMA_VERSION + 1 },
    })).toThrow('إصدار النسخة الاحتياطية أحدث من التطبيق.');
  });
});

describe('mergeBackup', () => {
  it('keeps newer records, local-only records and unchanged records', () => {
    const current = backupBaseSnapshot();
    current.attendance.push(backupAttendance('a-local'));

    const incoming: AppSnapshot = createEmptySnapshot(AT);
    incoming.attendance.push(
      backupAttendance('a-1', LATER, 'excused_absence'),
      backupAttendance('a-remote', LATER),
    );
    incoming.sessions.push(backupSession('s-1', LATER));
    incoming.portions.push(backupPortion('p-1', 's-1', LATER));
    incoming.settings = { ...incoming.settings!, defaultTarget: 9, updatedAt: LATER };
    incoming.profile = { ...incoming.profile!, nameAr: 'اسم جديد', updatedAt: LATER };
    incoming.meta.extra = 'remote';

    const result = mergeBackup(current, createBackup(incoming, 'desktop', AT));
    expect(result.added).toBe(1); // a-remote
    expect(result.updated).toBe(3); // a-1, s-1, p-1
    expect(result.unchanged).toBe(4); // four default goals with identical timestamps
    expect(result.snapshot.attendance.map((a) => a.id)).toEqual(['a-1', 'a-local', 'a-remote']);
    expect(result.snapshot.attendance[0]).toMatchObject({ status: 'excused_absence', updatedAt: LATER });
    expect(result.snapshot.sessions[0].updatedAt).toBe(LATER);
    expect(result.snapshot.portions[0].updatedAt).toBe(LATER);
    expect(result.snapshot.settings?.defaultTarget).toBe(9);
    expect(result.snapshot.profile?.nameAr).toBe('اسم جديد');
    expect(result.snapshot.meta).toMatchObject({ extra: 'remote', lastBackupAt: '' });
    expect(checkIntegrity(result.snapshot)).toEqual([]);
  });

  it('does not overwrite local records with older incoming ones', () => {
    const current = backupBaseSnapshot();
    const incoming: AppSnapshot = createEmptySnapshot(AT);
    incoming.attendance.push(backupAttendance('a-1', '2025-01-01T00:00:00.000Z', 'excused_absence'));
    incoming.sessions.push(backupSession('s-1'));
    incoming.portions.push(backupPortion('p-1', 's-1'));

    const result = mergeBackup(current, createBackup(incoming, 'web', AT));
    expect(result.updated).toBe(0);
    expect(result.snapshot.attendance).toEqual(current.attendance);
  });
});

describe('backup utilities', () => {
  it('builds a deterministic local filename', () => {
    expect(backupFilename(new Date(2026, 0, 5))).toBe('Wird_Backup_2026-01-05.json');
    expect(backupFilename(new Date(2026, 10, 30))).toBe('Wird_Backup_2026-11-30.json');
  });

  it('checks referential integrity after edits', () => {
    const snapshot = backupBaseSnapshot();
    expect(checkIntegrity(snapshot)).toEqual([]);

    const danglingPortion = structuredClone(snapshot);
    danglingPortion.portions.push({ ...backupPortion('p-2', 'missing-session') });
    expect(checkIntegrity(danglingPortion).join(' ')).toContain('جزء p-2 يشير إلى جلسة غير موجودة.');

    const danglingSchedule = structuredClone(snapshot);
    danglingSchedule.revisions.push({
      id: 'r-1', createdAt: AT, updatedAt: AT, date: DATE, type: 'revision',
      surahId: 78, startAyah: 1, endAyah: 30, amountPages: 1,
      editionId: 'uthmani-madinah', scheduleId: 'sc-1', quality: 'good', notesAr: '',
    });
    danglingSchedule.schedules.push({
      id: 'sc-1', createdAt: AT, updatedAt: AT, sourcePortionId: 'missing-portion',
      surahId: 78, startAyah: 1, endAyah: 30, nextRevisionDate: DATE,
      priority: 'high', status: 'pending', notesAr: '', revisionRecordIds: ['missing-revision'],
    });
    expect(checkIntegrity(danglingSchedule)).toEqual([
      'خطة sc-1 تشير إلى جزء غير موجود.',
      'سجل مراجعة مفقود داخل خطة sc-1.',
    ]);
  });
});
