# Calculation rules (single source of truth)

All formulas are implemented in `src/shared/domain/` and covered by tests.

## Portions

- **Full Quran page** (`kind: 'full_page'`): exactly **1 page**. The surah + page selection is
  resolved to that surah's ayah range on the page from the dataset; a mismatched range is rejected.
- **Partial page** (`kind: 'partial'`): each ayah contributes `1 / N` page-equivalents, where `N`
  is the number of ayahs on **that ayah's page** in the selected edition. For a range spanning
  multiple pages the contributions are summed. A partial range can only reach 1.0 if it covers
  every ayah of exactly one page; it is never silently rounded up to a full page.
- Totals are rounded to 3 decimals for display and accumulation.

## Sessions and targets

- `expectedTarget` is copied from `settings.defaultTarget` unless the session checkbox enables a
  custom target. Changing a daily target writes only to that session; the global default is untouched.
- A session is "completed" when its portion total is greater than zero.
- Target achievement rate = completed sessions with `amount >= expectedTarget` ÷ completed sessions × 100.

## Scores

Normalized category scores are always in 0..100. Weights are stored as percentages:

```
overall = memScore * memWeight/100 + revScore * revWeight/100 + attScore * attWeight/100
```

Defaults: 30% memorization, 20% revision, 50% attendance. Validation requires the sum to be exactly 100.

- `memScore = 0.5 × targetAchievementRate + 0.5 × curriculumProgressPercentage`
- `revScore = 0.6 × revisionConsistency + 0.4 × weeklyRevisionGoalAttainment`
  - consistency = distinct revision days ÷ min(days in selected range, 7) × 100, capped at 100
- `attScore`: for each counted day, take `settings.performance.scoring.statusPoints[status]`
  clamped to 0..100 and average them. Defaults: present 100, present with excuse 80,
  both absence types 0. `excludeExcusedFromDenominator` removes excused absences entirely;
  `useWorkingDaysOnly` removes holidays/non-working days and treats unrecorded working days as absent.

## Attendance percentage

Attended = `present` + `present_with_excuse`. Percentage = attended ÷ counted days × 100, with the
same denominator rules as `attScore`. Unrecorded days only enter the denominator when working-day
scoring is enabled.

## Curriculum progress

- Scope: surahs **114 → 1 inclusive**, i.e. every surah in reverse order. The curriculum passes through Juz Amma and continues after Al-Fath (48) to the first surah.
- Each portion is expanded into individual ayah keys `surah:ayah`; a `Set` removes overlaps.
- Progress = unique memorized ayahs in scope ÷ total ayahs in all 114 surahs × 100.
- A surah is `completed` at 100% of its ayahs, `partial` above 0%, otherwise `not_started`.
- `currentPosition()` reports the **next expected ayah**, not the last memorized one: the furthest memorized ayah is taken and stepped one ayah backwards, stopping at 1:1. Example: memorizing 114:5 yields 114:4; memorizing all of 114 yields 113:5; memorizing all 114 surahs yields 1:1.

## Streaks

- **Memorization streak**: consecutive calendar dates with at least one *new* memorization portion.
- **Attendance streak**: consecutive calendar dates with `present` or `present_with_excuse`.
- Current streak tolerates a one-day gap only when there is no activity today (so an unfinished
  day does not immediately break the streak). Longest streak is computed over all unique dates.
