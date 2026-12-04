import { ExternalLink, Globe } from 'lucide-react';
import {
  APP_NAME_AR,
  APP_VERSION_DISPLAY,
  APP_WEBSITE,
  DEVELOPER_NAME,
  DEVELOPER_WEBSITE,
  PROJECT_CREATION_DATE,
} from '@/shared/appInfo';
import { openExternalUrl } from '@/services/externalLinks';
import { Button, Card, PageHeader, SectionTitle } from '@/components/ui';

export default function About() {
  return (
    <div className="mx-auto max-w-3xl space-y-7">
      <PageHeader title="نبذة عن المطور" description="المعلومات الرسمية للتطبيق والمطور." />

      <Card className="geometric-surface p-8 text-center">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl border border-accent/40 bg-primary/15 font-arabic text-2xl font-extrabold text-accent">م</div>
        <h2 className="mt-5 font-arabic text-3xl font-extrabold text-ink">{DEVELOPER_NAME}</h2>
      </Card>

      <Card className="p-6">
        <SectionTitle title="المعلومات الرسمية" />
        <dl className="space-y-3 text-sm">
          <Row label="المطور" value={DEVELOPER_NAME} />
          <Row label="الموقع الرسمي للمطور" value={DEVELOPER_WEBSITE} />
          <Row label="الموقع الرسمي للتطبيق" value={APP_WEBSITE} />
          <Row label="تاريخ إنشاء المشروع" value={PROJECT_CREATION_DATE} />
          <Row label="الإصدار" value={APP_VERSION_DISPLAY} />
        </dl>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <Button variant="outline" onClick={() => void openExternalUrl(APP_WEBSITE)}>
            <Globe size={17} /> موقع التطبيق
          </Button>
          <Button onClick={() => void openExternalUrl(DEVELOPER_WEBSITE)}>
            <ExternalLink size={17} /> موقع المطور
          </Button>
        </div>
      </Card>

      <Card className="p-6">
        <SectionTitle title="عن التطبيق" />
        <p className="text-sm leading-8 text-muted">
          {APP_NAME_AR} تطبيق سطح مكتب يساعد طلاب تحفيظ القرآن على تنظيم الحضور والحفظ والمراجعة،
          ومتابعة تقدّم التعلّم دون اتصال بالإنترنت.
        </p>
      </Card>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line/50 pb-2">
      <dt className="text-muted">{label}</dt>
      <dd className="font-medium text-ink">{value}</dd>
    </div>
  );
}
