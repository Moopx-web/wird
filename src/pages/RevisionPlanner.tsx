import { useMemo, useState } from 'react';
import { CalendarClock, Check, Clock3, Trash2 } from 'lucide-react';
import { useAppStore } from '@/state/store';
import { computeAmount } from '@/shared/domain/portions';
import { getSurah } from '@/shared/quran/quran';
import type { Priority, RevisionRecord, RevisionSchedule } from '@/shared/types';
import { addDays, formatArDate, formatArNumber, now, today, uid } from '@/shared/utils';
import { Badge, Button, Card, ConfirmDialog, EmptyState, Field, Input, Modal, PageHeader, SectionTitle, Select, Textarea } from '@/components/ui';

const PRIORITY_LABELS: Record<Priority, string> = { low: 'منخفضة', medium: 'متوسطة', high: 'عالية' };

export default function RevisionPlanner() {
  const snapshot = useAppStore((s) => s.snapshot);
  const saveSchedule = useAppStore((s) => s.saveSchedule);
  const removeSchedule = useAppStore((s) => s.removeSchedule);
  const saveRevision = useAppStore((s) => s.saveRevision);
  const logActivity = useAppStore((s) => s.logActivity);

  const memorized = useMemo(() => {
    const ids = new Set(snapshot.sessions.filter((s) => s.type === 'new').map((s) => s.id));
    return snapshot.portions.filter((p) => ids.has(p.sessionId));
  }, [snapshot]);

  const [portionId, setPortionId] = useState('');
  const [nextDate, setNextDate] = useState(() => addDays(today(), 3));
  const [priority, setPriority] = useState<Priority>('medium');
  const [notesAr, setNotesAr] = useState('');
  const [recording, setRecording] = useState<RevisionSchedule | null>(null);
  const [quality, setQuality] = useState<RevisionRecord['quality']>('good');
  const [revisionNotesAr, setRevisionNotesAr] = useState('');
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const upcoming = [...snapshot.schedules].sort((a, b) => a.nextRevisionDate.localeCompare(b.nextRevisionDate));

  async function createPlan() {
    const portion = memorized.find((p) => p.id === portionId);
    if (!portion) return;
    const at = now();
    await saveSchedule({
      id: uid(), sourcePortionId: portion.id, surahId: portion.surahId,
      startAyah: portion.startAyah, endAyah: portion.endAyah, nextRevisionDate: nextDate,
      priority, status: 'pending', notesAr, revisionRecordIds: [], createdAt: at, updatedAt: at,
    });
    await logActivity('تمت إضافة مراجعة مخططة', 'schedule', portion.id, `${getSurah(portion.surahId)?.nameAr} · ${nextDate}`);
    setPortionId('');
    setNotesAr('');
  }

  async function recordRevision() {
    if (!recording) return;
    const at = now();
    const record: RevisionRecord = {
      id: uid(), date: today(), type: 'revision', surahId: recording.surahId,
      startAyah: recording.startAyah, endAyah: recording.endAyah,
      amountPages: (() => {
        const source = snapshot.portions.find((p) => p.id === recording.sourcePortionId);
        return source ? computeAmount(source.kind, source.surahId, source.startAyah, source.endAyah)
          : computeAmount('partial', recording.surahId, recording.startAyah, recording.endAyah);
      })(),
      editionId: snapshot.settings?.quranEditionId ?? 'uthmani-madinah',
      scheduleId: recording.id, quality, notesAr: revisionNotesAr, createdAt: at, updatedAt: at,
    };
    await saveRevision(record);
    await saveSchedule({ ...recording, status: 'done', revisionRecordIds: [...recording.revisionRecordIds, record.id], updatedAt: at });
    await logActivity('تم تسجيل مراجعة مخططة', 'revision', record.id, `${getSurah(record.surahId)?.nameAr}`);
    setRecording(null);
    setRevisionNotesAr('');
  }

  return (
    <div className="space-y-7">
      <PageHeader title="خطة المراجعة" description="اختر أجزاءً سبق حفظها، حدد موعد المراجعة التالية والأولوية، وتابع سجل المراجعات لكل خطة." />

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="p-6 xl:col-span-1">
          <SectionTitle title="إضافة مراجعة مخططة" />
          <div className="space-y-4">
            <Field label="الجزء المحفوظ">
              <Select value={portionId} onChange={(e) => setPortionId(e.target.value)}>
                <option value="">اختر جزءاً…</option>
                {memorized.map((p) => <option key={p.id} value={p.id}>{getSurah(p.surahId)?.nameAr} · {p.startAyah}–{p.endAyah} · {formatArNumber(p.amountPages, 2)} ص</option>)}
              </Select>
            </Field>
            <Field label="الموعد التالي"><Input type="date" value={nextDate} onChange={(e) => setNextDate(e.target.value)} /></Field>
            <Field label="الأولوية"><Select value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>{Object.entries(PRIORITY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
            <Field label="ملاحظات"><Textarea value={notesAr} onChange={(e) => setNotesAr(e.target.value)} /></Field>
            <Button className="w-full" onClick={() => void createPlan()} disabled={!portionId}><CalendarClock size={17} /> إضافة للخطة</Button>
          </div>
        </Card>

        <div className="space-y-4 xl:col-span-2">
          <Card className="p-6">
            <SectionTitle title="المراجعات القادمة" subtitle={`${upcoming.length} خطة مسجلة`} />
            {upcoming.length === 0 ? <EmptyState title="لا توجد خطط مراجعة" description="اختر جزءاً محفوظاً وأضف موعد مراجعة له." /> : (
              <div className="space-y-3">
                {upcoming.map((schedule) => {
                  const overdue = schedule.status === 'pending' && schedule.nextRevisionDate < today();
                  return (
                    <div key={schedule.id} className="rounded-xl border border-line bg-canvas/40 p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="font-arabic font-bold text-ink">{getSurah(schedule.surahId)?.nameAr} ({schedule.startAyah}–{schedule.endAyah})</p>
                          <p className="mt-1 text-xs text-muted">{formatArDate(schedule.nextRevisionDate)} · أولوية {PRIORITY_LABELS[schedule.priority]}</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Badge tone={overdue ? 'danger' : schedule.status === 'done' ? 'success' : 'primary'}>{overdue ? 'متأخرة' : schedule.status === 'done' ? 'منجزة' : 'مجدولة'}</Badge>
                          <Button size="sm" variant="outline" onClick={() => setRecording(schedule)}><Check size={15} /> تسجيل مراجعة</Button>
                          <Button size="sm" variant="ghost" onClick={() => void saveSchedule({ ...schedule, nextRevisionDate: addDays(today(), 7), status: 'pending', updatedAt: now() })}><Clock3 size={15} /> تأجيل أسبوع</Button>
                          <Button size="sm" variant="danger" onClick={() => setDeleteId(schedule.id)}><Trash2 size={15} /></Button>
                        </div>
                      </div>
                      {schedule.notesAr && <p className="mt-3 text-xs text-muted">{schedule.notesAr}</p>}
                      {schedule.revisionRecordIds.length > 0 && <p className="mt-2 text-xs text-success">تمت مراجعتها {schedule.revisionRecordIds.length} مرة</p>}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      </div>

      <Modal open={Boolean(recording)} onClose={() => setRecording(null)} title="تسجيل المراجعة" footer={<><Button variant="ghost" onClick={() => setRecording(null)}>إلغاء</Button><Button onClick={() => void recordRevision()}>حفظ المراجعة</Button></>}>
        <p className="text-sm text-muted">{recording && `${getSurah(recording.surahId)?.nameAr} (${recording.startAyah}–${recording.endAyah})`}</p>
        <Field label="الجودة"><Select value={quality} onChange={(e) => setQuality(e.target.value as RevisionRecord['quality'])}><option value="">غير محدد</option><option value="excellent">ممتازة</option><option value="good">جيدة</option><option value="acceptable">مقبولة</option><option value="needs_work">تحتاج عملاً</option></Select></Field>
        <Field label="ملاحظات"><Textarea value={revisionNotesAr} onChange={(e) => setRevisionNotesAr(e.target.value)} /></Field>
      </Modal>

      <ConfirmDialog open={Boolean(deleteId)} onClose={() => setDeleteId(null)} onConfirm={() => deleteId && void removeSchedule(deleteId)} title="حذف خطة المراجعة" message="سيتم حذف الخطة فقط، وتبقى سجلات المراجعة المسجّلة محفوظة." confirmLabel="حذف" />
    </div>
  );
}
