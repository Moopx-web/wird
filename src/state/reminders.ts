import { useEffect } from 'react';
import { APP_NAME_AR } from '@/shared/appInfo';
import { useAppStore } from './store';
import { toISODate } from '@/shared/utils';

const LABELS = {
  memorization: 'حان وقت الحفظ',
  revision: 'حان وقت المراجعة',
  attendance: 'لا تنسَ تسجيل الحضور',
} as const;

/** Fired slots are kept for the current app session only, so a reminder fires once per minute slot. */
const firedSlots = new Set<string>();

async function notify(title: string, body: string) {
  try {
    const { sendNotification } = await import('@tauri-apps/plugin-notification');
    await sendNotification({ title, body });
  } catch {
    // Notifications are optional; the desktop app remains fully functional without them.
  }
}

/** Checks at most once a minute; each reminder fires once per scheduled slot per day. */
export function useReminders() {
  const enabled = useAppStore((s) => s.snapshot.settings?.remindersEnabled ?? false);
  const reminders = useAppStore((s) => s.snapshot.reminders);

  useEffect(() => {
    if (!enabled || reminders.length === 0) return;
    const check = () => {
      const nowDate = new Date();
      const time = `${String(nowDate.getHours()).padStart(2, '0')}:${String(nowDate.getMinutes()).padStart(2, '0')}`;
      const date = toISODate(nowDate);
      for (const reminder of reminders) {
        if (!reminder.enabled || reminder.time !== time || !reminder.weekdays.includes(nowDate.getDay())) continue;
        const key = `reminder:${reminder.id}:${date}:${time}`;
        if (firedSlots.has(key)) continue;
        firedSlots.add(key);
        if (firedSlots.size > 200) firedSlots.clear();
        void notify(LABELS[reminder.type], reminder.noteAr || APP_NAME_AR);
      }
    };
    check();
    const timer = window.setInterval(check, 30_000);
    return () => window.clearInterval(timer);
  }, [enabled, reminders]);
}

export async function requestNotificationPermission(): Promise<boolean> {
  try {
    const { isPermissionGranted, requestPermission } = await import('@tauri-apps/plugin-notification');
    if (await isPermissionGranted()) return true;
    return (await requestPermission()) === 'granted';
  } catch {
    return false;
  }
}
