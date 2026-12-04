import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Search, Trash2 } from 'lucide-react';
import { useAppStore } from '@/state/store';
import { ATTENDANCE_LABELS_AR } from '@/shared/domain/attendance';
import { sumPortions } from '@/shared/domain/portions';
import { getSurah } from '@/shared/quran/quran';
import type { AttendanceStatus, ISODate } from '@/shared/types';
import { addDays, formatArDate, formatArNumber, parseDate, today, toISODate } from '@/shared/utils';
import { Badge, Button, Card, ConfirmDialog, EmptyState, Field, Input, PageHeader, SectionTitle, Select } from '@/components/ui';

type FilterType = 'all' | 'new' | 'revision' | 'attendance';

interface HistoryItem {
  id: string;
  date: ISODate;
  kind: FilterType;
  sessionId: string | null;
  attendanceStatus: AttendanceStatus | null;
  titleAr: string;
  detailsAr: string;
  amount: number;
  notesAr: string[];
}

export default function History() {
  const snapshot = useAppStore((s) => s.snapshot);
  const removeSession = useAppStore((s) => s.removeSession);
  const removeRevision = useAppStore((s) => s.removeRevision);
  const removeAttendance = useAppStore((s) => s.removeAttendance);
  const logActivity = useAppStore((s) => s.logActivity);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'all' | AttendanceStatus>('all');
  const [type, setType] = useState<FilterType>('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [selectedDay, setSelectedDay] = useState<ISODate | null>(null);
  const [month, setMonth] = useState(() => today().slice(0, 7));
  const [deleteTarget, setDeleteTarget] = useState<HistoryItem | null>(null);

  const items = useMemo<HistoryItem[]>(() => {
    const attendanceByDate = new Map(snapshot.attendance.map((a) => [a.date, a]));
    const result: HistoryItem[] = [];
    for (const s of snapshot.sessions) {
      const portions = snapshot.portions.filter((p) => p.sessionId === s.id);
      const refs = portions.map((p) => `${getSurah(p.surahId)?.nameAr ?? ''} ${p.startAyah}–${p.endAyah}`).join('، ');
      const notes = [s.notes.recitationErrorsAr, s.notes.teacherNotesAr, s.notes.reviewPointsAr].filter(Boolean);
      result.push({
        id: s.id, date: s.date, kind: s.type, sessionId: s.id,
        attendanceStatus: attendanceByDate.get(s.date)?.status ?? null,
        titleAr: s.type === 'new' ? 'جلسة حفظ جديد' : 'جلسة مراجعة',
        detailsAr: refs || 'لا توجد أجزاء مسجّلة',
        amount: sumPortions(portions), notesAr: notes,
      });
    }
    for (const r of snapshot.revisions) {
      result.push({
        id: r.id, date: r.date, kind: 'revision', sessionId: null,
        attendanceStatus: attendanceByDate.get(r.date)?.status ?? null,
        titleAr: 'سجل مراجعة', detailsAr: `${getSurah(r.surahId)?.nameAr ?? ''} ${r.startAyah}–${r.endAyah}`,
        amount: r.amountPages, notesAr: r.notesAr ? [r.notesAr] : [],
      });
    }
    for (const a of snapshot.attendance) {
      if (snapshot.sessions.some((s) => s.date === a.date)) continue;
      result.push({
        id: a.id, date: a.date, kind: 'attendance', sessionId: null,
        attendanceStatus: a.status, titleAr: ATTENDANCE_LABELS_AR[a.status],
        detailsAr: a.noteAr || 'سجل حضور فقط', amount: 0, notesAr: a.noteAr ? [a.noteAr] : [],
      });
    }
    return result.sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  }, [snapshot]);

  const filtered = items.filter((item) => {
    if (selectedDay && item.date !== selectedDay) return false;
    if (from && item.date < from) return false;
    if (to && item.date > to) return false;
    if (status !== 'all' && item.attendanceStatus !== status) return false;
    if (type !== 'all' && item.kind !== type) return false;
    if (search) {
      const haystack = [item.titleAr, item.detailsAr, ...item.notesAr, item.date].join(' ');
      if (!haystack.includes(search)) return false;
    }
    return true;
  });

  const monthDays = useMemo(() => {
    const first = new Date(`${month}-01T00:00:00`);
    const year = first.getFullYear();
    const monthIndex = first.getMonth();
    const start = new Date(year, monthIndex, 1);
    start.setDate(start.getDate() - ((start.getDay() + 1) % 7));
    return Array.from({ length: 42 }, (_, i) => addDays(toISODate(start), i));
  }, [month]);

  const dayKinds = useMemo(() => {
    const map = new Map<ISODate, Set<string>>();
    for (const item of items) {
      const set = map.get(item.date) ?? new Set<string>();
      set.add(item.kind);
      set.add(item.attendanceStatus ?? 'none');
      map.set(item.date, set);
    }
    return map;
  }, [items]);

  function shiftMonth(delta: number) {
    const [y, m] = month.split('-').map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    if (deleteTarget.kind === 'attendance') await removeAttendance(deleteTarget.id);
    else if (deleteTarget.kind === 'revision') await removeRevision(deleteTarget.id);
    else await removeSession(deleteTarget.id);
    await logActivity('تم حذف سجل', 'history', deleteTarget.id, `${deleteTarget.titleAr} · ${deleteTarget.date}`);
  }

  return (
    <div className="space-y-7">
      <PageHeader title="السجل اليومي" description="استعرض كل جلساتك وسجلات الحضور والمراجعة، وابحث أو صفِ حسب التاريخ والنوع. بعد أي تعديل تُعاد حساب الإحصائيات تلقائياً." />

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="p-6 xl:col-span-1">
          <SectionTitle title="التقويم" action={<div className="flex gap-2"><Button size="sm" variant="ghost" onClick={() => shiftMonth(-1)}>السابق</Button><Button size="sm" variant="ghost" onClick={() => shiftMonth(1)}>التالي</Button></div>} />
          <p className="mb-4 text-sm font-medium text-accent">{new Intl.DateTimeFormat('ar', { month: 'long', year: 'numeric' }).format(parseDate(`${month}-01`))}</p>
          <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted">
            {['سبت', 'أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة'].map((d) => <span key={d} className="pb-2">{d}</span>)}
            {monthDays.map((d) => {
              const kinds = dayKinds.get(d);
              const inMonth = d.startsWith(month);
              return (
                <button key={d} onClick={() => setSelectedDay(selectedDay === d ? null : d)}
                  className={`relative aspect-square rounded-lg text-xs transition ${inMonth ? 'text-ink' : 'text-muted/40'} ${selectedDay === d ? 'bg-primary ring-1 ring-accent' : 'hover:bg-accent/10'}`}>
                  {Number(d.slice(-2))}
                  {kinds && <span className="absolute bottom-1 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-accent" />}
                </button>
              );
            })}
          </div>
          {selectedDay && <Button variant="ghost" size="sm" className="mt-4 w-full" onClick={() => setSelectedDay(null)}>إلغاء تحديد اليوم</Button>}
        </Card>

        <div className="space-y-6 xl:col-span-2">
          <Card className="p-5">
            <SectionTitle title="تصفية السجل" />
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              <Field label="بحث"><div className="relative"><Search size={16} className="absolute end-3 top-3.5 text-muted" /><Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="سورة، ملاحظة، تاريخ…" className="pe-9" /></div></Field>
              <Field label="من تاريخ"><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
              <Field label="إلى تاريخ"><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
              <Field label="الحضور"><Select value={status} onChange={(e) => setStatus(e.target.value as typeof status)}><option value="all">كل الحالات</option>{Object.entries(ATTENDANCE_LABELS_AR).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
              <Field label="النوع"><Select value={type} onChange={(e) => setType(e.target.value as FilterType)}><option value="all">كل الأنواع</option><option value="new">حفظ جديد</option><option value="revision">مراجعة</option><option value="attendance">حضور فقط</option></Select></Field>
            </div>
          </Card>

          {filtered.length === 0 ? (
            <EmptyState title="لا توجد سجلات مطابقة" description="غيّر عوامل التصفية أو سجّل جلسة جديدة." action={<Link to="/daily"><Button>تسجيل جلسة</Button></Link>} />
          ) : (
            <div className="space-y-3">
              {filtered.map((item) => (
                <Card key={`${item.kind}-${item.id}`} className="p-5">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={item.kind === 'new' ? 'primary' : item.kind === 'revision' ? 'success' : 'neutral'}>{item.titleAr}</Badge>
                      {item.attendanceStatus && <Badge tone={item.attendanceStatus === 'present' ? 'success' : item.attendanceStatus === 'unexcused_absence' ? 'danger' : 'warning'}>{ATTENDANCE_LABELS_AR[item.attendanceStatus]}</Badge>}
                      <span className="text-xs text-muted">{formatArDate(item.date)}</span>
                    </div>
                    <div className="flex gap-1">
                      {item.kind !== 'attendance' && <Link to={`/daily?date=${item.date}${item.sessionId ? `&session=${item.sessionId}` : ''}`}><Button variant="ghost" size="sm"><Pencil size={15} /> تعديل</Button></Link>}
                      <Button variant="danger" size="sm" onClick={() => setDeleteTarget(item)}><Trash2 size={15} /> حذف</Button>
                    </div>
                  </div>
                  <p className="mt-3 text-sm text-ink">{item.detailsAr}</p>
                  <p className="mt-2 text-xs text-muted">{formatArNumber(item.amount, 3)} صفحة مكافئة</p>
                  {item.notesAr.length > 0 && <div className="mt-3 rounded-lg bg-canvas/60 p-3 text-xs leading-6 text-muted">{item.notesAr.join(' · ')}</div>}
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} onConfirm={() => void confirmDelete()}
        title="تأكيد حذف السجل" message={`سيتم حذف «${deleteTarget?.titleAr ?? ''}» بتاريخ ${deleteTarget ? formatArDate(deleteTarget.date) : ''} نهائياً، مع إعادة حساب الإحصائيات.`} confirmLabel="حذف نهائي" />
    </div>
  );
}
