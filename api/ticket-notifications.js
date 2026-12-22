import { createRateLimiter, getClientIp } from '../src/utils/rateLimit.js';
import { escapeHtml } from './contact.js';
import { parseShowtimeStartMs, getOneHourReminderMs, formatReminderClockIst } from '../src/utils/ticketNotifications.js';

const { checkRateLimit, resetRateLimitState } = createRateLimiter({
  windowMs: 600_000,
  maxRequests: 25,
  maxTrackedIps: 1000,
});

export { checkRateLimit, resetRateLimitState };

const BOOKING_CODE_REGEX = /^RL-[A-Z0-9]{6,12}$/;
const RESEND_MAX_SCHEDULE_AHEAD_MS = 72 * 60 * 60 * 1000;

function parseBody(body) {
  if (!body) return {};
  if (typeof body === 'string') {
    try {
      return JSON.parse(body);
    } catch {
      return null;
    }
  }
  return typeof body === 'object' ? body : null;
}

function getBearerToken(req) {
  const authHeader = req?.headers?.authorization || req?.headers?.Authorization || '';
  if (typeof authHeader !== 'string') return '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : '';
}

async function verifySupabaseUser(token) {
  const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const supabaseAnonKey = (process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '').trim();
  if (!supabaseUrl || !supabaseAnonKey) {
    return { error: 'Auth backend is not configured on server.', status: 503 };
  }

  try {
    const res = await fetch(`${supabaseUrl}/auth/v1/user`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        apikey: supabaseAnonKey,
      },
    });
    if (!res.ok) {
      return { error: 'Invalid or expired session token.', status: 401 };
    }
    const user = await res.json().catch(() => null);
    if (!user?.id || !user?.email) {
      return { error: 'Authenticated user has no verified email address.', status: 400 };
    }
    return { user, status: 200 };
  } catch {
    return { error: 'Could not verify session with auth service.', status: 502 };
  }
}

async function sendResendEmail(resendKey, payload) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${resendKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

function buildConfirmationEmail({ userName, booking }) {
  const seatsList = Array.isArray(booking.seatIds) ? booking.seatIds.join(', ') : '';
  const isEvent = String(booking.showtimeKey || '').startsWith('evt_');
  const seatLabel = isEvent ? 'Passes' : 'Seats';
  const snacksLine =
    Array.isArray(booking.snacks) && booking.snacks.length > 0
      ? booking.snacks.map((s) => `${s.qty}x ${s.name}`).join(', ')
      : '';
  const formatLine = [booking.dimension, booking.language].filter(Boolean).join(' • ');

  const subject = `[Reelist ${isEvent ? 'Event Pass' : 'M-Ticket'}] ${booking.movieTitle} (${booking.bookingCode})`;

  const text = [
    `Hi ${userName},`,
    ``,
    `Your Reelist ${isEvent ? 'event pass' : 'cinema ticket'} is confirmed!`,
    ``,
    `Booking ID : ${booking.bookingCode}`,
    `Title      : ${booking.movieTitle}`,
    `Venue      : ${booking.theaterName}, ${booking.cityName}`,
    `Showtime   : ${booking.showLabel}`,
    formatLine ? `Experience : ${formatLine}` : null,
    seatsList ? `${seatLabel.padEnd(10, ' ')} : ${seatsList}` : null,
    snacksLine ? `Snacks     : ${snacksLine}` : null,
    `Total Value: Rs.${booking.totalInr}`,
    ``,
    `Show this Booking ID inside your Reelist app (My Tickets) at the venue.`,
    `We will also send you an email and in-app reminder 1 hour before your show starts.`,
    ``,
    `— Reelist Entertainment`,
  ]
    .filter((line) => line !== null)
    .join('\n');

  const html = `
    <div style="font-family:Inter,system-ui,sans-serif;max-width:600px;margin:0 auto;padding:24px;background:#0f172a;color:#f8fafc;border-radius:14px;border:1px solid #1e293b;">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;">
        <span style="font-size:18px;font-weight:800;color:#e8b54d;letter-spacing:0.06em;">REELIST</span>
        <span style="font-size:11px;font-weight:700;padding:4px 10px;border-radius:999px;background:rgba(16,185,129,0.16);color:#34d399;">CONFIRMED</span>
      </div>
      <h2 style="margin:0 0 8px;font-size:20px;color:#ffffff;">${escapeHtml(booking.movieTitle)}</h2>
      <p style="margin:0 0 18px;font-size:13.5px;color:#cbd5e1;">Hi ${escapeHtml(userName)}, here is your official digital ${isEvent ? 'event pass' : 'ticket'} copy.</p>
      <div style="padding:16px;background:#1e293b;border-radius:10px;margin-bottom:16px;">
        <table style="width:100%;border-collapse:collapse;font-size:13.5px;line-height:1.7;">
          <tr><td style="color:#94a3b8;width:120px;">Booking ID</td><td style="font-family:monospace;font-weight:800;color:#e8b54d;">${escapeHtml(booking.bookingCode)}</td></tr>
          <tr><td style="color:#94a3b8;">Venue</td><td>${escapeHtml(booking.theaterName)}, ${escapeHtml(booking.cityName)}</td></tr>
          <tr><td style="color:#94a3b8;">Showtime</td><td>${escapeHtml(booking.showLabel)}</td></tr>
          ${formatLine ? `<tr><td style="color:#94a3b8;">Experience</td><td>${escapeHtml(formatLine)}</td></tr>` : ''}
          ${seatsList ? `<tr><td style="color:#94a3b8;">${seatLabel}</td><td style="font-weight:700;color:#e8b54d;">${escapeHtml(seatsList)}</td></tr>` : ''}
          ${snacksLine ? `<tr><td style="color:#94a3b8;">Snacks</td><td>${escapeHtml(snacksLine)}</td></tr>` : ''}
          <tr><td style="color:#94a3b8;">Total</td><td style="font-weight:800;">₹${escapeHtml(String(booking.totalInr))}</td></tr>
        </table>
      </div>
      <p style="margin:0;font-size:12px;color:#94a3b8;line-height:1.5;">
        Keep this email handy or open <strong>My Tickets</strong> in Reelist. You will also get an alert <strong>1 hour before showtime</strong> when scheduled within the reminder window.
      </p>
    </div>
  `.trim();

  return { subject, text, html };
}

function buildReminderEmail({ userName, booking }) {
  const seatsList = Array.isArray(booking.seatIds) ? booking.seatIds.join(', ') : '';
  const isEvent = String(booking.showtime_key || booking.showtimeKey || '').startsWith('evt_');
  const subject = `[Reelist Reminder] "${booking.movieTitle}" starts in 1 hour (${booking.bookingCode})`;

  const text = [
    `Hi ${userName},`,
    ``,
    `Friendly reminder: Your ${isEvent ? 'event' : 'movie'} starts in about 1 hour!`,
    ``,
    `Title      : ${booking.movieTitle}`,
    `Venue      : ${booking.theaterName}, ${booking.cityName}`,
    `Showtime   : ${booking.showLabel}`,
    seatsList ? `${isEvent ? 'Passes' : 'Seats'}     : ${seatsList}` : null,
    `Booking ID : ${booking.bookingCode}`,
    ``,
    `Open My Tickets inside Reelist to show your QR ticket at the gate.`,
    `— Reelist Entertainment`,
  ]
    .filter((line) => line !== null)
    .join('\n');

  const html = `
    <div style="font-family:Inter,system-ui,sans-serif;max-width:600px;margin:0 auto;padding:24px;background:#0f172a;color:#f8fafc;border-radius:14px;border:1px solid rgba(232,181,77,0.35);">
      <div style="font-size:12px;font-weight:800;color:#e8b54d;text-transform:uppercase;letter-spacing:0.08em;margin-bottom:8px;">
        1-Hour Showtime Reminder
      </div>
      <h2 style="margin:0 0 10px;font-size:20px;color:#ffffff;">${escapeHtml(booking.movieTitle)} starts in 1 hour!</h2>
      <p style="margin:0 0 16px;font-size:13.5px;color:#cbd5e1;">Hi ${escapeHtml(userName)}, get ready to head to the venue.</p>
      <div style="padding:14px;background:#1e293b;border-radius:10px;font-size:13.5px;line-height:1.7;">
        <div><strong style="color:#94a3b8;">Booking ID:</strong> <span style="font-family:monospace;color:#e8b54d;font-weight:800;">${escapeHtml(booking.bookingCode)}</span></div>
        <div><strong style="color:#94a3b8;">Venue:</strong> ${escapeHtml(booking.theaterName)}, ${escapeHtml(booking.cityName)}</div>
        <div><strong style="color:#94a3b8;">Showtime:</strong> ${escapeHtml(booking.showLabel)}</div>
        ${seatsList ? `<div><strong style="color:#94a3b8;">${isEvent ? 'Passes' : 'Seats'}:</strong> <span style="color:#e8b54d;font-weight:700;">${escapeHtml(seatsList)}</span></div>` : ''}
      </div>
    </div>
  `.trim();

  return { subject, text, html };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const rate = checkRateLimit(getClientIp(req));
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfterSec));
    return res.status(429).json({ error: 'Too many requests. Please wait a moment.' });
  }

  const token = getBearerToken(req);
  if (!token) {
    return res.status(401).json({ error: 'Sign in required for ticket notifications.' });
  }

  const authCheck = await verifySupabaseUser(token);
  if (!authCheck.user) {
    return res.status(authCheck.status || 401).json({ error: authCheck.error });
  }

  const body = parseBody(req.body);
  if (!body) {
    return res.status(400).json({ error: 'Invalid JSON request body.' });
  }

  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  const fromEmail = (process.env.CONTACT_FROM_EMAIL || 'Reelist Tickets <onboarding@resend.dev>').trim();

  if (body.action === 'cancel_reminder') {
    const reminderEmailId = typeof body.reminderEmailId === 'string' ? body.reminderEmailId.trim() : '';
    if (!reminderEmailId || !resendKey) {
      return res.status(200).json({ cancelled: false });
    }
    try {
      const cancelRes = await fetch(`https://api.resend.com/emails/${encodeURIComponent(reminderEmailId)}/cancel`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
      });
      return res.status(200).json({ cancelled: cancelRes.ok });
    } catch {
      return res.status(200).json({ cancelled: false });
    }
  }

  const bookingCode = String(body.bookingCode || '').trim();
  if (!BOOKING_CODE_REGEX.test(bookingCode)) {
    return res.status(400).json({ error: 'Invalid booking code.' });
  }

  const booking = {
    bookingCode,
    showtimeKey: String(body.showtimeKey || '').trim().slice(0, 160),
    movieTitle: String(body.movieTitle || 'Movie').trim().slice(0, 200),
    theaterName: String(body.theaterName || 'Venue').trim().slice(0, 150),
    cityName: String(body.cityName || '').trim().slice(0, 80),
    showLabel: String(body.showLabel || '').trim().slice(0, 80),
    seatIds: Array.isArray(body.seatIds) ? body.seatIds.slice(0, 12).map((s) => String(s).trim().slice(0, 16)) : [],
    totalInr: Number.isFinite(Number(body.totalInr)) ? Math.max(0, Math.round(Number(body.totalInr))) : 0,
    dimension: typeof body.dimension === 'string' ? body.dimension.trim().slice(0, 10) : '',
    language: typeof body.language === 'string' ? body.language.trim().slice(0, 40) : '',
    snacks: Array.isArray(body.snacks)
      ? body.snacks.slice(0, 8).map((s) => ({
          name: String(s?.name || '').trim().slice(0, 60),
          qty: Number(s?.qty) || 1,
        }))
      : [],
  };

  if (!resendKey) {
    return res.status(200).json({
      ok: true,
      confirmationEmailSent: false,
      reminderScheduled: false,
      reason: 'Email service is not configured yet (RESEND_API_KEY missing). In-app ticket and alerts remain active.',
    });
  }

  const userName =
    authCheck.user.user_metadata?.name ||
    authCheck.user.user_metadata?.full_name ||
    authCheck.user.email.split('@')[0] ||
    'Viewer';

  // 1. Send immediate confirmation ticket copy email
  const confirmMsg = buildConfirmationEmail({ userName, booking });
  let confirmResult;
  try {
    confirmResult = await sendResendEmail(resendKey, {
      from: fromEmail,
      to: [authCheck.user.email],
      subject: confirmMsg.subject,
      text: confirmMsg.text,
      html: confirmMsg.html,
    });
  } catch {
    return res.status(502).json({
      ok: false,
      confirmationEmailSent: false,
      reminderScheduled: false,
      reason: 'Could not reach email provider.',
    });
  }

  if (!confirmResult.ok) {
    const providerMsg = String(confirmResult.data?.message || confirmResult.data?.name || '');
    const sandboxRestricted =
      confirmResult.status === 403 ||
      /verify a domain|testing emails to your own email/i.test(providerMsg);
    return res.status(200).json({
      ok: true,
      confirmationEmailSent: false,
      reminderScheduled: false,
      reason: sandboxRestricted
        ? 'Sender domain is not verified yet in Resend, so external emails require a verified domain. In-app ticket and alerts are saved.'
        : 'Email delivery provider could not send the confirmation copy.',
    });
  }

  // 2. Schedule 1-hour-before email reminder if show is > 1 hour away (up to 72h limit)
  const nowMs = Date.now();
  const showStartMs = parseShowtimeStartMs({
    showtime_key: booking.showtimeKey,
    show_label: booking.showLabel,
  });
  const reminderAtMs = getOneHourReminderMs(showStartMs);

  let reminderScheduled = false;
  let reminderEmailId = null;
  let reminderScheduledAt = null;
  let reminderNote = '';

  if (Number.isFinite(reminderAtMs) && reminderAtMs > nowMs) {
    const leadMs = reminderAtMs - nowMs;
    if (leadMs <= RESEND_MAX_SCHEDULE_AHEAD_MS) {
      const reminderMsg = buildReminderEmail({ userName, booking });
      const scheduledIso = new Date(reminderAtMs).toISOString();
      try {
        const remRes = await sendResendEmail(resendKey, {
          from: fromEmail,
          to: [authCheck.user.email],
          subject: reminderMsg.subject,
          text: reminderMsg.text,
          html: reminderMsg.html,
          scheduled_at: scheduledIso,
        });
        if (remRes.ok && remRes.data?.id) {
          reminderScheduled = true;
          reminderEmailId = remRes.data.id;
          reminderScheduledAt = scheduledIso;
          reminderNote = `Email reminder scheduled for ${formatReminderClockIst(reminderAtMs)}`;
        }
      } catch {
        // Non-blocking: confirmation email already succeeded
      }
    } else {
      reminderNote = 'Show is more than 72 hours away — email reminder will cover shows within 72 hours; in-app alerts are active.';
    }
  } else if (Number.isFinite(showStartMs) && showStartMs > nowMs) {
    reminderNote = 'Show starts in less than 1 hour — instant alert triggered in the app.';
  }

  return res.status(200).json({
    ok: true,
    confirmationEmailSent: true,
    confirmationEmailId: confirmResult.data?.id || null,
    recipientEmail: authCheck.user.email,
    reminderScheduled,
    reminderEmailId,
    reminderScheduledAt,
    reminderNote,
  });
}
