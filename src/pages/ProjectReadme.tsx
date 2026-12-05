import type { ReactNode } from 'react';
import { CalendarDays, Download, Globe, HardDrive, ShieldCheck, WifiOff } from 'lucide-react';
import {
  APP_NAME_AR,
  APP_VERSION_DISPLAY,
  APP_WEBSITE,
  DEVELOPER_NAME,
  DEVELOPER_WEBSITE,
} from '@/shared/appInfo';
import { openExternalUrl } from '@/services/externalLinks';
import { useAppStore } from '@/state/store';
import { Badge, Button, Card, PageHeader, SectionTitle } from '@/components/ui';

export default function ProjectReadme() {
  const meta = useAppStore((s) => s.snapshot.meta);
  const creationDate = meta.projectCreationDate || 'غير محدد';

  return (
    <div className="mx-auto max-w-5xl space-y-7">
      <PageHeader
        title="حول المشروع"
        description="تعريف بتطبيق وِرد، أهدافه، منصاته، وطريقة عمله."
        action={<Badge tone="primary">الإصدار {APP_VERSION_DISPLAY}</Badge>}
      />

      <Card className="geometric-surface p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-arabic text-3xl font-extrabold text-ink">{APP_NAME_AR}</h2>
            <p className="mt-1 text-sm text-muted">تطبيق إدارة حفظ القرآن الكريم</p>
          </div>
          <Badge tone="success">تطبيق سطح مكتب</Badge>
        </div>
        <p className="mt-6 text-sm leading-8 text-muted">
          وِرد تطبيق سطح مكتب عربي يعمل دون اتصال بالإنترنت، صُمم لمساعدة طلاب تحفيظ القرآن على تنظيم الحضور،
          تسجيل الحفظ الجديد والمراجعة، ومتابعة التقدّم عبر إحصائيات محسوبة من السجلات الفعلية. جميع بياناتك تُحفظ
          على جهازك فقط ولا تُرسل لأي خادم.
        </p>
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="p-6">
          <SectionTitle title="لماذا وِرد؟" />
          <p className="text-sm leading-8 text-muted">
            لتوفير أداة محلية بسيطة وموثوقة تُغني عن الجداول الورقية، وتحفظ بيانات الطالب على جهازه دون حساب أو اتصال أو خادم خارجي.
          </p>
        </Card>
        <Card className="p-6">
          <SectionTitle title="المزايا الرئيسية" />
          <ul className="space-y-2 text-sm leading-7 text-muted">
            <li>• تسجيل الحضور وتعديله بأربع حالات.</li>
            <li>• جلسات حفظ جديد ومراجعة بأجزاء متعددة.</li>
            <li>• حساب الصفحات الكاملة والجزئية بدقة.</li>
            <li>• مسار حفظ عكسي من سورة الناس إلى أول القرآن.</li>
            <li>• إحصائيات وأهداف وخطط مراجعة.</li>
            <li>• نسخ احتياطي JSON قابل للاستيراد والاستعادة.</li>
            <li>• حفظ تلقائي لكل تغييراتك.</li>
          </ul>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="p-6"><SectionTitle title="المنصات" /><p className="text-sm leading-8 text-muted">تطبيق سطح مكتب مستقل على لينكس وويندوز. لا يوجد إصدار متصفح، ولا يُطلب فتح متصفح لتشغيله.</p></Card>
        <Card className="p-6"><SectionTitle title="العمل دون إنترنت" /><p className="text-sm leading-8 text-muted">جميع الميزات الأساسية تعمل دون اتصال. لا يُستخدم الإنترنت إلا عند فتح رابط خارجي صراحةً.</p></Card>
        <Card className="p-6"><SectionTitle title="تخزين البيانات" /><p className="text-sm leading-8 text-muted">تُحفظ البيانات في قاعدة بيانات محلية داخل مجلد بيانات التطبيق الخاص بنظام التشغيل، وليس داخل مجلد التثبيت.</p></Card>
        <Card className="p-6"><SectionTitle title="النسخ الاحتياطي والاستعادة" /><p className="text-sm leading-8 text-muted">يمكنك تصدير نسخة احتياطية من الإعدادات واستيرادها لاحقاً أو على جهاز آخر. الاستبدال والدمج يتمان بعد تأكيد صريح.</p></Card>
      </div>

      <Card className="p-6">
        <SectionTitle title="معلومات المشروع" />
        <dl className="grid gap-4 text-sm sm:grid-cols-2">
          <Info icon={<CalendarDays size={17} />} label="تاريخ إنشاء المشروع" value={creationDate} />
          <Info icon={<Globe size={17} />} label="الموقع الرسمي للتطبيق" value={APP_WEBSITE} />
          <Info icon={<Badge tone="neutral">V</Badge>} label="الإصدار" value={APP_VERSION_DISPLAY} />
          <Info icon={<ShieldCheck size={17} />} label="المطور" value={DEVELOPER_NAME} />
          <Info icon={<HardDrive size={17} />} label="قاعدة البيانات" value="محلية على الجهاز" />
          <Info icon={<WifiOff size={17} />} label="الاتصال" value="يعمل دون إنترنت" />
          <Info icon={<Download size={17} />} label="النسخ الاحتياطي" value="JSON" />
        </dl>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button onClick={() => void openExternalUrl(APP_WEBSITE)}><Globe size={17} /> موقع التطبيق</Button>
          <Button variant="outline" onClick={() => void openExternalUrl(DEVELOPER_WEBSITE)}>الموقع الرسمي للمطور</Button>
        </div>
      </Card>
    </div>
  );
}

function Info({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-line bg-canvas/40 p-4">
      <span className="mt-0.5 text-accent">{icon}</span>
      <div><dt className="text-xs text-muted">{label}</dt><dd className="mt-1 font-medium text-ink">{value}</dd></div>
    </div>
  );
}
