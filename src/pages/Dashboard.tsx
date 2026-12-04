import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, BookOpen, CalendarCheck, Layers3, NotebookPen, RotateCcw, TrendingUp } from 'lucide-react';
import { useAppStore } from '@/state/store';
import { computeStatistics } from '@/shared/domain/statistics';
import { currentPosition, curriculumProgress, curriculumJourneyLabel } from '@/shared/domain/curriculum';
import { ATTENDANCE_LABELS_AR } from '@/shared/domain/attendance';
import { sumPortions } from '@/shared/domain/portions';
import { formatArDate, formatArNumber, today } from '@/shared/utils';
import { Badge, Button, Card, EmptyState, PageHeader, ProgressBar, SectionTitle, StatTile } from '@/components/ui';

export default function Dashboard() {
  const snapshot = useAppStore((s) => s.snapshot);
  const date = today();
  const stats = useMemo(() => computeStatistics(snapshot, 'all', date), [snapshot, date]);
  const progress = useMemo(() => curriculumProgress(snapshot.portions, snapshot.sessions), [snapshot]);
  const position = currentPosition(progress, snapshot.settings?.startingPosition ?? { surahId: 114, ayah: 1 });
  const todayAttendance = snapshot.attendance.find((a) => a.date === date);
  const todaySessions = snapshot.sessions.filter((s) => s.date === date);
  const todayPortions = snapshot.portions.filter((p) => p.date === date);
  const newPages = sumPortions(snapshot.portions.filter((p) => snapshot.sessions.find((s) => s.id === p.sessionId)?.type === 'new'));
  const revisionPages = snapshot.revisions.reduce((sum, r) => sum + r.amountPages, 0);

  const shortcuts = [
    { to: '/daily', label: 'تسجيل الحضور والحفظ', icon: NotebookPen },
    { to: '/history', label: 'عرض سجل الحفظ', icon: Layers3 },
    { to: '/statistics', label: 'عرض الإحصائيات', icon: TrendingUp },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        title={`مرحباً، ${snapshot.profile?.nameAr || 'طالب'}`}
        description="نظرة شاملة على رحلتك في حفظ القرآن الكريم. كل الأرقام محسوبة من سجلاتك الفعلية."
        action={<Badge tone="primary">مسار الحفظ: {curriculumJourneyLabel()}</Badge>}
      />

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile label="إجمالي صفحات الحفظ" value={formatArNumber(newPages, 1)} suffix="صفحة" icon={<BookOpen size={20} />} />
        <StatTile label="إجمالي صفحات المراجعة" value={formatArNumber(revisionPages, 1)} suffix="صفحة" icon={<RotateCcw size={20} />} />
        <StatTile label="نسبة الحضور" value={formatArNumber(stats.attendance.percentage)} suffix="٪" icon={<CalendarCheck size={20} />} />
        <StatTile label="سلسلة الحفظ الحالية" value={formatArNumber(stats.streaks.memorization.current)} suffix="يوم" icon={<TrendingUp size={20} />} />
      </section>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="geometric-surface p-6 xl:col-span-2">
          <SectionTitle title="رحلتك من سورة الناس إلى أول القرآن" subtitle="تقدّمك محسوب على عدد الآيات المحفوظة داخل المنهج، مع عدم احتساب الآيات المكررة مرتين." />
          <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs text-muted">الموقع التالي المتوقع</p>
              <p className="mt-1 font-arabic text-xl font-extrabold text-ink">{position.labelAr}</p>
              <p className="mt-1 text-xs text-muted">{progress.memorizedKeys.size ? `${progress.memorizedAyahs} آية محفوظة` : 'لم يبدأ الحفظ بعد'}</p>
            </div>
            <p className="text-2xl font-extrabold text-accent">{formatArNumber(progress.percentage, 1)}٪</p>
          </div>
          <ProgressBar value={progress.percentage} label="تقدّم المنهج" tone="accent" />
          <div className="mt-5 flex items-center justify-between text-xs text-muted">
            <span>جزء عمّا · سورة الناس</span>
            <span>النهاية: أول القرآن</span>
          </div>
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-line bg-canvas/50 p-4"><p className="text-xs text-muted">السور المكتملة</p><p className="mt-1 text-lg font-bold text-ink">{progress.completedSurahs}</p></div>
            <div className="rounded-xl border border-line bg-canvas/50 p-4"><p className="text-xs text-muted">السور الجزئية</p><p className="mt-1 text-lg font-bold text-ink">{progress.partialSurahs}</p></div>
            <div className="rounded-xl border border-line bg-canvas/50 p-4"><p className="text-xs text-muted">الآيات المتبقية</p><p className="mt-1 text-lg font-bold text-ink">{formatArNumber(progress.remainingAyahs)}</p></div>
          </div>
        </Card>

        <Card className="p-6">
          <SectionTitle title="ملخص اليوم" subtitle={formatArDate(date)} />
          <div className="space-y-4">
            <div className="rounded-xl border border-line bg-canvas/50 p-4">
              <p className="text-xs text-muted">الحضور اليوم</p>
              <div className="mt-2 flex items-center justify-between gap-3">
                <span className="font-arabic font-bold text-ink">{todayAttendance ? ATTENDANCE_LABELS_AR[todayAttendance.status] : 'لم يسجّل بعد'}</span>
                {todayAttendance && <Badge tone={todayAttendance.status === 'present' ? 'success' : todayAttendance.status === 'unexcused_absence' ? 'danger' : 'warning'}>موثّق</Badge>}
              </div>
            </div>
            <div className="rounded-xl border border-line bg-canvas/50 p-4">
              <p className="text-xs text-muted">حفظ اليوم</p>
              <p className="mt-2 text-lg font-bold text-ink">{formatArNumber(sumPortions(todayPortions), 1)} صفحة</p>
              <p className="mt-1 text-xs text-muted">{todaySessions.length} جلسة مسجّلة · الهدف الافتراضي {snapshot.settings?.defaultTarget ?? 0} صفحة</p>
            </div>
            <div className="rounded-xl border border-line bg-canvas/50 p-4">
              <p className="text-xs text-muted">الدرجة الكلية</p>
              <p className="mt-2 text-lg font-bold text-ink">{formatArNumber(stats.scores.overall)} / 100</p>
              <p className="mt-1 text-xs text-muted">حفظ {formatArNumber(stats.scores.memorization)} · مراجعة {formatArNumber(stats.scores.revision)} · حضور {formatArNumber(stats.scores.attendance)}</p>
            </div>
            <Link to="/daily" className="block"><Button className="w-full"><NotebookPen size={17} /> تسجيل الحضور والحفظ</Button></Link>
          </div>
        </Card>
      </div>

      {snapshot.settings?.interface.showDashboardShortcuts !== false && <section>
        <SectionTitle title="وصول سريع" />
        <div className="grid gap-4 md:grid-cols-3">
          {shortcuts.map(({ to, label, icon: Icon }) => (
            <Link key={to} to={to} className="group">
              <Card className="flex items-center justify-between gap-4 p-5 transition group-hover:border-accent/40 group-hover:bg-surfaceAlt">
                <div className="flex items-center gap-4"><div className="rounded-xl bg-primary/15 p-3 text-accent"><Icon size={20} /></div><span className="font-arabic font-bold text-ink">{label}</span></div>
                <ArrowLeft size={18} className="text-muted transition group-hover:-translate-x-1 group-hover:text-accent" />
              </Card>
            </Link>
          ))}
        </div>
      </section>}

      {snapshot.settings?.interface.showRecentActivity !== false && <Card className="p-6">
        <SectionTitle title="آخر النشاطات" subtitle="تُحدَّث تلقائياً عند كل تغيير." />
        {stats.trend.length === 0 && snapshot.activity.length === 0 ? (
          <EmptyState title="لا توجد نشاطات بعد" description="ابدأ بتسجيل أول جلسة لتظهر هنا مؤشراتك ونشاطاتك." />
        ) : snapshot.activity.length === 0 ? (
          <EmptyState title="سجل النشاطات فارغ" description="ستظهر هنا عمليات الحفظ والمراجعة والتعديل بعد تسجيلها." />
        ) : (
          <div className="space-y-2">
            {snapshot.activity.slice(0, 6).map((a) => (
              <div key={a.id} className="flex items-center justify-between gap-4 rounded-xl border border-line/60 bg-canvas/40 px-4 py-3">
                <div><p className="text-sm font-medium text-ink">{a.actionAr}</p>{a.detailsAr && <p className="mt-1 text-xs text-muted">{a.detailsAr}</p>}</div>
                <span className="shrink-0 text-xs text-muted">{new Date(a.at).toLocaleString('ar')}</span>
              </div>
            ))}
          </div>
        )}
      </Card>}
    </div>
  );
}
