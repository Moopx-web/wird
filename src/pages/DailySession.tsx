import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BookOpenCheck, Check, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useAppStore } from '@/state/store';
import { ATTENDANCE_LABELS_AR, ATTENDANCE_STATUSES } from '@/shared/domain/attendance';
import { createPortion, computeAmount, validatePortionInput } from '@/shared/domain/portions';
import { getSurah, resolvePageReference, surahs } from '@/shared/quran/quran';
import type { AttendanceStatus, MemorizationType, PortionKind, SessionNotes } from '@/shared/types';
import { formatArDate, formatArNumber, now, today, uid } from '@/shared/utils';
import { Badge, Button, Card, Field, Input, Modal, PageHeader, Select, SectionTitle, Textarea, cn } from '@/components/ui';

interface PortionDraft {
  key: string;
  kind: PortionKind;
  surahId: number;
  pageNumber: number;
  startAyah: number;
  endAyah: number;
}

interface FormState {
  date: string;
  status: AttendanceStatus;
  attendanceNoteAr: string;
  sessionId: string | null;
  type: MemorizationType;
  useCustomTarget: boolean;
  target: number;
  notes: SessionNotes;
  portions: PortionDraft[];
}

function emptyNotes(): SessionNotes {
  return { recitationQuality: '', recitationErrorsAr: '', teacherNotesAr: '', reviewPointsAr: '' };
}

function initialForm(defaultTarget: number, date = today()): FormState {
  return {
    date, status: 'present', attendanceNoteAr: '', sessionId: null, type: 'new',
    useCustomTarget: false, target: defaultTarget, notes: emptyNotes(), portions: [],
  };
}

export default function DailySession() {
  const snapshot = useAppStore((s) => s.snapshot);
  const saveAttendance = useAppStore((s) => s.saveAttendance);
  const saveSession = useAppStore((s) => s.saveSession);
  const saveRevision = useAppStore((s) => s.saveRevision);
  const logActivity = useAppStore((s) => s.logActivity);
  const setDraft = useAppStore((s) => s.setDraft);
  const clearDraft = useAppStore((s) => s.clearDraft);
  const [searchParams] = useSearchParams();
  const [form, setForm] = useState<FormState>(() => initialForm(snapshot.settings?.defaultTarget ?? 1, searchParams.get('date') ?? today()));
  const [errorsAr, setErrorsAr] = useState<string[]>([]);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [savedAr, setSavedAr] = useState('');
  const skipNextDraft = useRef(false);

  const sessionsForDate = useMemo(
    () => snapshot.sessions.filter((s) => s.date === form.date).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    [snapshot.sessions, form.date],
  );
  const attendanceForDate = snapshot.attendance.find((a) => a.date === form.date);

  // Restore an unfinished draft once on mount.
  useEffect(() => {
    const sessionParam = searchParams.get('session');
    if (sessionParam) {
      loadSession(sessionParam);
      return;
    }
    const draft = snapshot.drafts.find((d) => d.kind === 'daily-session');
    if (draft?.payload && typeof draft.payload === 'object') setForm(draft.payload as FormState);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Autosave the in-progress form so a crash never loses work.
  useEffect(() => {
    if (skipNextDraft.current) { skipNextDraft.current = false; return; }
    const timer = window.setTimeout(() => { void setDraft(form); }, 350);
    return () => window.clearTimeout(timer);
  }, [form, setDraft]);

  useEffect(() => {
    setErrorsAr([]);
    setSavedAr('');
  }, [form.date]);

  function patch(next: Partial<FormState>) { setForm((f) => ({ ...f, ...next })); }

  function chooseDate(date: string) {
    const attendance = snapshot.attendance.find((a) => a.date === date);
    patch({
      date,
      status: attendance?.status ?? 'present',
      attendanceNoteAr: attendance?.noteAr ?? '',
      sessionId: null,
      portions: [],
      notes: emptyNotes(),
      type: snapshot.settings?.defaultMemorizationType ?? 'new',
      target: snapshot.settings?.defaultTarget ?? 1,
      useCustomTarget: false,
    });
  }

  function loadSession(id: string) {
    if (!id) {
      patch({ sessionId: null, portions: [], notes: emptyNotes(), type: snapshot.settings?.defaultMemorizationType ?? 'new', useCustomTarget: false, target: snapshot.settings?.defaultTarget ?? 1 });
      return;
    }
    const session = snapshot.sessions.find((s) => s.id === id);
    if (!session) return;
    const portions = snapshot.portions.filter((p) => p.sessionId === id).map((p) => ({
      key: p.id,
      kind: p.kind,
      surahId: p.surahId,
      pageNumber: p.pageNumber ?? 1,
      startAyah: p.startAyah,
      endAyah: p.endAyah,
    }));
    patch({ sessionId: id, type: session.type, useCustomTarget: session.customTarget, target: session.expectedTarget, notes: session.notes, portions });
  }

  function addPortion(kind: PortionKind) {
    const surahId = 114;
    const firstPage = getSurah(surahId)?.pageStart ?? 604;
    const draft: PortionDraft = kind === 'full_page'
      ? { key: uid(), kind, surahId, pageNumber: firstPage, startAyah: 1, endAyah: 1 }
      : { key: uid(), kind, surahId, pageNumber: firstPage, startAyah: 1, endAyah: 1 };
    if (kind === 'full_page') {
      const ref = resolvePageReference(firstPage, surahId);
      if (ref) { draft.startAyah = ref.startAyah; draft.endAyah = ref.endAyah; }
    }
    patch({ portions: [...form.portions, draft] });
  }

  function updatePortion(key: string, changes: Partial<PortionDraft>) {
    setForm((f) => ({
      ...f,
      portions: f.portions.map((p) => {
        if (p.key !== key) return p;
        const next = { ...p, ...changes };
        if (next.kind === 'full_page') {
          const ref = resolvePageReference(next.pageNumber, next.surahId);
          if (ref) { next.startAyah = ref.startAyah; next.endAyah = ref.endAyah; }
        } else {
          const count = getSurah(next.surahId)?.ayahCount ?? 1;
          next.startAyah = Math.min(Math.max(1, next.startAyah), count);
          next.endAyah = Math.min(Math.max(next.startAyah, next.endAyah), count);
        }
        return next;
      }),
    }));
  }

  const total = useMemo(() => form.portions.reduce((sum, p) => sum + computeAmount(p.kind, p.surahId, p.startAyah, p.endAyah), 0), [form.portions]);
  const expectedTarget = form.useCustomTarget ? form.target : (snapshot.settings?.defaultTarget ?? 1);
  const achievement = expectedTarget <= 0 ? 0 : Math.min(100, Math.round((total / expectedTarget) * 100));

  function validate(): string[] {
    const errors: string[] = [];
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.date)) errors.push('اختر تاريخاً صحيحاً.');
    if (snapshot.attendance.some((a) => a.date === form.date && a.id !== attendanceForDate?.id)) {
      errors.push('يوجد سجل حضور لهذا التاريخ بالفعل. اختر التاريخ لتعديله بدلاً من تكراره.');
    }
    if (form.useCustomTarget && (!Number.isFinite(form.target) || form.target <= 0)) errors.push('الهدف المخصص يجب أن يكون أكبر من صفر.');
    for (const p of form.portions) {
      const errs = validatePortionInput({
        sessionId: form.sessionId ?? 'new', date: form.date, kind: p.kind, surahId: p.surahId,
        startAyah: p.startAyah, endAyah: p.endAyah, pageNumber: p.kind === 'full_page' ? p.pageNumber : null,
        editionId: snapshot.settings?.quranEditionId ?? 'uthmani-madinah',
      });
      errors.push(...errs.map((e) => `${getSurah(p.surahId)?.nameAr ?? ''}: ${e}`));
    }
    return errors;
  }

  async function save() {
    const errors = validate();
    if (errors.length) { setErrorsAr(errors); setSummaryOpen(false); return; }
    const at = now();
    const attendanceId = attendanceForDate?.id ?? uid();
    await saveAttendance({
      id: attendanceId, date: form.date, status: form.status, noteAr: form.attendanceNoteAr,
      createdAt: attendanceForDate?.createdAt ?? at, updatedAt: at,
    });

    const sessionId = form.sessionId ?? uid();
    const portions = form.portions.map((p) => createPortion({
      sessionId, date: form.date, kind: p.kind, surahId: p.surahId,
      startAyah: p.startAyah, endAyah: p.endAyah,
      pageNumber: p.kind === 'full_page' ? p.pageNumber : null,
      editionId: snapshot.settings?.quranEditionId ?? 'uthmani-madinah',
    }, at));

    await saveSession({
      id: sessionId, date: form.date, type: form.type,
      expectedTarget: expectedTarget, customTarget: form.useCustomTarget,
      notes: form.notes, createdAt: snapshot.sessions.find((s) => s.id === sessionId)?.createdAt ?? at, updatedAt: at,
    }, portions);

    if (form.type === 'revision') {
      for (const portion of portions) {
        await saveRevision({
          id: uid(), date: form.date, type: 'revision', surahId: portion.surahId,
          startAyah: portion.startAyah, endAyah: portion.endAyah, amountPages: portion.amountPages,
          editionId: portion.editionId, scheduleId: null, quality: form.notes.recitationQuality,
          notesAr: form.notes.teacherNotesAr, createdAt: at, updatedAt: at,
        });
      }
    }

    await logActivity(form.sessionId ? 'تم تعديل جلسة الحفظ' : 'تم تسجيل جلسة حفظ جديدة', 'session', sessionId, `${formatArNumber(total, 1)} صفحة · ${ATTENDANCE_LABELS_AR[form.status]}`);
    await clearDraft();
    setSavedAr('تم حفظ الجلسة وتحديث كل الإحصائيات المرتبطة بها.');
    setSummaryOpen(false);
    skipNextDraft.current = true;
    setForm({ ...form, sessionId, portions: form.portions.map((p) => ({ ...p, key: p.key })) });
  }

  return (
    <div className="space-y-7">
      <PageHeader title="تسجيل الحضور والحفظ اليومي" description="سجّل الحضور، اختر نوع الجلسة، أضف عدة أجزاء من الصفحات أو الآيات، ثم راجع الملخص قبل الحفظ." action={<Badge tone="primary">{formatArDate(form.date)}</Badge>} />

      {errorsAr.length > 0 && (
        <div className="rounded-xl border border-danger/40 bg-danger/10 p-4 text-sm text-danger" role="alert">
          <p className="mb-2 font-bold">تعذّر الحفظ، راجع ما يلي:</p>
          <ul className="list-disc space-y-1 ps-5">{errorsAr.map((e, i) => <li key={i}>{e}</li>)}</ul>
        </div>
      )}
      {savedAr && <div className="rounded-xl border border-success/40 bg-success/10 p-4 text-sm text-success" role="status">{savedAr}</div>}

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card className="geometric-surface p-6">
            <SectionTitle title="١. التاريخ والحضور" subtitle="لا يمكن تكرار سجل حضور لنفس اليوم؛ يمكنك تعديل السجل الموجود." />
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="التاريخ">
                <Input type="date" value={form.date} onChange={(e) => chooseDate(e.target.value)} />
              </Field>
              <Field label="الحضور">
                <Select value={form.status} onChange={(e) => patch({ status: e.target.value as AttendanceStatus })}>
                  {ATTENDANCE_STATUSES.map((s) => <option key={s} value={s}>{ATTENDANCE_LABELS_AR[s]}</option>)}
                </Select>
              </Field>
            </div>
            <Field label="ملاحظة الحضور (اختيارية)" className="mt-4">
              <Textarea value={form.attendanceNoteAr} onChange={(e) => patch({ attendanceNoteAr: e.target.value })} placeholder="مثال: تأخر بسبب ...) " />
            </Field>
            {attendanceForDate && <p className="mt-3 text-xs text-muted">يوجد سجل حضور لهذا اليوم سيتم تعديله عند الحفظ.</p>}
          </Card>

          <Card className="p-6">
            <SectionTitle title="٢. الجلسة والهدف" subtitle="الهدف الافتراضي لا يتغير عند تعديل هدف هذه الجلسة." />
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="نوع الحفظ">
                <Select value={form.type} onChange={(e) => patch({ type: e.target.value as MemorizationType })}>
                  <option value="new">حفظ جديد</option>
                  <option value="revision">مراجعة</option>
                </Select>
              </Field>
              <Field label="جلسة موجودة في هذا اليوم">
                <Select value={form.sessionId ?? ''} onChange={(e) => loadSession(e.target.value)}>
                  <option value="">جلسة جديدة</option>
                  {sessionsForDate.map((s) => <option key={s.id} value={s.id}>{s.type === 'new' ? 'حفظ جديد' : 'مراجعة'} · {formatArNumber(s.expectedTarget)} صفحة</option>)}
                </Select>
              </Field>
            </div>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <Field label="الهدف لهذه الجلسة" hint={form.useCustomTarget ? 'هدف مخصص لهذه الجلسة فقط' : `الهدف الافتراضي: ${snapshot.settings?.defaultTarget ?? 0} صفحة`}>
                <div className="flex items-center gap-2">
                  <Input type="checkbox" checked={form.useCustomTarget} onChange={(e) => patch({ useCustomTarget: e.target.checked, target: e.target.checked ? form.target : (snapshot.settings?.defaultTarget ?? 1) })} className="w-5" aria-label="استخدام هدف مخصص" />
                  <Input type="number" min="0.1" step="0.1" value={form.target} disabled={!form.useCustomTarget} onChange={(e) => patch({ target: Number(e.target.value) })} />
                </div>
              </Field>
              <Field label="جودة التسميع">
                <Select value={form.notes.recitationQuality} onChange={(e) => patch({ notes: { ...form.notes, recitationQuality: e.target.value as SessionNotes['recitationQuality'] } })}>
                  <option value="">غير محدد</option>
                  <option value="excellent">ممتاز</option>
                  <option value="good">جيد</option>
                  <option value="acceptable">مقبول</option>
                  <option value="needs_work">يحتاج عملاً</option>
                </Select>
              </Field>
            </div>
          </Card>

          <Card className="p-6">
            <SectionTitle title="٣. أجزاء الحفظ" subtitle="أضف صفحة كاملة أو جزءاً من صفحة. يُحسب الجزء حسب عدد الآيات في صفحته." action={<div className="flex gap-2"><Button variant="outline" size="sm" onClick={() => addPortion('full_page')}><Plus size={15} /> صفحة كاملة</Button><Button variant="soft" size="sm" onClick={() => addPortion('partial')}><Plus size={15} /> جزء من صفحة</Button></div>} />
            {form.portions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-line px-4 py-10 text-center text-sm text-muted">لم تُضف أي أجزاء بعد. ابدأ بإضافة صفحة كاملة أو نطاق آيات.</div>
            ) : (
              <div className="space-y-4">
                {form.portions.map((p, index) => (
                  <div key={p.key} className="rounded-xl border border-line bg-canvas/50 p-4">
                    <div className="mb-4 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2"><Badge tone={p.kind === 'full_page' ? 'primary' : 'neutral'}>{p.kind === 'full_page' ? 'صفحة كاملة' : 'جزء من صفحة'}</Badge><span className="text-xs text-muted">الجزء {index + 1}</span></div>
                      <button className="text-danger hover:text-danger/80" onClick={() => patch({ portions: form.portions.filter((x) => x.key !== p.key) })} aria-label="حذف الجزء"><Trash2 size={17} /></button>
                    </div>
                    <div className="grid gap-3 md:grid-cols-4">
                      <Field label="السورة">
                        <Select value={p.surahId} onChange={(e) => updatePortion(p.key, { surahId: Number(e.target.value), startAyah: 1, endAyah: 1 })}>
                          {surahs().map((s) => <option key={s.id} value={s.id}>{s.nameAr}</option>)}
                        </Select>
                      </Field>
                      {p.kind === 'full_page' ? (
                        <Field label="رقم الصفحة">
                          <Input type="number" min={1} max={604} value={p.pageNumber} onChange={(e) => updatePortion(p.key, { pageNumber: Number(e.target.value) })} />
                        </Field>
                      ) : (
                        <>
                          <Field label="من آية"><Input type="number" min={1} max={getSurah(p.surahId)?.ayahCount} value={p.startAyah} onChange={(e) => updatePortion(p.key, { startAyah: Number(e.target.value) })} /></Field>
                          <Field label="إلى آية"><Input type="number" min={p.startAyah} max={getSurah(p.surahId)?.ayahCount} value={p.endAyah} onChange={(e) => updatePortion(p.key, { endAyah: Number(e.target.value) })} /></Field>
                        </>
                      )}
                      <Field label="المرجع المحدد">
                        <Input readOnly value={p.kind === 'full_page' ? `صفحة ${p.pageNumber} · آيات ${p.startAyah}–${p.endAyah}` : `آيات ${p.startAyah}–${p.endAyah}`} />
                      </Field>
                    </div>
                    <p className="mt-3 text-xs text-accent">القيمة المحسوبة: {formatArNumber(computeAmount(p.kind, p.surahId, p.startAyah, p.endAyah), 3)} صفحة مكافئة</p>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-6">
            <SectionTitle title="٤. ملاحظات الجلسة" />
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="أخطاء التسميع"><Textarea value={form.notes.recitationErrorsAr} onChange={(e) => patch({ notes: { ...form.notes, recitationErrorsAr: e.target.value } })} /></Field>
              <Field label="ملاحظات المعلم"><Textarea value={form.notes.teacherNotesAr} onChange={(e) => patch({ notes: { ...form.notes, teacherNotesAr: e.target.value } })} /></Field>
            </div>
            <Field label="نقاط تحتاج إلى مراجعة" className="mt-4"><Textarea value={form.notes.reviewPointsAr} onChange={(e) => patch({ notes: { ...form.notes, reviewPointsAr: e.target.value } })} /></Field>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="geometric-surface sticky top-24 p-6">
            <SectionTitle title="ملخص الجلسة" subtitle="راجع قبل الحفظ" />
            <dl className="space-y-3 text-sm">
              <SummaryRow label="التاريخ" value={formatArDate(form.date)} />
              <SummaryRow label="الحضور" value={ATTENDANCE_LABELS_AR[form.status]} />
              <SummaryRow label="النوع" value={form.type === 'new' ? 'حفظ جديد' : 'مراجعة'} />
              <SummaryRow label="عدد الأجزاء" value={String(form.portions.length)} />
              <SummaryRow label="الإجمالي" value={`${formatArNumber(total, 3)} صفحة`} />
              <SummaryRow label="الهدف المتوقع" value={`${formatArNumber(expectedTarget, 1)} صفحة`} />
              <SummaryRow label="نسبة الإنجاز" value={`${achievement}٪`} />
            </dl>
            <div className="my-5 h-px bg-line" />
            <div className="flex flex-wrap gap-2">
              {form.notes.recitationQuality && <Badge tone="primary">جودة: {form.notes.recitationQuality}</Badge>}
              {form.notes.teacherNotesAr && <Badge>يوجد ملاحظات معلم</Badge>}
              {form.notes.reviewPointsAr && <Badge tone="warning">نقاط مراجعة</Badge>}
            </div>
            <Button className="mt-6 w-full" size="lg" onClick={() => { const errs = validate(); if (errs.length) setErrorsAr(errs); else setSummaryOpen(true); }}><Check size={18} /> مراجعة وحفظ</Button>
            <Button variant="ghost" className="mt-2 w-full" onClick={() => setForm(initialForm(snapshot.settings?.defaultTarget ?? 1, form.date))}><RotateCcw size={16} /> تفريغ النموذج</Button>
          </Card>
        </div>
      </div>

      <Modal open={summaryOpen} onClose={() => setSummaryOpen(false)} title="تأكيد حفظ الجلسة"
        footer={<><Button variant="ghost" onClick={() => setSummaryOpen(false)}>رجوع</Button><Button onClick={() => void save()}><BookOpenCheck size={17} /> حفظ نهائي</Button></>}>
        <div className="space-y-3 text-sm">
          <SummaryRow label="التاريخ" value={formatArDate(form.date)} />
          <SummaryRow label="الحضور" value={ATTENDANCE_LABELS_AR[form.status]} />
          <SummaryRow label="النوع" value={form.type === 'new' ? 'حفظ جديد' : 'مراجعة'} />
          <SummaryRow label="الأجزاء" value={form.portions.map((p) => `${getSurah(p.surahId)?.nameAr} ${p.startAyah}–${p.endAyah}`).join('، ') || 'لا يوجد'} />
          <SummaryRow label="الإجمالي" value={`${formatArNumber(total, 3)} صفحة`} />
          <SummaryRow label="الهدف" value={`${formatArNumber(expectedTarget, 1)} صفحة`} />
          <SummaryRow label="الإنجاز" value={`${achievement}٪`} />
          {form.notes.teacherNotesAr && <SummaryRow label="ملاحظات المعلم" value={form.notes.teacherNotesAr} />}
        </div>
      </Modal>
    </div>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return <div className="flex items-start justify-between gap-4 border-b border-line/50 pb-2"><dt className="shrink-0 text-muted">{label}</dt><dd className={cn('text-start font-medium text-ink')}>{value}</dd></div>;
}
