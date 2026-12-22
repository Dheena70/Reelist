import { DEFAULT_SHOW_SLOTS } from './seatLayout.js';

const STORAGE_NOTIFS_PREFIX = 'reelist_notifications_v1_';
const STORAGE_FIRED_PREFIX = 'reelist_fired_reminders_v1_';
const STORAGE_EMAIL_IDS_PREFIX = 'reelist_reminder_email_ids_v1_';
const ONE_HOUR_MS = 60 * 60 * 1000;
const MONTH_INDEX = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  oct: 9,
  nov: 10,
  dec: 11,
};

function parse12HourTime(timeStr = '') {
  const match = String(timeStr || '').match(/(\d{1,2}):(\d{2})\s*(a\.?m\.?|p\.?m\.?)/i);
  if (!match) return null;
  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const meridiem = match[3].toLowerCase().startsWith('a') ? 'AM' : 'PM';
  if (!Number.isInteger(hours) || !Number.isInteger(minutes) || hours < 0 || hours > 12 || minutes < 0 || minutes > 59) {
    return null;
  }
  if (meridiem === 'AM') {
    if (hours === 12) hours = 0;
  } else if (hours !== 12) {
    hours += 12;
  }
  return { hours, minutes };
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

/**
 * Resolves the show start timestamp (epoch ms in IST +05:30) from either a movie booking
 * or a live event pass (`showtime_key` + `show_label`). Returns null if unparseable.
 */
export function parseShowtimeStartMs(booking) {
  if (!booking) return null;
  const showKey = String(booking.showtime_key || '');
  const showLabel = String(booking.show_label || '');

  // 1. Resolve YYYY-MM-DD from showtime_key or show_label
  let isoDate = null;
  const keyDateMatch = showKey.match(/(\d{4}-\d{2}-\d{2})/);
  const labelDateMatch = showLabel.match(/(\d{4}-\d{2}-\d{2})/);
  if (keyDateMatch) {
    isoDate = keyDateMatch[1];
  } else if (labelDateMatch) {
    isoDate = labelDateMatch[1];
  } else {
    // Fallback for human labels like "Sun, 20 Dec • 06:30 PM" when key lacks date
    const shortMatch = showLabel.match(/\b(\d{1,2})\s+([A-Za-z]{3})\b/);
    if (shortMatch) {
      const day = Number(shortMatch[1]);
      const monIdx = MONTH_INDEX[shortMatch[2].toLowerCase()];
      if (Number.isInteger(day) && monIdx !== undefined) {
        const refYear = booking.created_at
          ? new Date(booking.created_at).getUTCFullYear()
          : new Date().getUTCFullYear();
        isoDate = `${refYear}-${pad2(monIdx + 1)}-${pad2(day)}`;
      }
    }
  }

  if (!isoDate) return null;

  // 2. Resolve HH:MM AM/PM from show_label, explicit slotTime, or DEFAULT_SHOW_SLOTS id in showtime_key
  let parsedTime = parse12HourTime(booking.slotTime || showLabel);
  if (!parsedTime) {
    const parts = showKey.split(':');
    const slotId = parts[parts.length - 1];
    const matchedSlot = DEFAULT_SHOW_SLOTS.find((s) => s.id === slotId);
    if (matchedSlot) {
      parsedTime = parse12HourTime(matchedSlot.time);
    }
  }
  if (!parsedTime) return null;

  const isoStamp = `${isoDate}T${pad2(parsedTime.hours)}:${pad2(parsedTime.minutes)}:00+05:30`;
  const ms = new Date(isoStamp).getTime();
  return Number.isFinite(ms) ? ms : null;
}

export function getOneHourReminderMs(showStartMs) {
  if (!Number.isFinite(showStartMs)) return null;
  return showStartMs - ONE_HOUR_MS;
}

export function getBookingNotificationState(booking, now = new Date()) {
  const showStartMs = parseShowtimeStartMs(booking);
  if (!Number.isFinite(showStartMs)) {
    return {
      showStartMs: null,
      reminderAtMs: null,
      msUntilShow: null,
      msUntilReminder: null,
      isUpcoming: false,
      isWithinOneHour: false,
    };
  }
  const nowMs = now instanceof Date ? now.getTime() : Number(now);
  const reminderAtMs = getOneHourReminderMs(showStartMs);
  const msUntilShow = showStartMs - nowMs;
  const msUntilReminder = reminderAtMs - nowMs;

  return {
    showStartMs,
    reminderAtMs,
    msUntilShow,
    msUntilReminder,
    isUpcoming: msUntilShow > 0,
    isWithinOneHour: nowMs >= reminderAtMs && nowMs < showStartMs,
  };
}

export function formatReminderClockIst(epochMs) {
  if (!Number.isFinite(epochMs)) return '';
  return new Date(epochMs).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function safeStorageGet(key, fallback) {
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function safeStorageSet(key, value) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota / private-mode restrictions
  }
}

export function emitNotificationsUpdated() {
  try {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent('reelist:notifications-updated'));
    }
  } catch {
    // Ignore in non-DOM environments
  }
}

export function loadUserNotifications(userId) {
  if (!userId) return [];
  const items = safeStorageGet(`${STORAGE_NOTIFS_PREFIX}${userId}`, []);
  return Array.isArray(items) ? items : [];
}

export function saveUserNotifications(userId, items) {
  if (!userId) return;
  const trimmed = Array.isArray(items) ? items.slice(0, 40) : [];
  safeStorageSet(`${STORAGE_NOTIFS_PREFIX}${userId}`, trimmed);
}

function loadFiredReminderSet(userId) {
  if (!userId) return new Set();
  const list = safeStorageGet(`${STORAGE_FIRED_PREFIX}${userId}`, []);
  return new Set(Array.isArray(list) ? list : []);
}

function saveFiredReminderSet(userId, set) {
  if (!userId) return;
  safeStorageSet(`${STORAGE_FIRED_PREFIX}${userId}`, Array.from(set).slice(-60));
}

export function pushBookingConfirmedNotification(userId, booking, now = new Date()) {
  if (!userId || !booking?.booking_code) return null;
  const existing = loadUserNotifications(userId);
  const notifId = `confirm_${booking.booking_code}`;
  if (existing.some((n) => n.id === notifId)) {
    return existing.find((n) => n.id === notifId);
  }

  const timing = getBookingNotificationState(booking, now);
  const seatsOrPasses = Array.isArray(booking.seat_ids) ? booking.seat_ids.join(', ') : '';
  const isEvent = String(booking.showtime_key || '').startsWith('evt_');
  const reminderHint =
    timing.reminderAtMs && timing.msUntilReminder > 0
      ? ` • 1-hour reminder set for ${formatReminderClockIst(timing.reminderAtMs)}`
      : timing.isWithinOneHour
      ? ' • Show starts in under 1 hour!'
      : '';

  const entry = {
    id: notifId,
    type: 'booking_confirmed',
    bookingCode: booking.booking_code,
    title: isEvent
      ? `Event Pass Confirmed: ${booking.movie_title || 'Live Event'}`
      : `Ticket Confirmed: ${booking.movie_title || 'Movie'}`,
    message: `${booking.booking_code} • ${booking.theater_name || 'Venue'}, ${booking.city_name || ''} • ${booking.show_label || ''}${seatsOrPasses ? ` • ${isEvent ? 'Passes' : 'Seats'}: ${seatsOrPasses}` : ''} • Total ₹${booking.total_inr ?? 0}${reminderHint}`,
    createdAt: new Date(now).toISOString(),
    read: false,
  };

  saveUserNotifications(userId, [entry, ...existing]);
  emitNotificationsUpdated();
  return entry;
}

export function syncDueShowtimeReminders(userId, reservations = [], now = new Date()) {
  if (!userId || !Array.isArray(reservations) || reservations.length === 0) {
    return { newlyTriggered: [], notifications: loadUserNotifications(userId) };
  }

  const fired = loadFiredReminderSet(userId);
  let notifications = loadUserNotifications(userId);
  const newlyTriggered = [];
  const nowMs = now instanceof Date ? now.getTime() : Number(now);

  for (const booking of reservations) {
    if (!booking || booking.status !== 'reserved' || !booking.booking_code) continue;
    const reminderId = `reminder1h_${booking.booking_code}`;
    if (fired.has(booking.booking_code) || notifications.some((n) => n.id === reminderId)) {
      continue;
    }

    const timing = getBookingNotificationState(booking, nowMs);
    if (!timing.isWithinOneHour) continue;

    const minsLeft = Math.max(1, Math.round(timing.msUntilShow / 60_000));
    const seatsText = Array.isArray(booking.seat_ids) ? booking.seat_ids.join(', ') : '';
    const isEvent = String(booking.showtime_key || '').startsWith('evt_');

    const reminderEntry = {
      id: reminderId,
      type: 'showtime_reminder',
      bookingCode: booking.booking_code,
      title: `Starts in ${minsLeft} min: ${booking.movie_title || 'Show'}`,
      message: `Get ready! Your show starts in ${minsLeft} min at ${booking.theater_name || 'Cinema'}, ${booking.city_name || ''}. Booking ID: ${booking.booking_code}${seatsText ? ` • ${isEvent ? 'Passes' : 'Seats'}: ${seatsText}` : ''}.`,
      createdAt: new Date(nowMs).toISOString(),
      read: false,
    };

    fired.add(booking.booking_code);
    notifications = [reminderEntry, ...notifications];
    newlyTriggered.push(reminderEntry);
  }

  if (newlyTriggered.length > 0) {
    saveFiredReminderSet(userId, fired);
    saveUserNotifications(userId, notifications);
    emitNotificationsUpdated();
  }

  return { newlyTriggered, notifications };
}

export function markAllNotificationsRead(userId) {
  if (!userId) return [];
  const updated = loadUserNotifications(userId).map((n) => ({ ...n, read: true }));
  saveUserNotifications(userId, updated);
  emitNotificationsUpdated();
  return updated;
}

export function dismissUserNotification(userId, notifId) {
  if (!userId) return [];
  const updated = loadUserNotifications(userId).filter((n) => n.id !== notifId);
  saveUserNotifications(userId, updated);
  emitNotificationsUpdated();
  return updated;
}

export function removeBookingNotifications(userId, bookingCode) {
  if (!userId || !bookingCode) return;
  const updated = loadUserNotifications(userId).filter((n) => n.bookingCode !== bookingCode);
  saveUserNotifications(userId, updated);
  const fired = loadFiredReminderSet(userId);
  fired.delete(bookingCode);
  saveFiredReminderSet(userId, fired);
  emitNotificationsUpdated();
}

export function saveReminderEmailId(userId, bookingCode, emailId) {
  if (!userId || !bookingCode || !emailId) return;
  const map = safeStorageGet(`${STORAGE_EMAIL_IDS_PREFIX}${userId}`, {});
  const next = typeof map === 'object' && map !== null ? { ...map, [bookingCode]: emailId } : { [bookingCode]: emailId };
  safeStorageSet(`${STORAGE_EMAIL_IDS_PREFIX}${userId}`, next);
}

export function popReminderEmailId(userId, bookingCode) {
  if (!userId || !bookingCode) return null;
  const map = safeStorageGet(`${STORAGE_EMAIL_IDS_PREFIX}${userId}`, {});
  if (!map || typeof map !== 'object' || !map[bookingCode]) return null;
  const emailId = map[bookingCode];
  const next = { ...map };
  delete next[bookingCode];
  safeStorageSet(`${STORAGE_EMAIL_IDS_PREFIX}${userId}`, next);
  return emailId;
}
