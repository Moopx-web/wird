import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  BarChart3, BookOpen, BookOpenCheck, CheckCircle2, CircleAlert, Clock3, History,
  Info, LayoutDashboard, Menu, Plus, Save, Search, Settings, Sparkles, Target, X,
} from 'lucide-react';
import { useAppStore } from '@/state/store';
import { useReminders } from '@/state/reminders';
import { APP_NAME_AR } from '@/shared/appInfo';
import { formatArDate, today } from '@/shared/utils';
import { Button, cn } from '@/components/ui';

const NAV: Array<{ to: string; label: string; icon: typeof LayoutDashboard; end?: boolean }> = [
  { to: '/', label: 'لوحة التحكم', icon: LayoutDashboard, end: true },
  { to: '/daily', label: 'تسجيل اليوم', icon: BookOpenCheck },
  { to: '/statistics', label: 'الإحصائيات', icon: BarChart3 },
  { to: '/history', label: 'السجل اليومي', icon: History },
  { to: '/progress', label: 'مسار الحفظ', icon: Target },
  { to: '/revisions', label: 'خطة المراجعة', icon: Clock3 },
  { to: '/goals', label: 'الأهداف', icon: Sparkles },
  { to: '/search', label: 'البحث', icon: Search },
  { to: '/settings', label: 'الإعدادات', icon: Settings },
  { to: '/project', label: 'حول المشروع', icon: Info },
  { to: '/guide', label: 'دليل الاستخدام', icon: BookOpen },
  { to: '/about', label: 'نبذة عن المطور', icon: Sparkles },
] as const;

function SaveIndicator() {
  const status = useAppStore((s) => s.status);
  const error = useAppStore((s) => s.errorAr);
  if (status === 'error') return <span className="inline-flex items-center gap-2 text-xs text-danger"><CircleAlert size={14} /> {error ?? 'تعذر الحفظ'}</span>;
  if (status === 'saving') return <span className="inline-flex items-center gap-2 text-xs text-accent"><Save size={14} className="save-dot" /> جارٍ الحفظ…</span>;
  return <span className="inline-flex items-center gap-2 text-xs text-success"><CheckCircle2 size={14} /> تم الحفظ تلقائياً</span>;
}

export function AppShell() {
  const initialize = useAppStore((s) => s.initialize);
  const initialized = useAppStore((s) => s.initialized);
  const profile = useAppStore((s) => s.snapshot.profile);
  const [drawer, setDrawer] = useState(false);
  const location = useLocation();
  useReminders();

  useEffect(() => { void initialize(); }, [initialize]);
  useEffect(() => { setDrawer(false); }, [location.pathname]);

  if (!initialized) {
    return <div className="flex min-h-screen items-center justify-center bg-canvas"><div className="text-center"><div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-2 border-accent border-t-transparent" /><p className="text-sm text-muted">جارٍ تحميل بياناتك…</p></div></div>;
  }

  const current = NAV.find((n) => n.to === location.pathname)?.label ?? 'لوحة التحكم';

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-canvas text-ink" dir="rtl">
      <aside className={cn(
        'fixed inset-y-0 right-0 z-40 flex w-72 max-w-[85vw] flex-col border-l border-line bg-surface/95 p-6 transition-transform lg:translate-x-0',
        drawer ? 'translate-x-0' : 'translate-x-full',
      )}>
        <div className="mb-8 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-xl border border-accent/40 bg-primary/15 font-arabic text-lg font-extrabold text-accent">و</div>
            <div>
              <p className="font-arabic text-lg font-extrabold leading-none text-ink">{APP_NAME_AR}</p>
              <p className="mt-1 text-xs text-muted">إدارة حفظ القرآن</p>
            </div>
          </div>
          <button className="text-muted lg:hidden" onClick={() => setDrawer(false)} aria-label="إغلاق القائمة"><X size={20} /></button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto scroll-slim">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => cn(
              'flex items-center gap-3 rounded-xl px-4 py-3 text-sm transition',
              isActive ? 'bg-primary/20 text-ink shadow-glow' : 'text-muted hover:bg-accent/10 hover:text-ink',
            )}>
              <Icon size={18} className="shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="mt-6 border-t border-line pt-5">
          <p className="text-xs text-muted">مرحباً، {profile?.nameAr || 'طالب'}</p>
          <p className="mt-1 text-[11px] text-muted/80">{profile?.centerNameAr || 'مركز التحفيظ'}</p>
          <div className="mt-3"><SaveIndicator /></div>
        </div>
      </aside>

      {drawer && <button className="fixed inset-0 z-30 bg-black/60 lg:hidden" onClick={() => setDrawer(false)} aria-label="إغلاق القائمة" />}

      <div className="min-w-0 lg:mr-72">
        <header className="sticky top-0 z-20 border-b border-line/70 bg-canvas/90 px-4 py-3 backdrop-blur sm:px-5 md:px-8">
          <div className="flex min-w-0 items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <button className="shrink-0 rounded-lg p-2 text-accent hover:bg-accent/10 lg:hidden" onClick={() => setDrawer(true)} aria-label="فتح القائمة"><Menu size={22} /></button>
              <div className="min-w-0">
                <h1 className="truncate font-arabic text-lg font-extrabold text-ink md:text-xl">{current}</h1>
                <p className="text-xs text-muted">{formatArDate(today())}</p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <div className="hidden md:block"><SaveIndicator /></div>
              <NavLink to="/daily" className="hidden sm:block"><Button size="sm"><Plus size={16} /> تسجيل سريع</Button></NavLink>
            </div>
          </div>
        </header>
        <main className="w-full min-w-0 px-4 py-5 sm:px-5 md:px-8 md:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
