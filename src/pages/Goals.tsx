import { useMemo, useState } from 'react';
import { Plus, Target, Trash2 } from 'lucide-react';
import { useAppStore } from '@/state/store';
import { goalProgress } from '@/shared/domain/statistics';
import type { GoalType } from '@/shared/types';
import { formatArNumber, now, uid } from '@/shared/utils';
import { Badge, Button, Card, Field, Input, PageHeader, ProgressBar, SectionTitle, Select } from '@/components/ui';

const GOAL_LABELS: Record<GoalType, string> = {
  weekly_memorization: 'هدف الحفظ الأسبوعي (صفحات)',
  monthly_memorization: 'هدف الحفظ الشهري (صفحات)',
  weekly_revision: 'هدف المراجعة الأسبوعي (صفحات)',
  weekly_attendance: 'هدف الحضور الأسبوعي (أيام)',
};

export default function Goals() {
  const snapshot = useAppStore((s) => s.snapshot);
  const saveGoal = useAppStore((s) => s.saveGoal);
  const removeGoal = useAppStore((s) => s.removeGoal);
  const progress = useMemo(() => goalProgress(snapshot), [snapshot]);
  const [newType, setNewType] = useState<GoalType>('weekly_memorization');
  const [newTarget, setNewTarget] = useState(5);

  return (
    <div className="space-y-7">
      <PageHeader title="الأهداف" description="أهداف أسبوعية وشهرية للمحفظ والمراجعة والحضور. التقدّم يُحسب من السجلات داخل الفترة الزمنية." action={<Badge tone="primary">{progress.length} أهداف نشطة</Badge>} />

      <div className="grid gap-4 md:grid-cols-2">
        {progress.map(({ goal, current, percentage }) => (
          <Card key={goal.id} className="p-6">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="flex items-center gap-3"><div className="rounded-xl bg-primary/15 p-3 text-accent"><Target size={20} /></div><div><h3 className="font-arabic font-bold text-ink">{GOAL_LABELS[goal.type]}</h3><p className="mt-1 text-xs text-muted">الهدف: {formatArNumber(goal.target)}</p></div></div>
              <div className="flex items-center gap-2"><Button size="sm" variant="ghost" onClick={() => void removeGoal(goal.id)}><Trash2 size={15} /></Button></div>
            </div>
            <ProgressBar value={percentage} tone={percentage >= 100 ? 'success' : 'primary'} label="التقدّم" />
            <div className="mt-4 flex items-center justify-between text-sm"><span className="text-muted">المحقق: {formatArNumber(current, 2)}</span><span className="font-bold text-ink">{percentage}٪</span></div>
            <Field label="تعديل الهدف" className="mt-5"><Input type="number" min={1} value={goal.target} onChange={(e) => void saveGoal({ ...goal, target: Number(e.target.value) })} /></Field>
          </Card>
        ))}
      </div>

      <Card className="p-6"><SectionTitle title="إضافة هدف" />
        <div className="grid gap-4 md:grid-cols-3">
          <Field label="النوع"><Select value={newType} onChange={(e) => setNewType(e.target.value as GoalType)}>{Object.entries(GOAL_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
          <Field label="القيمة المستهدفة"><Input type="number" min={1} value={newTarget} onChange={(e) => setNewTarget(Number(e.target.value))} /></Field>
          <div className="flex items-end"><Button className="w-full" onClick={() => {
            const at = now();
            void saveGoal({ id: uid(), type: newType, target: newTarget, active: true, createdAt: at, updatedAt: at });
          }}><Plus size={17} /> إضافة</Button></div>
        </div>
      </Card>
    </div>
  );
}
