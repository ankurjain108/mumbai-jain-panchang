import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

const NOTIFICATION_ID_BASE = 820000;
const DEFAULT_HORIZON_DAYS = 28;

function formatEnglishDate(date) {
  return new Intl.DateTimeFormat('en-IN', { weekday: 'short', month: 'short', day: '2-digit' }).format(date);
}

export function formatPanchangNotification(date, panchang, sunTimes, city) {
  const parts = [formatEnglishDate(date)];
  if (panchang?.notificationTithi || panchang?.tithi) parts.push(panchang.notificationTithi || panchang.tithi);
  if (sunTimes?.sunrise) parts.push(`${city.nameEn} Sunrise ${sunTimes.sunrise}`);
  if (sunTimes?.sunset) parts.push(`Sunset ${sunTimes.sunset}`);
  if (panchang?.parvs?.length) parts.push(panchang.parvs.join(', '));
  if (panchang?.kalyanaks?.length) parts.push(panchang.kalyanaks.join(', '));
  return parts.join(' · ');
}

export async function requestPanchangNotificationPermission() {
  if (!Capacitor.isNativePlatform()) return { granted: false, reason: 'native-only' };
  const current = await LocalNotifications.checkPermissions();
  if (current.display === 'granted') return { granted: true };
  const requested = await LocalNotifications.requestPermissions();
  return { granted: requested.display === 'granted' };
}

/**
 * Keep a rolling 28-day queue of 8 PM local notifications. Refresh on app
 * launch/resume and city changes; the selected city is embedded in each body.
 */
export async function schedulePanchangNotifications({
  selectedCity, getPanchangForDate, getSunTimesForDate, horizonDays = DEFAULT_HORIZON_DAYS
}) {
  if (!Capacitor.isNativePlatform()) return { scheduled: 0, reason: 'native-only' };
  const permission = await LocalNotifications.checkPermissions();
  if (permission.display !== 'granted') return { scheduled: 0, reason: 'permission-not-granted' };

  const now = new Date();
  const notifications = [];
  for (let offset = 1; offset <= horizonDays; offset += 1) {
    const targetDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
    const at = new Date(targetDate);
    at.setHours(20, 0, 0, 0);
    const panchang = getPanchangForDate(targetDate);
    if (!panchang) continue;
    const sunTimes = getSunTimesForDate(targetDate, selectedCity.id);
    notifications.push({
      id: NOTIFICATION_ID_BASE + offset,
      title: 'कल • जैन पंचांग',
      body: formatPanchangNotification(targetDate, panchang, sunTimes, selectedCity),
      schedule: { at, allowWhileIdle: true }
    });
  }

  const pending = await LocalNotifications.getPending();
  const owned = pending.notifications
    .filter((item) => item.id >= NOTIFICATION_ID_BASE && item.id < NOTIFICATION_ID_BASE + 100)
    .map(({ id }) => ({ id }));
  if (owned.length) await LocalNotifications.cancel({ notifications: owned });
  if (notifications.length) await LocalNotifications.schedule({ notifications });
  return { scheduled: notifications.length };
}

export async function cancelPanchangNotifications() {
  if (!Capacitor.isNativePlatform()) return;
  const pending = await LocalNotifications.getPending();
  const owned = pending.notifications
    .filter((item) => item.id >= NOTIFICATION_ID_BASE && item.id < NOTIFICATION_ID_BASE + 100)
    .map(({ id }) => ({ id }));
  if (owned.length) await LocalNotifications.cancel({ notifications: owned });
}
