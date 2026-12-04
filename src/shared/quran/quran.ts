import {
  QURAN_AYAH_ROWS,
  QURAN_EDITIONS,
  QURAN_SURAHS,
  type QuranSurahMeta,
} from './dataset.generated';

export interface AyahRef {
  surahId: number;
  ayah: number;
  page: number;
  juz: number;
}

export interface AyahRange {
  surahId: number;
  startAyah: number;
  endAyah: number;
}

const surahById = new Map<number, QuranSurahMeta>(QURAN_SURAHS.map((s) => [s.id, s]));
const editionById = new Map(QURAN_EDITIONS.map((e) => [e.id, e]));
const ayahIndex = new Map<string, AyahRef>();
const surahAyahs = new Map<number, AyahRef[]>();
const pageAyahs = new Map<number, AyahRef[]>();

for (const [surahId, ayah, page, juz] of QURAN_AYAH_ROWS) {
  const ref: AyahRef = { surahId, ayah, page, juz };
  ayahIndex.set(`${surahId}:${ayah}`, ref);
  const list = surahAyahs.get(surahId) ?? [];
  list.push(ref);
  surahAyahs.set(surahId, list);
  const plist = pageAyahs.get(page) ?? [];
  plist.push(ref);
  pageAyahs.set(page, plist);
}

export const TOTAL_PAGES = 604;
export const JUZ_AMMA_START_SURAH = 78; // An-Naba, verified from dataset (juz 30 starts at 78:1).
export const CURRICULUM_END_SURAH = 1; // First surah — include all 114 surahs in reverse order.

export function editions() {
  return QURAN_EDITIONS;
}

export function editionByIdOrThrow(id: string) {
  const edition = editionById.get(id);
  if (!edition) throw new Error(`Unknown Quran edition: ${id}`);
  return edition;
}

export function surahs() {
  return QURAN_SURAHS;
}

export function getSurah(id: number): QuranSurahMeta | undefined {
  return surahById.get(id);
}

export function getSurahOrThrow(id: number): QuranSurahMeta {
  const surah = surahById.get(id);
  if (!surah) throw new Error(`Unknown surah: ${id}`);
  return surah;
}

export function getAyah(surahId: number, ayah: number): AyahRef | undefined {
  return ayahIndex.get(`${surahId}:${ayah}`);
}

export function ayahsOfSurah(surahId: number): readonly AyahRef[] {
  return surahAyahs.get(surahId) ?? [];
}

export function ayahsOfPage(page: number): readonly AyahRef[] {
  return pageAyahs.get(page) ?? [];
}

export function surahsOnPage(page: number): QuranSurahMeta[] {
  const ids = [...new Set(ayahsOfPage(page).map((a) => a.surahId))];
  return ids.map((id) => getSurahOrThrow(id));
}

/** Ayah ranges on a page, grouped by surah, derived from the source dataset. */
export function pageRanges(page: number): AyahRange[] {
  const groups = new Map<number, number[]>();
  for (const a of ayahsOfPage(page)) {
    const list = groups.get(a.surahId) ?? [];
    list.push(a.ayah);
    groups.set(a.surahId, list);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a - b)
    .map(([surahId, ayahs]) => ({
      surahId,
      startAyah: Math.min(...ayahs),
      endAyah: Math.max(...ayahs),
    }));
}

/** Resolves the ayah range of one surah on a given page. */
export function resolvePageReference(page: number, surahId: number): AyahRange | null {
  return pageRanges(page).find((r) => r.surahId === surahId) ?? null;
}

export function isValidAyahRange(surahId: number, startAyah: number, endAyah: number): boolean {
  const surah = getSurah(surahId);
  if (!surah) return false;
  return (
    Number.isInteger(startAyah) &&
    Number.isInteger(endAyah) &&
    startAyah >= 1 &&
    endAyah >= startAyah &&
    endAyah <= surah.ayahCount
  );
}

export function referenceLabel(range: AyahRange, lang: 'ar' = 'ar'): string {
  const name = getSurah(range.surahId)?.nameAr ?? `سورة ${range.surahId}`;
  const ayah =
    range.startAyah === range.endAyah
      ? `${range.startAyah}`
      : `${range.startAyah}–${range.endAyah}`;
  return lang === 'ar' ? `${name} (${ayah})` : `${name} (${ayah})`;
}

/**
 * Documented partial-page calculation (see docs/CALCULATIONS.md):
 * every ayah contributes 1 / (number of ayahs on its page) page-equivalents.
 * A range covering every ayah of a single page therefore equals exactly 1 page;
 * a smaller range is always strictly less than 1 page.
 */
export function pageEquivalentAmount(surahId: number, startAyah: number, endAyah: number): number {
  if (!isValidAyahRange(surahId, startAyah, endAyah)) return 0;
  let amount = 0;
  for (const a of ayahsOfSurah(surahId)) {
    if (a.ayah < startAyah || a.ayah > endAyah) continue;
    amount += 1 / ayahsOfPage(a.page).length;
  }
  return roundAmount(amount);
}

/** All ayah keys covered by a range, used for de-duplicated curriculum progress. */
export function ayahKeysInRange(surahId: number, startAyah: number, endAyah: number): string[] {
  const keys: string[] = [];
  for (let ayah = startAyah; ayah <= endAyah; ayah += 1) {
    if (getAyah(surahId, ayah)) keys.push(`${surahId}:${ayah}`);
  }
  return keys;
}

export function roundAmount(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export function totalAyahsInSurahRange(from: number, to: number): number {
  let total = 0;
  for (let id = from; id <= to; id += 1) total += getSurahOrThrow(id).ayahCount;
  return total;
}

export function juzBounds(juz: number) {
  const refs = QURAN_AYAH_ROWS.filter((r) => r[3] === juz);
  if (!refs.length) return null;
  return {
    start: refs[0] as [number, number, number, number],
    end: refs[refs.length - 1] as [number, number, number, number],
    firstPage: Math.min(...refs.map((r) => r[2])),
    lastPage: Math.max(...refs.map((r) => r[2])),
  };
}
