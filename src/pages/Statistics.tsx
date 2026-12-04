import { useMemo, useState } from 'react';
import { Activity, BarChart3, CalendarCheck, Percent, RotateCcw } from 'lucide-react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useAppStore, validateWeights } from '@/state/store';
import { ATTENDANCE_LABELS_AR } from '@/shared/domain/attendance';
import { computeStatistics, type TimeFilter } from '@/shared/domain/statistics';
import { formatArNumber, today } from '@/shared/utils';
import type { AppSettings } from '@/shared/types';
import { Badge, Button, Card, Field, Input, PageHeader, ProgressBar, SectionTitle, StatTile, Tabs } from '@/components/ui';

const FILTERS: Array<{ value: TimeFilter; label: string }> = [
  { value: '7d', label: 'آخر ٧ أيام' },
  { value: '30d', label: 'آخر ٣٠ يوماً' },
  { value: '90d', label: 'آخر ٩٠ يوماً' },
  { value: 'year', label: 'هذا العام' },
  { value: 'all', label: 'كل الوقت' },
  { value: 'custom', label: 'مخصص' },
];

export default function Statistics() {
  const snapshot = useAppStore((s) => s.snapshot);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const [filter, setFilter] = useState<TimeFilter>('30d');
  const [custom, setCustom] = useState({ from: today(), to: today() });
  const [weights, setWeights] = useState(() => ({
    memorizationWeight: snapshot.settings?.performance.memorizationWeight ?? 30,
    revisionWeight: snapshot.settings?.performance.revisionWeight ?? 20,
    attendanceWeight: snapshot.settings?.performance.attendanceWeight ?? 50,
  }));
  const [weightErrorAr, setWeightErrorAr] = useState('');

  const stats = useMemo(() => computeStatistics(snapshot, filter, today(), custom), [snapshot, filter, custom]);
  const scoreData = [
    { name: 'الحفظ', value: stats.scores.memorization, color: '#2F8F6B' },
    { name: 'المراجعة', value: stats.scores.revision, color: '#D8B978' },
    { name: 'الحضور', value: stats.scores.attendance, color: '#72C79B' },
  ];

  async function saveWeights() {
    if (!snapshot.settings) return;
    const candidate: AppSettings = {
      ...snapshot.settings,
      performance: { ...snapshot.settings.performance, ...weights },
    };
    const errors = validateWeights(candidate);
    if (errors.length) { setWeightErrorAr(errors.join('، ')); return; }
    setWeightErrorAr('');
    await updateSettings({ performance: candidate.performance });
  }

  return (
    <div className="space-y-7">
      <PageHeader title="الإحصائيات" description="تحليلات مبنية على سجلاتك فقط. يمكنك تغيير الأوزان ونظام تقييم الحضور من هنا أو من الإعدادات." action={<Badge tone="primary">الدرجة الكلية: {formatArNumber(stats.scores.overall)} / 100</Badge>} />

      <Tabs items={FILTERS} value={filter} onChange={setFilter} />
      {filter === 'custom' && (
        <Card className="grid gap-4 p-5 md:grid-cols-2">
          <Field label="من"><Input type="date" value={custom.from} onChange={(e) => setCustom({ ...custom, from: e.target.value })} /></Field>
          <Field label="إلى"><Input type="date" value={custom.to} onChange={(e) => setCustom({ ...custom, to: e.target.value })} /></Field>
        </Card>
      )}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile label="صفحات الحفظ الجديد" value={formatArNumber(stats.memorization.pages, 1)} suffix="صفحة" icon={<Activity size={20} />} />
        <StatTile label="صفحات المراجعة" value={formatArNumber(stats.revision.pages, 1)} suffix="صفحة" icon={<RotateCcw size={20} />} />
        <StatTile label="نسبة الحضور" value={formatArNumber(stats.attendance.percentage)} suffix="٪" icon={<CalendarCheck size={20} />} />
        <StatTile label="معدل تحقيق الهدف" value={formatArNumber(stats.memorization.achievementRate)} suffix="٪" icon={<Percent size={20} />} />
      </section>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="p-6 xl:col-span-2">
          <SectionTitle title="اتجاه الحفظ والمراجعة" subtitle="القيم محسوبة يومياً من الأجزاء المسجّلة." />
          <div className="h-72" dir="rtl">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={[...stats.trend].reverse()} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="memFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#2F8F6B" stopOpacity={0.6} /><stop offset="100%" stopColor="#2F8F6B" stopOpacity={0} /></linearGradient>
                  <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#D8B978" stopOpacity={0.45} /><stop offset="100%" stopColor="#D8B978" stopOpacity={0} /></linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#2C4A40" vertical={false} />
                <XAxis dataKey="date" tick={{ fill: '#A8B8B0', fontSize: 11 }} tickFormatter={(v: string) => v.slice(5)} reversed />
                <YAxis tick={{ fill: '#A8B8B0', fontSize: 11 }} />
                <Tooltip contentStyle={{ background: '#152B24', border: '1px solid #2C4A40', color: '#F6F1E7' }} labelFormatter={(v) => v} />
                <Area type="monotone" dataKey="memorization" name="حفظ" stroke="#D8B978" fill="url(#memFill)" strokeWidth={2} />
                <Area type="monotone" dataKey="revision" name="مراجعة" stroke="#2F8F6B" fill="url(#revFill)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-6">
          <SectionTitle title="توزيع الدرجة" />
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={scoreData} dataKey="value" nameKey="name" innerRadius={50} outerRadius={78} paddingAngle={3}>
                  {scoreData.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
                </Pie>
                <Tooltip contentStyle={{ background: '#152B24', border: '1px solid #2C4A40', color: '#F6F1E7' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-2 text-sm">
            {scoreData.map((s) => <div key={s.name} className="flex items-center justify-between"><span className="flex items-center gap-2 text-muted"><span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />{s.name}</span><span className="font-bold text-ink">{formatArNumber(s.value)}</span></div>)}
          </div>
        </Card>
      </div>

      <Card className="p-6">
        <SectionTitle title="اتجاه الحضور" subtitle="نقاط الحضور حسب القواعد المعدة في الإعدادات." />
        <div className="h-64" dir="rtl">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={[...stats.trend].reverse()} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#2C4A40" vertical={false} />
              <XAxis dataKey="date" tick={{ fill: '#A8B8B0', fontSize: 11 }} tickFormatter={(v: string) => v.slice(5)} reversed />
              <YAxis domain={[0, 100]} tick={{ fill: '#A8B8B0', fontSize: 11 }} />
              <Tooltip contentStyle={{ background: '#152B24', border: '1px solid #2C4A40', color: '#F6F1E7' }} />
              <Bar dataKey="attendance" name="الحضور" fill="#2F8F6B" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <SectionTitle title="تفاصيل الحفظ" />
          <div className="space-y-4 text-sm">
            <DetailRow label="إجمالي الصفحات" value={formatArNumber(stats.memorization.pages, 2)} />
            <DetailRow label="صفحات كاملة" value={formatArNumber(stats.memorization.fullPages)} />
            <DetailRow label="صفحات مكافئة لأجزاء" value={formatArNumber(stats.memorization.partialPagesEquivalent, 2)} />
            <DetailRow label="عدد الأجزاء" value={formatArNumber(stats.memorization.portions)} />
            <DetailRow label="الجلسات المكتملة" value={formatArNumber(stats.memorization.sessions)} />
            <DetailRow label="الجلسات المحققة للهدف" value={formatArNumber(stats.memorization.targetMetSessions)} />
            <ProgressBar value={stats.memorization.curriculumPercentage} label="تقدم المنهج" tone="accent" />
          </div>
        </Card>
        <Card className="p-6">
          <SectionTitle title="تفاصيل المراجعة والحضور" />
          <div className="space-y-4 text-sm">
            <DetailRow label="صفحات المراجعة" value={formatArNumber(stats.revision.pages, 2)} />
            <DetailRow label="سجلات المراجعة" value={formatArNumber(stats.revision.records)} />
            <DetailRow label="انتظام المراجعة" value={`${formatArNumber(stats.revision.consistency)}٪`} />
            {Object.entries(ATTENDANCE_LABELS_AR).map(([key, label]) => (
              <DetailRow key={key} label={label} value={formatArNumber(stats.attendance[key as keyof typeof stats.attendance] as number)} />
            ))}
            <ProgressBar value={stats.attendance.percentage} label="نسبة الحضور" tone="success" />
          </div>
        </Card>
      </div>

      <Card className="p-6">
        <SectionTitle title="أوزان الدرجة" subtitle="يجب أن مجموع الأوزان 100٪. التغيير لا يعدّل السجلات، بل طريقة حساب الدرجة فقط." />
        <div className="grid gap-4 md:grid-cols-3">
          <Field label="وزن الحفظ٪"><Input type="number" min={0} max={100} value={weights.memorizationWeight} onChange={(e) => setWeights({ ...weights, memorizationWeight: Number(e.target.value) })} /></Field>
          <Field label="وزن المراجعة٪"><Input type="number" min={0} max={100} value={weights.revisionWeight} onChange={(e) => setWeights({ ...weights, revisionWeight: Number(e.target.value) })} /></Field>
          <Field label="وزن الحضور٪"><Input type="number" min={0} max={100} value={weights.attendanceWeight} onChange={(e) => setWeights({ ...weights, attendanceWeight: Number(e.target.value) })} /></Field>
        </div>
        <p className="mt-3 text-xs text-muted">المجموع الحالي: {weights.memorizationWeight + weights.revisionWeight + weights.attendanceWeight}٪</p>
        {weightErrorAr && <p className="mt-2 text-sm text-danger" role="alert">{weightErrorAr}</p>}
        <Button className="mt-4" onClick={() => void saveWeights()}><BarChart3 size={17} /> حفظ الأوزان</Button>
      </Card>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return <div className="flex items-center justify-between gap-4 border-b border-line/50 pb-2"><span className="text-muted">{label}</span><span className="font-bold text-ink">{value}</span></div>;
}
