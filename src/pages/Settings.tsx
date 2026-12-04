import { useRef, useState } from 'react';
import { Download, FileJson, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { useAppStore, validateWeights } from '@/state/store';
import { requestNotificationPermission } from '@/state/reminders';
import { backupFilename, serializeBackup, validateBackup } from '@/shared/domain/backup';
import { editions, surahs } from '@/shared/quran/quran';
import { ATTENDANCE_LABELS_AR, ATTENDANCE_STATUSES } from '@/shared/domain/attendance';
import type { AppSettings, BackupFile, InterfaceSettings, Reminder, ReminderType } from '@/shared/types';
import { formatArDate, now, uid } from '@/shared/utils';
import { Badge, Button, Card, ConfirmDialog, Field, Input, Modal, PageHeader, SectionTitle, Select, Tabs, Textarea } from '@/components/ui';

type Section = 'general' | 'performance' | 'attendance' | 'interface' | 'reminders' | 'data';

export default function Settings() {
  const snapshot = useAppStore((s) => s.snapshot);
  const { updateProfile, updateSettings, importBackup, clearAll, saveReminder, removeReminder, openOnboarding, setMeta } = useAppStore();
  const [section, setSection] = useState<Section>('general');
  const [messageAr, setMessageAr] = useState('');
  const [errorAr, setErrorAr] = useState('');
  const [confirmReplace, setConfirmReplace] = useState<BackupFile | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [reminderType, setReminderType] = useState<ReminderType>('memorization');
  const [reminderTime, setReminderTime] = useState('20:00');
  const [reminderNote, setReminderNote] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const settings = snapshot.settings;
  const profile = snapshot.profile;

  if (!settings || !profile) return null;

  function patchSettings(patch: Partial<AppSettings>) { void updateSettings(patch); }
  function patchInterface(patch: Partial<InterfaceSettings>) {
    patchSettings({ interface: { ...settings!.interface, ...patch } });
  }

  function exportNow() {
    const backup = useAppStore.getState().exportBackup();
    const blob = new Blob([serializeBackup(backup)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = backupFilename();
    a.click();
    URL.revokeObjectURL(url);
    void useAppStore.getState().markBackupExported();
    setMessageAr(`تم تصدير النسخة الاحتياطية: ${backupFilename()}`);
  }

  async function handleFile(file: File) {
    try {
      const parsed = JSON.parse(await file.text()) as unknown;
      const validation = validateBackup(parsed);
      if (!validation.ok) { setErrorAr(validation.errorsAr.join('، ')); return; }
      setErrorAr('');
      setConfirmReplace(parsed as BackupFile);
    } catch {
      setErrorAr('تعذر قراءة الملف؛ تأكد أنه ملف نسخة احتياطية صالح.');
    }
  }

  async function doImport(mode: 'replace' | 'merge') {
    if (!confirmReplace) return;
    try {
      await importBackup(confirmReplace, mode);
      setConfirmReplace(null);
      setMessageAr(mode === 'replace' ? 'تمت استعادة النسخة الاحتياطية كاملة.' : 'تم دمج السجلات الجديدة مع بياناتك الحالية.');
    } catch (error) {
      setErrorAr(error instanceof Error ? error.message : String(error));
    }
  }

  const weightErrors = validateWeights(settings);
  const lastBackup = snapshot.meta.lastBackupAt;

  return (
    <div className="space-y-7">
      <PageHeader title="الإعدادات" description="اضبط بيانات الطالب، أهداف الحفظ، قواعد التقييم، الواجهة، وإدارة البيانات. كل تغيير يُحفظ تلقائياً على الجهاز." />

      <Tabs value={section} onChange={setSection} items={[
        { value: 'general', label: 'عام' },
        { value: 'performance', label: 'الأداء والتقييم' },
        { value: 'attendance', label: 'الحضور' },
        { value: 'interface', label: 'الواجهة' },
        { value: 'reminders', label: 'التذكيرات' },
        { value: 'data', label: 'البيانات والنسخ' },
      ]} />

      {messageAr && <div className="rounded-xl border border-success/40 bg-success/10 p-4 text-sm text-success" role="status">{messageAr}</div>}
      {errorAr && <div className="rounded-xl border border-danger/40 bg-danger/10 p-4 text-sm text-danger" role="alert">{errorAr}</div>}

      {section === 'general' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="p-6"><SectionTitle title="البيانات الأساسية" />
            <div className="space-y-4">
              <Field label="اسم الطالب"><Input value={profile.nameAr} onChange={(e) => void updateProfile({ nameAr: e.target.value })} /></Field>
              <Field label="اسم مركز التحفيظ"><Input value={profile.centerNameAr} onChange={(e) => void updateProfile({ centerNameAr: e.target.value })} /></Field>
              <Field label="ملاحظات"><Textarea value={profile.notesAr} onChange={(e) => void updateProfile({ notesAr: e.target.value })} /></Field>
            </div>
          </Card>
          <Card className="p-6"><SectionTitle title="الحفظ الافتراضي" />
            <div className="space-y-4">
              <Field label="الهدف الافتراضي (صفحات)"><Input type="number" min={0.1} step={0.1} value={settings.defaultTarget} onChange={(e) => patchSettings({ defaultTarget: Number(e.target.value) })} /></Field>
              <Field label="نوع الحفظ الافتراضي"><Select value={settings.defaultMemorizationType} onChange={(e) => patchSettings({ defaultMemorizationType: e.target.value as AppSettings['defaultMemorizationType'] })}><option value="new">حفظ جديد</option><option value="revision">مراجعة</option></Select></Field>
              <Field label="إصدار مصحف الصفحات"><Select value={settings.quranEditionId} onChange={(e) => patchSettings({ quranEditionId: e.target.value })}>{editions().map((ed) => <option key={ed.id} value={ed.id}>{ed.nameAr}</option>)}</Select></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="بداية المنهج: السورة"><Select value={settings.startingPosition.surahId} onChange={(e) => patchSettings({ startingPosition: { ...settings.startingPosition, surahId: Number(e.target.value), ayah: 1 } })}>{surahs().map((s) => <option key={s.id} value={s.id}>{s.nameAr}</option>)}</Select></Field>
                <Field label="الآية"><Input type="number" min={1} value={settings.startingPosition.ayah} onChange={(e) => patchSettings({ startingPosition: { ...settings.startingPosition, ayah: Number(e.target.value) } })} /></Field>
              </div>
              <p className="text-xs text-muted">المنهج يسير عكسياً من سورة الناس حتى أول القرآن ويشمل جميع السور.</p>
            </div>
          </Card>
          <Card className="p-6 lg:col-span-2"><SectionTitle title="تجربة البداية ومعلومات المشروع" />
            <div className="grid gap-4 md:grid-cols-3">
              <Field label="تاريخ إنشاء المشروع"><Input type="date" value={snapshot.meta.projectCreationDate ?? ''} onChange={(e) => void setMeta('projectCreationDate', e.target.value)} /></Field>
              <Field label="حالة التاريخ"><Select value={snapshot.meta.projectCreationDateConfirmed === 'true' ? 'confirmed' : 'unconfirmed'} onChange={(e) => void setMeta('projectCreationDateConfirmed', e.target.value === 'confirmed' ? 'true' : 'false')}><option value="unconfirmed">غير مؤكد</option><option value="confirmed">مؤكد</option></Select></Field>
              <div className="flex items-end"><Button variant="outline" className="w-full" onClick={openOnboarding}>إعادة فتح دليل الإعداد</Button></div>
            </div>
            <p className="mt-3 text-xs text-muted">تاريخ الإنشاء الرسمي هو 4 ديسمبر 2026. لا يزال قابلاً للتعديل يدوياً في بيانات التطبيق.</p>
          </Card>
        </div>
      )}

      {section === 'performance' && (
        <Card className="p-6"><SectionTitle title="الأوزان والتقييم" subtitle="الدرجة الكلية = حفظ×وزنه + مراجعة×وزنها + حضور×وزنه، مع تحويل الأوزان إلى كسور." />
          <div className="grid gap-4 md:grid-cols-3">
            <Field label="وزن الحفظ٪"><Input type="number" min={0} max={100} value={settings.performance.memorizationWeight} onChange={(e) => patchSettings({ performance: { ...settings.performance, memorizationWeight: Number(e.target.value) } })} /></Field>
            <Field label="وزن المراجعة٪"><Input type="number" min={0} max={100} value={settings.performance.revisionWeight} onChange={(e) => patchSettings({ performance: { ...settings.performance, revisionWeight: Number(e.target.value) } })} /></Field>
            <Field label="وزن الحضور٪"><Input type="number" min={0} max={100} value={settings.performance.attendanceWeight} onChange={(e) => patchSettings({ performance: { ...settings.performance, attendanceWeight: Number(e.target.value) } })} /></Field>
            <Field label="هدف الإنجاز٪"><Input type="number" min={0} max={100} value={settings.performance.achievementTarget} onChange={(e) => patchSettings({ performance: { ...settings.performance, achievementTarget: Number(e.target.value) } })} /></Field>
            <Field label="هدف المنهج٪"><Input type="number" min={0} max={100} value={settings.performance.curriculumTarget} onChange={(e) => patchSettings({ performance: { ...settings.performance, curriculumTarget: Number(e.target.value) } })} /></Field>
            <Field label="هدف الحضور٪"><Input type="number" min={0} max={100} value={settings.performance.attendanceTarget} onChange={(e) => patchSettings({ performance: { ...settings.performance, attendanceTarget: Number(e.target.value) } })} /></Field>
          </div>
          {weightErrors.length > 0 ? <p className="mt-3 text-sm text-danger">{weightErrors.join('، ')}</p> : <Badge tone="success" >الأوزان صالحة</Badge>}
        </Card>
      )}

      {section === 'attendance' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="p-6"><SectionTitle title="أيام العمل والعطل" />
            <p className="mb-3 text-sm text-muted">اختر الأيام التي تُحسب في نسبة الحضور.</p>
            <div className="flex flex-wrap gap-2">
              {['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'].map((label, index) => (
                <button key={label} onClick={() => {
                  const days = settings.schedule.workingDays.includes(index)
                    ? settings.schedule.workingDays.filter((d) => d !== index)
                    : [...settings.schedule.workingDays, index];
                  patchSettings({ schedule: { ...settings.schedule, workingDays: days } });
                }} className={`rounded-lg border px-4 py-2 text-sm ${settings.schedule.workingDays.includes(index) ? 'border-primary bg-primary/20 text-ink' : 'border-line text-muted'}`}>{label}</button>
              ))}
            </div>
            <Field label="العطل (تاريخ لكل سطر)" className="mt-5"><Textarea value={settings.schedule.holidays.join('\n')} onChange={(e) => patchSettings({ schedule: { ...settings.schedule, holidays: e.target.value.split('\n').map((s) => s.trim()).filter(Boolean) } })} placeholder="2026-12-01" /></Field>
          </Card>
          <Card className="p-6"><SectionTitle title="قواعد التقييم" />
            <div className="space-y-4">
              {ATTENDANCE_STATUSES.map((status) => (
                <Field key={status} label={`نقاط ${ATTENDANCE_LABELS_AR[status]} (0–100)`}>
                  <Input type="number" min={0} max={100} value={settings.performance.scoring.statusPoints[status]} onChange={(e) => patchSettings({ performance: { ...settings.performance, scoring: { ...settings.performance.scoring, statusPoints: { ...settings.performance.scoring.statusPoints, [status]: Number(e.target.value) } } } })} />
                </Field>
              ))}
              <label className="flex items-center gap-3 text-sm text-ink"><input type="checkbox" className="w-5" checked={settings.performance.scoring.excludeExcusedFromDenominator} onChange={(e) => patchSettings({ performance: { ...settings.performance, scoring: { ...settings.performance.scoring, excludeExcusedFromDenominator: e.target.checked } } })} /> استبعاد الغياب بعذر من المقام</label>
              <label className="flex items-center gap-3 text-sm text-ink"><input type="checkbox" className="w-5" checked={settings.performance.scoring.useWorkingDaysOnly} onChange={(e) => patchSettings({ performance: { ...settings.performance, scoring: { ...settings.performance.scoring, useWorkingDaysOnly: e.target.checked } } })} /> حساب أيام العمل فقط</label>
              <label className="flex items-center gap-3 text-sm text-ink"><input type="checkbox" className="w-5" checked={settings.schedule.requireNoteForExcuse} onChange={(e) => patchSettings({ schedule: { ...settings.schedule, requireNoteForExcuse: e.target.checked } })} /> ملاحظة إلزامية للغياب بعذر</label>
            </div>
          </Card>
        </div>
      )}

      {section === 'interface' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="p-6"><SectionTitle title="المظهر والخط" />
            <Field label="المظهر"><Select value={settings.interface.theme} onChange={(e) => patchInterface({ theme: e.target.value as InterfaceSettings['theme'] })}><option value="dark">داكن</option><option value="dim">داكن هادئ</option><option value="high-contrast">تباين عالٍ</option></Select></Field>
            <Field label="حجم الخط" className="mt-4"><Select value={settings.interface.fontSize} onChange={(e) => patchInterface({ fontSize: e.target.value as InterfaceSettings['fontSize'] })}><option value="small">صغير</option><option value="medium">متوسط</option><option value="large">كبير</option></Select></Field>
            <p className="mt-4 text-xs text-muted">اللغة الافتراضية: العربية · اتجاه الواجهة: من اليمين إلى اليسار</p>
          </Card>
          <Card className="p-6"><SectionTitle title="تفضيلات العرض" />
            <div className="space-y-3">
              <label className="flex items-center gap-3 text-sm"><input type="checkbox" className="w-5" checked={settings.interface.showDashboardShortcuts} onChange={(e) => patchInterface({ showDashboardShortcuts: e.target.checked })} /> إظهار اختصارات لوحة التحكم</label>
              <label className="flex items-center gap-3 text-sm"><input type="checkbox" className="w-5" checked={settings.interface.showRecentActivity} onChange={(e) => patchInterface({ showRecentActivity: e.target.checked })} /> إظهار النشاطات الأخيرة</label>
              <label className="flex items-center gap-3 text-sm"><input type="checkbox" className="w-5" checked={settings.interface.compactTables} onChange={(e) => patchInterface({ compactTables: e.target.checked })} /> جداول مدمجة</label>
              <Field label="بداية الأسبوع"><Select value={settings.interface.calendarWeekStartsOn} onChange={(e) => patchInterface({ calendarWeekStartsOn: e.target.value as InterfaceSettings['calendarWeekStartsOn'] })}><option value="sat">السبت</option><option value="sun">الأحد</option></Select></Field>
            </div>
          </Card>
        </div>
      )}

      {section === 'reminders' && (
        <div className="space-y-6">
          <Card className="p-6"><SectionTitle title="التذكيرات" subtitle="تعمل التذكيرات أثناء فتح التطبيق، وتُرسل بإشعار النظام عند توفر الإذن." />
            <label className="flex items-center gap-3 text-sm text-ink"><input type="checkbox" className="w-5" checked={settings.remindersEnabled} onChange={(e) => {
              patchSettings({ remindersEnabled: e.target.checked });
              if (e.target.checked) void requestNotificationPermission();
            }} /> تفعيل التذكيرات</label>
            <div className="mt-5 grid gap-4 md:grid-cols-3">
              <Field label="النوع"><Select value={reminderType} onChange={(e) => setReminderType(e.target.value as ReminderType)}><option value="memorization">الحفظ</option><option value="revision">المراجعة</option><option value="attendance">الحضور</option></Select></Field>
              <Field label="الوقت"><Input type="time" value={reminderTime} onChange={(e) => setReminderTime(e.target.value)} /></Field>
              <Field label="الرسالة"><Input value={reminderNote} onChange={(e) => setReminderNote(e.target.value)} placeholder="نص التذكير" /></Field>
            </div>
            <Button className="mt-4" onClick={() => {
              const at = now();
              const reminder: Reminder = {
                id: uid(), type: reminderType, enabled: true, time: reminderTime,
                weekdays: [0, 1, 2, 3, 4, 5, 6], noteAr: reminderNote, createdAt: at, updatedAt: at,
              };
              void saveReminder(reminder);
              setReminderNote('');
            }}>إضافة تذكير يومي</Button>
          </Card>
          <Card className="p-6"><SectionTitle title="التذكيرات المسجلة" />
            {snapshot.reminders.length === 0 ? <p className="text-sm text-muted">لا توجد تذكيرات بعد.</p> : (
              <div className="space-y-2">
                {snapshot.reminders.map((r) => (
                  <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-canvas/40 p-4">
                    <div><p className="text-sm font-bold text-ink">{r.type === 'memorization' ? 'تذكير الحفظ' : r.type === 'revision' ? 'تذكير المراجعة' : 'تذكير الحضور'} · {r.time}</p><p className="mt-1 text-xs text-muted">{r.noteAr || 'بدون رسالة'}</p></div>
                    <div className="flex items-center gap-2"><label className="flex items-center gap-2 text-xs text-muted"><input type="checkbox" checked={r.enabled} onChange={(e) => void saveReminder({ ...r, enabled: e.target.checked })} /> مفعّل</label><Button size="sm" variant="danger" onClick={() => void removeReminder(r.id)}>حذف</Button></div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {section === 'data' && (
        <div className="space-y-6">
          <Card className="p-6"><SectionTitle title="إدارة البيانات" subtitle="تُحفظ كل تغييراتك تلقائياً في قاعدة بيانات محلية على جهازك. يمكنك تصدير نسخة احتياطية واستيرادها عند الحاجة." />
            <div className="grid gap-4 sm:grid-cols-2">
              <Button onClick={exportNow}><Download size={18} /> تصدير نسخة احتياطية</Button>
              <Button variant="outline" onClick={() => fileRef.current?.click()}><Upload size={18} /> استيراد نسخة احتياطية</Button>
            </div>
            <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void handleFile(f); e.target.value = ''; }} />
            <div className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
              <div className="rounded-xl border border-line bg-canvas/50 p-4"><p className="text-xs text-muted">تاريخ آخر نسخة احتياطية</p><p className="mt-1 font-bold text-ink">{lastBackup ? formatArDate(lastBackup.slice(0, 10)) : 'لم يتم التصدير بعد'}</p></div>
              <div className="rounded-xl border border-line bg-canvas/50 p-4"><p className="text-xs text-muted">إصدار المخطط</p><p className="mt-1 font-bold text-ink">{snapshot.schemaVersion}</p></div>
            </div>
            <div className="mt-6 border-t border-line pt-5">
              <p className="text-sm text-muted">عدد السجلات: الحضور {snapshot.attendance.length} · الجلسات {snapshot.sessions.length} · الأجزاء {snapshot.portions.length} · المراجعات {snapshot.revisions.length} · الخطط {snapshot.schedules.length}</p>
              <Button variant="danger" className="mt-4" onClick={() => setConfirmClear(true)}><Trash2 size={17} /> مسح كل البيانات المحلية</Button>
            </div>
          </Card>
        </div>
      )}

      <Modal open={Boolean(confirmReplace)} onClose={() => setConfirmReplace(null)} title="معاينة النسخة الاحتياطية" wide
        footer={<>
          <Button variant="ghost" onClick={() => setConfirmReplace(null)}>إلغاء</Button>
          <Button variant="outline" onClick={() => void doImport('merge')}><FileJson size={17} /> دمج السجلات</Button>
          <Button variant="danger" onClick={() => void doImport('replace')}><ShieldCheck size={17} /> استبدال كل البيانات</Button>
        </>}>
        {confirmReplace && <>
          <p className="text-sm text-muted">تاريخ التصدير: {formatArDate(String(confirmReplace.metadata.exportedAt).slice(0, 10))} · المنصة: {confirmReplace.metadata.platform} · الإصدار: {confirmReplace.metadata.schemaVersion}</p>
          <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
            {Object.entries(confirmReplace.metadata.counts).map(([key, value]) => <div key={key} className="rounded-lg border border-line p-3"><span className="text-xs text-muted">{key}</span><span className="mt-1 block font-bold text-ink">{String(value)}</span></div>)}
          </div>
          <p className="text-xs text-danger">الاستبدال يحذف بياناتك الحالية نهائياً. الدمج يحتفظ بالسجلات الأحدث.</p>
        </>}
      </Modal>

      <ConfirmDialog open={confirmClear} onClose={() => setConfirmClear(false)} onConfirm={() => void clearAll()}
        title="تأكيد مسح البيانات" message="سيتم حذف كل السجلات والعودة للإعدادات الافتراضية. يمكنك استعادة بياناتك من نسخة احتياطية سابقة." confirmLabel="مسح نهائي" />
    </div>
  );
}
