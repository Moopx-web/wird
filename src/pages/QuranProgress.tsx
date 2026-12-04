import { useMemo, useState } from 'react';
import { CheckCircle2, CircleDashed, Compass, Search } from 'lucide-react';
import { useAppStore } from '@/state/store';
import { CURRICULUM_END_SURAH, currentPosition, curriculumProgress, pageOfPosition } from '@/shared/domain/curriculum';
import { formatArNumber } from '@/shared/utils';
import { getSurah } from '@/shared/quran/quran';
import { Badge, Card, Input, PageHeader, ProgressBar, SectionTitle, StatTile } from '@/components/ui';

export default function QuranProgress() {
  const snapshot = useAppStore((s) => s.snapshot);
  const [search, setSearch] = useState('');
  const progress = useMemo(() => curriculumProgress(snapshot.portions, snapshot.sessions), [snapshot]);
  const position = currentPosition(progress, snapshot.settings?.startingPosition ?? { surahId: 114, ayah: 1, labelAr: 'سورة الناس (1)' });
  const page = pageOfPosition(position);

  const items = progress.surahs.filter((s) => !search || s.nameAr.includes(search) || String(s.surahId).includes(search));

  return (
    <div className="space-y-7">
      <PageHeader title="مسار الحفظ" description="المنهج يسير عكسياً من سورة الناس حتى أول القرآن، ويشمل كل السور. التقدّم محسوب من الآيات المحفوظة فعلياً، ولا تُحتسب الآيات المكررة مرتين." action={<Badge tone="primary">من سورة الناس إلى أول القرآن</Badge>} />

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile label="تقدّم المنهج" value={formatArNumber(progress.percentage, 1)} suffix="٪" icon={<Compass size={20} />} />
        <StatTile label="الآيات المحفوظة" value={formatArNumber(progress.memorizedAyahs)} icon={<CheckCircle2 size={20} />} />
        <StatTile label="الآيات المتبقية" value={formatArNumber(progress.remainingAyahs)} icon={<CircleDashed size={20} />} />
        <StatTile label="الموقع التالي المتوقع" value={position.labelAr} hint={page ? `الصفحة ${page}` : ''} />
      </section>

      <Card className="geometric-surface p-6">
        <SectionTitle title="شريط الرحلة" subtitle="يمثل المسافة من بداية المنهج إلى نقطة النهاية عند أول القرآن." />
        <ProgressBar value={progress.percentage} tone="accent" label="الإنجاز الكلي" />
        <div className="mt-4 flex items-center justify-between text-xs text-muted"><span>سورة الناس · الصفحة 604</span><span>أول القرآن · الصفحة 1</span></div>
      </Card>

      <Card className="p-6">
        <SectionTitle title="السور حسب ترتيب المنهج" subtitle={`${progress.surahs.length} سورة · من 114 إلى ${CURRICULUM_END_SURAH}`} action={<div className="relative w-full max-w-xs"><Search size={16} className="absolute end-3 top-3.5 text-muted" /><Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="ابحث عن سورة…" className="pe-9" /></div>} />
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {items.map((s) => (
            <div key={s.surahId} className="rounded-xl border border-line bg-canvas/40 p-4">
              <div className="mb-3 flex items-start justify-between gap-3">
                <div>
                  <p className="font-arabic font-bold text-ink">{s.nameAr}</p>
                  <p className="mt-1 text-xs text-muted">{getSurah(s.surahId)?.englishName} · {s.ayahCount} آية</p>
                </div>
                <Badge tone={s.status === 'completed' ? 'success' : s.status === 'partial' ? 'warning' : 'neutral'}>
                  {s.status === 'completed' ? 'مكتملة' : s.status === 'partial' ? 'جزئية' : 'لم تبدأ'}
                </Badge>
              </div>
              <ProgressBar value={s.percentage} tone={s.status === 'completed' ? 'success' : 'primary'} />
              <p className="mt-2 text-xs text-muted">{s.memorizedAyahs} / {s.ayahCount} آية</p>
            </div>
          ))}
        </div>
        {items.length === 0 && <p className="py-10 text-center text-sm text-muted">لا توجد سورة مطابقة للبحث.</p>}
      </Card>
    </div>
  );
}
