import { getSupabase } from '../lib/supabase.js';

export async function sendBookingNotifications(booking) {
  if (!booking?.booking_code || typeof fetch !== 'function') {
    return { ok: false, confirmationEmailSent: false, reminderScheduled: false };
  }

  const supabase = await getSupabase();
  if (!supabase) {
    return { ok: false, confirmationEmailSent: false, reminderScheduled: false };
  }

  try {
    const { data: { session } } = await supabase.auth.getSession();
    const token = session?.access_token;
    if (!token) {
      return { ok: false, confirmationEmailSent: false, reminderScheduled: false };
    }

    const res = await fetch('/api/ticket-notifications', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        action: 'booking_confirmed',
        bookingCode: booking.booking_code,
        showtimeKey: booking.showtime_key,
        movieTitle: booking.movie_title,
        theaterName: booking.theater_name,
        cityName: booking.city_name,
        showLabel: booking.show_label,
        seatIds: booking.seat_ids,
        totalInr: booking.total_inr,
        dimension: booking.dimension || '',
        language: booking.language || '',
        snacks: booking.snacks || [],
      }),
    });

    const data = await res.json().catch(() => null);
    if (!data || typeof data !== 'object') {
      return { ok: false, confirmationEmailSent: false, reminderScheduled: false };
    }
    return data;
  } catch {
    return { ok: false, confirmationEmailSent: false, reminderScheduled: false };
  }
}

export async function cancelScheduledReminderEmail(reminderEmailId) {
  if (!reminderEmailId || typeof fetch !== 'function') return { cancelled: false };
  const supabase = await getSupabase();
  if (!supabase) return { cancelled: false };

  try {
    const { data: { session } } = await supabase.auth.getSession();
    const token = session?.access_token;
    if (!token) return { cancelled: false };

    const res = await fetch('/api/ticket-notifications', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        action: 'cancel_reminder',
        reminderEmailId,
      }),
    });
    const data = await res.json().catch(() => ({}));
    return { cancelled: Boolean(data?.cancelled) };
  } catch {
    return { cancelled: false };
  }
}

export function getBrowserNotificationPermission() {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  return Notification.permission || 'default';
}

export async function requestBrowserNotificationPermission() {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  try {
    if (Notification.permission === 'granted' || Notification.permission === 'denied') {
      return Notification.permission;
    }
    return await Notification.requestPermission();
  } catch {
    return 'default';
  }
}

export async function dispatchBrowserNotification(title, body, tag = 'reelist-alert') {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') return false;
  if (Notification.permission !== 'granted') return false;

  try {
    if (typeof navigator !== 'undefined' && navigator.serviceWorker?.ready) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          body,
          icon: '/android-chrome-192x192.png',
          badge: '/android-chrome-192x192.png',
          tag,
        });
        return true;
      }
    }
    new Notification(title, {
      body,
      icon: '/android-chrome-192x192.png',
      tag,
    });
    return true;
  } catch {
    return false;
  }
}
