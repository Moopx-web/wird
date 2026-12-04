import { useEffect } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import Onboarding from '@/components/onboarding/Onboarding';
import Dashboard from '@/pages/Dashboard';
import DailySession from '@/pages/DailySession';
import Statistics from '@/pages/Statistics';
import History from '@/pages/History';
import QuranProgress from '@/pages/QuranProgress';
import Settings from '@/pages/Settings';
import About from '@/pages/About';
import ProjectReadme from '@/pages/ProjectReadme';
import UserGuide from '@/pages/UserGuide';
import RevisionPlanner from '@/pages/RevisionPlanner';
import Goals from '@/pages/Goals';
import Search from '@/pages/Search';
import { useAppStore } from '@/state/store';
import { cn } from '@/components/ui';

export default function App() {
  const fontSize = useAppStore((s) => s.snapshot.settings?.interface.fontSize ?? 'medium');
  const theme = useAppStore((s) => s.snapshot.settings?.interface.theme ?? 'dark');
  const initialized = useAppStore((s) => s.initialized);
  const onboardingOpen = useAppStore((s) => s.onboardingOpen);
  const completed = useAppStore((s) => s.snapshot.meta.onboardingCompleted === '1');
  const initialize = useAppStore((s) => s.initialize);

  useEffect(() => { void initialize(); }, [initialize]);

  return (
    <HashRouter>
      <div className={cn('min-h-screen', `font-size-${fontSize}`, theme === 'high-contrast' && 'contrast-125')}>
        {!initialized ? (
          <div className="flex min-h-screen items-center justify-center bg-canvas text-sm text-muted">جارٍ تحميل بيانات وِرد…</div>
        ) : !completed || onboardingOpen ? (
          <Onboarding />
        ) : (
          <Routes>
            <Route element={<AppShell />}>
              <Route index element={<Dashboard />} />
              <Route path="daily" element={<DailySession />} />
              <Route path="statistics" element={<Statistics />} />
              <Route path="history" element={<History />} />
              <Route path="progress" element={<QuranProgress />} />
              <Route path="revisions" element={<RevisionPlanner />} />
              <Route path="goals" element={<Goals />} />
              <Route path="search" element={<Search />} />
              <Route path="settings" element={<Settings />} />
              <Route path="project" element={<ProjectReadme />} />
              <Route path="guide" element={<UserGuide />} />
              <Route path="about" element={<About />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        )}
      </div>
    </HashRouter>
  );
}
