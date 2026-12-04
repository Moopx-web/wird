import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, ShieldCheck, Sparkles } from 'lucide-react';
import {
  APP_NAME_AR,
  APP_VERSION_DISPLAY,
  DEVELOPER_NAME,
} from '@/shared/appInfo';
import { surahs } from '@/shared/quran/quran';
import type { AppSettings } from '@/shared/types';
import { useAppStore } from '@/state/store';
import { Button, Card, Field, Input, Select } from '@/components/ui';

type Step = 0 | 1 | 2 | 3 | 4 | 5;

const STEP_TITLES = [
  'مرحباً بك في وِرد',
  'بيانات الطالب',
  'إعدادات الحفظ',
  'تعرّف على التطبيق',
  'حماية بياناتك',
  'اكتمل الإعداد',
] as const;

export default function Onboarding() {
  const navigate = useNavigate();
  const snapshot = useAppStore((s) => s.snapshot);
  const updateProfile = useAppStore((s) => s.updateProfile);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const setMeta = useAppStore((s) => s.setMeta);
  const closeOnboarding = useAppStore((s) => s.closeOnboarding);

  const [step, setStep] = useState<Step>(0);
  const [nameAr, setNameAr] = useState(snapshot.profile?.nameAr === 'اسم الطالب' ? '' : snapshot.profile?.nameAr ?? '');
  const [centerAr, setCenterAr] = useState(snapshot.profile?.centerNameAr === 'اسم مركز التحفيظ' ? '' : snapshot.profile?.centerNameAr ?? '');
  const [target, setTarget] = useState(snapshot.settings?.defaultTarget ?? 1);
  const [startSurah, setStartSurah] = useState(snapshot.settings?.startingPosition.surahId ?? 114);
  const [memorizationType, setMemorizationType] = useState<AppSettings['defaultMemorizationType']>(
    snapshot.settings?.defaultMemorizationType ?? 'new',
  );

  async function saveStep(next: Step) {
    if (step === 1 && (nameAr.trim() || centerAr.trim())) {
      await updateProfile({ nameAr: nameAr.trim() || 'اسم الطالب', centerNameAr: centerAr.trim() || 'اسم مركز التحفيظ' });
    }
    if (step === 2 && snapshot.settings) {
      await updateSettings({
        defaultTarget: target > 0 ? target : 1,
        defaultMemorizationType: memorizationType,
        startingPosition: { surahId: startSurah, ayah: 1 },
      });
    }
    setStep(next);
  }

  async function finish() {
    await setMeta('onboardingCompleted', '1');
    closeOnboarding();
    navigate('/');
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-canvas p-4" dir="rtl">
      <Card className="w-full max-w-2xl p-7 shadow-card sm:p-9">
        <div className="mb-7 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="grid h-12 w-12 place-items-center rounded-xl border border-accent/40 bg-primary/15 font-arabic text-xl font-extrabold text-accent">و</div>
            <div>
              <p className="font-arabic text-xl font-extrabold text-ink">{APP_NAME_AR}</p>
              <p className="text-xs text-muted">الإصدار {APP_VERSION_DISPLAY}</p>
            </div>
          </div>
          <span className="text-xs text-muted">{STEP_TITLES[step]}</span>
        </div>

        <div className="min-h-[280px]">
          {step === 0 && <WelcomeStep />}
          {step === 1 && (
            <div className="space-y-4">
              <h2 className="font-arabic text-2xl font-extrabold text-ink">بيانات الطالب</h2>
              <p className="text-sm leading-7 text-muted">اختياري. يمكنك إضافته الآن أو لاحقاً من الإعدادات.</p>
              <Field label="اسم الطالب"><Input value={nameAr} onChange={(e) => setNameAr(e.target.value)} placeholder="اسم الطالب" /></Field>
              <Field label="مركز التحفيظ"><Input value={centerAr} onChange={(e) => setCenterAr(e.target.value)} placeholder="اسم مركز التحفيظ" /></Field>
            </div>
          )}
          {step === 2 && (
            <div className="space-y-4">
              <h2 className="font-arabic text-2xl font-extrabold text-ink">إعدادات الحفظ</h2>
              <p className="text-sm leading-7 text-muted">تُستخدم هذه القيم كافتراضي لكل جلسة جديدة، ويمكن تعديلها لاحقاً.</p>
              <Field label="الهدف الافتراضي (صفحات)"><Input type="number" min={0.1} step={0.1} value={target} onChange={(e) => setTarget(Number(e.target.value))} /></Field>
              <Field label="نوع الحفظ الافتراضي"><Select value={memorizationType} onChange={(e) => setMemorizationType(e.target.value as AppSettings['defaultMemorizationType'])}><option value="new">حفظ جديد</option><option value="revision">مراجعة</option></Select></Field>
              <Field label="بداية المسار"><Select value={startSurah} onChange={(e) => setStartSurah(Number(e.target.value))}>{surahs().map((s) => <option key={s.id} value={s.id}>{s.nameAr}</option>)}</Select></Field>
            </div>
          )}
          {step === 3 && (
            <div className="space-y-4">
              <h2 className="font-arabic text-2xl font-extrabold text-ink">تعرّف على وِرد</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {['تسجيل الحضور اليومي', 'جلسات الحفظ الجديد', 'سجلات المراجعة', 'الإحصائيات وتقدم المنهج'].map((item) => (
                  <div key={item} className="rounded-xl border border-line bg-canvas/40 p-4 text-sm font-medium text-ink">{item}</div>
                ))}
              </div>
            </div>
          )}
          {step === 4 && (
            <div className="space-y-4">
              <h2 className="font-arabic text-2xl font-extrabold text-ink">حماية بياناتك</h2>
              <div className="space-y-3 text-sm leading-7 text-muted">
                <p><span className="font-bold text-ink">الحفظ التلقائي:</span> كل تعديل يُحفظ مباشرة في قاعدة بيانات محلية.</p>
                <p><span className="font-bold text-ink">الخصوصية:</span> بياناتك لا تُرسل إلى أي خادم.</p>
                <p><span className="font-bold text-ink">النسخ الاحتياطي:</span> يمكنك تصدير ملف JSON واستيراده من الإعدادات.</p>
                <p><span className="font-bold text-ink">الاستعادة:</span> يمكنك استعادة بياناتك على نفس الجهاز أو نقلها إلى جهاز آخر.</p>
              </div>
            </div>
          )}
          {step === 5 && (
            <div className="space-y-5 text-center">
              <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-success/15 text-success"><Check size={32} /></div>
              <h2 className="font-arabic text-2xl font-extrabold text-ink">أصبح وِرد جاهزاً</h2>
              <p className="mx-auto max-w-md text-sm leading-7 text-muted">سيُفتح التطبيق الآن على لوحة التحكم. يمكنك إعادة فتح هذا الدليل من الإعدادات في أي وقت.</p>
              <p className="text-xs text-muted">تطوير {DEVELOPER_NAME}</p>
            </div>
          )}
        </div>

        <div className="mt-8 flex items-center justify-between gap-3 border-t border-line pt-5">
          <div className="flex gap-1.5" aria-label="مراحل الإعداد">
            {STEP_TITLES.map((title, index) => (
              <span key={title} className={`h-1.5 w-6 rounded-full ${index <= step ? 'bg-primary' : 'bg-line'}`} />
            ))}
          </div>
          <div className="flex gap-2">
            {step > 0 && step < 5 && <Button variant="ghost" onClick={() => setStep((step - 1) as Step)}>السابق</Button>}
            {step >= 1 && step <= 4 && <Button variant="ghost" onClick={() => void saveStep((step + 1) as Step)}>تخطي</Button>}
            {step < 5 ? (
              <Button onClick={() => void saveStep((step + 1) as Step)}>{step === 0 ? 'ابدأ' : 'التالي'}</Button>
            ) : (
              <Button onClick={() => void finish()}>فتح التطبيق</Button>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}

function WelcomeStep() {
  return (
    <div className="space-y-5 text-center">
      <div className="mx-auto grid h-20 w-20 place-items-center rounded-3xl border border-accent/40 bg-primary/15 font-arabic text-4xl font-extrabold text-accent">و</div>
      <div>
        <h2 className="font-arabic text-3xl font-extrabold text-ink">{APP_NAME_AR}</h2>
        <p className="mt-1 text-sm text-muted">وِرد · الإصدار {APP_VERSION_DISPLAY}</p>
      </div>
      <p className="mx-auto max-w-md text-sm leading-8 text-muted">تطبيق سطح مكتب لتنظيم الحضور والحفظ والمراجعة ومتابعة تقدّمك في حفظ القرآن الكريم، ويعمل بالكامل دون اتصال بالإنترنت.</p>
      <div className="mx-auto flex max-w-md flex-wrap justify-center gap-2 text-xs text-muted">
        <span className="flex items-center gap-1 rounded-full border border-line px-3 py-1"><ShieldCheck size={14} /> بياناتك محلية</span>
        <span className="flex items-center gap-1 rounded-full border border-line px-3 py-1"><Sparkles size={14} /> واجهة عربية</span>
      </div>
    </div>
  );
}
