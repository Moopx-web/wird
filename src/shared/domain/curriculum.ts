import type { MemorizationPortion, MemorizationSession } from '../types';
import {
  CURRICULUM_END_SURAH,
  ayahKeysInRange,
  ayahsOfSurah,
  getSurah,
  getSurahOrThrow,
  resolvePageReference,
  totalAyahsInSurahRange,
} from '../quran/quran';
import { round } from '../utils';

export const CURRICULUM_START_SURAH = 114;
export { CURRICULUM_END_SURAH } from '../quran/quran';

export interface SurahProgress {
  surahId: number;
  nameAr: string;
  ayahCount: number;
  memorizedAyahs: number;
  percentage: number;
  status: 'completed' | 'partial' | 'not_started';
}

export interface CurriculumProgress {
  totalAyahs: number;
  memorizedAyahs: number;
  remainingAyahs: number;
  percentage: number;
  completedSurahs: number;
  partialSurahs: number;
  surahs: SurahProgress[];
  memorizedKeys: Set<string>;
}

/** Expand portions into unique ayah keys; overlapping portions are never double counted. */
export function curriculumAyahKeys(portions: readonly MemorizationPortion[]): Set<string> {
  const keys = new Set<string>();
  for (const p of portions) {
    if (p.kind === 'full_page' && p.pageNumber != null) {
      const ref = resolvePageReference(p.pageNumber, p.surahId);
      if (ref) for (const key of ayahKeysInRange(p.surahId, ref.startAyah, ref.endAyah)) keys.add(key);
      continue;
    }
    for (const key of ayahKeysInRange(p.surahId, p.startAyah, p.endAyah)) keys.add(key);
  }
  return keys;
}

export function curriculumProgress(
  portions: readonly MemorizationPortion[],
  sessions: readonly MemorizationSession[] = [],
): CurriculumProgress {
  const sessionById = new Map(sessions.map((s) => [s.id, s]));
  const newPortions = portions.filter((p) => sessionById.get(p.sessionId)?.type !== 'revision');
  const memorizedKeys = curriculumAyahKeys(newPortions);
  const surahs: SurahProgress[] = [];
  for (let id = CURRICULUM_START_SURAH; id >= CURRICULUM_END_SURAH; id -= 1) {
    const surah = getSurahOrThrow(id);
    const count = ayahKeysInRange(id, 1, surah.ayahCount).filter((k) => memorizedKeys.has(k)).length;
    surahs.push({
      surahId: id,
      nameAr: surah.nameAr,
      ayahCount: surah.ayahCount,
      memorizedAyahs: count,
      percentage: round((count / surah.ayahCount) * 100),
      status: count === surah.ayahCount ? 'completed' : count > 0 ? 'partial' : 'not_started',
    });
  }
  const totalAyahs = totalAyahsInSurahRange(CURRICULUM_END_SURAH, CURRICULUM_START_SURAH);
  const memorizedAyahs = surahs.reduce((sum, s) => sum + s.memorizedAyahs, 0);
  return {
    totalAyahs,
    memorizedAyahs,
    remainingAyahs: totalAyahs - memorizedAyahs,
    percentage: totalAyahs === 0 ? 0 : round((memorizedAyahs / totalAyahs) * 100, 2),
    completedSurahs: surahs.filter((s) => s.status === 'completed').length,
    partialSurahs: surahs.filter((s) => s.status === 'partial').length,
    surahs,
    memorizedKeys,
  };
}

export interface Position {
  surahId: number;
  ayah: number;
  labelAr: string;
}

/** The furthest point reached in reverse order, and the next expected ayah. */
export function currentPosition(progress: CurriculumProgress, starting: { surahId: number; ayah: number; labelAr?: string }): Position {
  const reached = [...progress.memorizedKeys]
    .map((k) => k.split(':').map(Number) as [number, number])
    .filter(([s]) => s >= CURRICULUM_END_SURAH && s <= CURRICULUM_START_SURAH)
    .sort((a, b) => (a[0] === b[0] ? a[1] - b[1] : a[0] - b[0]))[0];
  if (!reached) return { ...starting, labelAr: starting.labelAr ?? `${getSurahOrThrow(starting.surahId).nameAr} (${starting.ayah})` };
  const [surahId, ayah] = reached;
  if (ayah > 1) return { surahId, ayah: ayah - 1, labelAr: `${getSurah(surahId)?.nameAr ?? ''} (${ayah - 1})` };
  if (surahId > CURRICULUM_END_SURAH) {
    const previous = getSurahOrThrow(surahId - 1);
    return {
      surahId: previous.id,
      ayah: previous.ayahCount,
      labelAr: `${previous.nameAr} (${previous.ayahCount})`,
    };
  }
  return { surahId: CURRICULUM_END_SURAH, ayah: 1, labelAr: `${getSurahOrThrow(CURRICULUM_END_SURAH).nameAr} (1)` };
}

export function referenceIsInCurriculum(surahId: number): boolean {
  return surahId >= CURRICULUM_END_SURAH && surahId <= CURRICULUM_START_SURAH;
}

export function curriculumJourneyLabel(): string {
  const first = getSurahOrThrow(CURRICULUM_START_SURAH).nameAr;
  const last = getSurahOrThrow(CURRICULUM_END_SURAH).nameAr;
  return `من ${first} إلى ${last}`;
}

export function pageOfPosition(position: Position): number | null {
  return ayahsOfSurah(position.surahId).find((a) => a.ayah === position.ayah)?.page ?? null;
}
