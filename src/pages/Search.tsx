import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, CalendarDays, Clock3, FileText, Search as SearchIcon } from 'lucide-react';
import { useAppStore } from '@/state/store';
import { surahs } from '@/shared/quran/quran';
import { formatArDate } from '@/shared/utils';
import { Card, EmptyState, Input, PageHeader, SectionTitle } from '@/components/ui';

interface Result { id: string; group: string; title: string; detail: string; to: string; }

export default function Search() {
  const snapshot = useAppStore((s) => s.snapshot);
  const [query, setQuery] = useState('');

  const results = useMemo<Result[]>(() => {
    const q = query.trim();
    if (!q) return [];
    const out: Result[] = [];
    for (const s of surahs()) {
      if (s.nameAr.includes(q) || s.englishName.toLowerCase().includes(q.toLowerCase()) || String(s.id) === q) {
        out.push({ id: `surah-${s.id}`, group: 'السور', title: s.nameAr, detail: `${s.ayahCount} آية · الصفحة ${s.pageStart} · juz ${s.juzStart}`, to: '/progress' });
      }
    }
    for (const a of snapshot.attendance) {
      if ([a.date, a.noteAr].join(' ').includes(q)) out.push({ id: `att-${a.id}`, group: 'الحضور', title: formatArDate(a.date), detail: a.noteAr || 'سجل حضور', to: '/history' });
    }
    for (const s of snapshot.sessions) {
      const notes = Object.values(s.notes).join(' ');
      if ([s.date, notes].join(' ').includes(q)) out.push({ id: `session-${s.id}`, group: 'الجلسات', title: s.type === 'new' ? 'حفظ جديد' : 'مراجعة', detail: `${formatArDate(s.date)} · ${notes.slice(0, 100)}`, to: `/daily?date=${s.date}&session=${s.id}` });
    }
    for (const p of snapshot.portions) {
      const surah = surahs().find((s) => s.id === p.surahId);
      if ([surah?.nameAr ?? '', String(p.pageNumber ?? ''), String(p.startAyah), String(p.endAyah)].join(' ').includes(q)) {
        out.push({ id: `portion-${p.id}`, group: 'الأجزاء', title: `${surah?.nameAr} (${p.startAyah}–${p.endAyah})`, detail: `${formatArDate(p.date)} · ${p.kind === 'full_page' ? `صفحة ${p.pageNumber}` : 'جزء من صفحة'}`, to: `/daily?date=${p.date}` });
      }
    }
    for (const r of snapshot.revisions) {
      const surah = surahs().find((s) => s.id === r.surahId);
      if ([surah?.nameAr ?? '', r.notesAr, r.date].join(' ').includes(q)) out.push({ id: `rev-${r.id}`, group: 'المراجعات', title: `${surah?.nameAr} (${r.startAyah}–${r.endAyah})`, detail: `${formatArDate(r.date)} · ${r.notesAr}`, to: '/revisions' });
    }
    for (const sc of snapshot.schedules) {
      const surah = surahs().find((s) => s.id === sc.surahId);
      if ([surah?.nameAr ?? '', sc.notesAr, sc.nextRevisionDate].join(' ').includes(q)) out.push({ id: `plan-${sc.id}`, group: 'خطط المراجعة', title: `${surah?.nameAr} (${sc.startAyah}–${sc.endAyah})`, detail: `الموعد: ${formatArDate(sc.nextRevisionDate)}`, to: '/revisions' });
    }
    return out.slice(0, 80);
  }, [query, snapshot]);

  const groups = [...new Set(results.map((r) => r.group))];

  return (
    <div className="space-y-7">
      <PageHeader title="البحث العام" description="ابحث في السور، السجلات اليومية، الأجزاء المحفوظة، ملاحظات الجلسات وخطط المراجعة." />
      <Card className="p-5">
        <div className="relative"><SearchIcon size={18} className="absolute end-4 top-4 text-muted" /><Input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="ابحث عن سورة، تاريخ، أو ملاحظة…" className="pe-12 py-3.5 text-base" /></div>
        <p className="mt-3 text-xs text-muted">{query ? `${results.length} نتيجة` : 'ابدأ بكتابة كلمة للبحث.'}</p>
      </Card>

      {!query ? <EmptyState title="لا يوجد بحث بعد" description="اكتب اسم سورة أو تاريخاً أو جزءاً من ملاحظة لعرض النتائج." icon={<SearchIcon size={26} />} /> :
        results.length === 0 ? <EmptyState title="لا توجد نتائج" description="جرّب كلمة أخرى أو تحقق من الإملاء." /> :
          groups.map((group) => (
            <Card key={group} className="p-6"><SectionTitle title={group} />
              <div className="space-y-2">
                {results.filter((r) => r.group === group).map((r) => (
                  <Link key={r.id} to={r.to} className="flex items-center justify-between gap-4 rounded-xl border border-line/60 bg-canvas/40 p-4 transition hover:border-accent/40">
                    <div className="flex items-start gap-3">
                      <div className="rounded-lg bg-primary/15 p-2 text-accent">{group === 'السور' ? <BookOpen size={16} /> : group === 'الحضور' ? <CalendarDays size={16} /> : group === 'خطط المراجعة' ? <Clock3 size={16} /> : <FileText size={16} />}</div>
                      <div><p className="text-sm font-bold text-ink">{r.title}</p><p className="mt-1 text-xs text-muted">{r.detail}</p></div>
                    </div>
                  </Link>
                ))}
              </div>
            </Card>
          ))}
    </div>
  );
}
