import type { MemorizationPortion, PortionKind } from '../types';
import {
  isValidAyahRange,
  pageEquivalentAmount,
  resolvePageReference,
  roundAmount,
} from '../quran/quran';
import { now, uid } from '../utils';

export interface PortionInput {
  sessionId: string;
  date: string;
  kind: PortionKind;
  surahId: number;
  startAyah: number;
  endAyah: number;
  pageNumber: number | null;
  editionId: string;
}

export class ValidationError extends Error {
  constructor(public readonly errorsAr: string[], message = errorsAr.join('، ')) {
    super(message);
    this.name = 'ValidationError';
  }
}

/** Single source of truth for "how much" a portion is worth. */
export function computeAmount(kind: PortionKind, surahId: number, startAyah: number, endAyah: number): number {
  return kind === 'full_page' ? 1 : pageEquivalentAmount(surahId, startAyah, endAyah);
}

export function validatePortionInput(input: PortionInput): string[] {
  const errors: string[] = [];
  if (!Number.isInteger(input.surahId) || input.surahId < 1 || input.surahId > 114) {
    errors.push('اختر سورة صحيحة.');
  }
  if (!isValidAyahRange(input.surahId, input.startAyah, input.endAyah)) {
    errors.push('نطاق الآيات غير صالح داخل السورة.');
  }
  if (input.kind === 'full_page') {
    if (!Number.isInteger(input.pageNumber) || (input.pageNumber ?? 0) < 1 || (input.pageNumber ?? 0) > 604) {
      errors.push('رقم الصفحة غير صالح.');
    } else {
      const ref = resolvePageReference(input.pageNumber!, input.surahId);
      if (!ref) {
        errors.push('هذه السورة غير موجودة في الصفحة المختارة.');
      } else if (ref.startAyah !== input.startAyah || ref.endAyah !== input.endAyah) {
        errors.push('آيات الصفحة لا تطابق النطاق المحدد.');
      }
    }
  } else if (input.kind !== 'partial') {
    errors.push('نوع الجزء غير معروف.');
  }
  return errors;
}

export function createPortion(input: PortionInput, at = now()): MemorizationPortion {
  const errors = validatePortionInput(input);
  if (errors.length) throw new ValidationError(errors);
  return {
    id: uid(),
    createdAt: at,
    updatedAt: at,
    ...input,
    amountPages: roundAmount(computeAmount(input.kind, input.surahId, input.startAyah, input.endAyah)),
  };
}

export function sumPortions(portions: readonly MemorizationPortion[]): number {
  return roundAmount(portions.reduce((sum, p) => sum + computeAmount(p.kind, p.surahId, p.startAyah, p.endAyah), 0));
}

export function fullPageCount(portions: readonly MemorizationPortion[]): number {
  return portions.filter((p) => p.kind === 'full_page').length;
}

export function partialPageCount(portions: readonly MemorizationPortion[]): number {
  return portions.filter((p) => p.kind === 'partial').length;
}
