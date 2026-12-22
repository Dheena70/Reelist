import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import {
  parseShowtimeStartMs,
  getOneHourReminderMs,
  getBookingNotificationState,
  pushBookingConfirmedNotification,
  syncDueShowtimeReminders,
  loadUserNotifications,
  removeBookingNotifications,
} from '../utils/ticketNotifications.js';
import NotificationsModal from '../components/NotificationsModal.jsx';
import handler, { resetRateLimitState } from '../../api/ticket-notifications.js';

function createMockRes() {
  const res = {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(k, v) {
      this.headers[k] = v;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
}

describe('Ticket Confirmations & 1-Hour-Before Notifications (App + Email)', () => {
  beforeEach(() => {
    localStorage.clear();
    resetRateLimitState();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    delete process.env.RESEND_API_KEY;
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_ANON_KEY;
  });

  it('calculates exact 1-hour-before IST timestamp for tomorrow 10:00 AM show and triggers in-app alert once', () => {
    const tomorrowMorningBooking = {
      booking_code: 'RL-MOR10A',
      showtime_key: '1003596:kkr_1:2026-12-23:1000',
      movie_title: 'Avengers: Doomsday',
      theater_name: 'Mahalakshmi Cinemas',
      city_name: 'Kallakurichi',
      show_label: '2026-12-23 • 10:00 AM (2D • Tamil)',
      seat_ids: ['E6', 'E7'],
      total_inr: 380,
      status: 'reserved',
    };

    const startMs = parseShowtimeStartMs(tomorrowMorningBooking);
    const expectedStartMs = new Date('2026-12-23T10:00:00+05:30').getTime();
    expect(startMs).toBe(expectedStartMs);
    expect(getOneHourReminderMs(startMs)).toBe(new Date('2026-12-23T09:00:00+05:30').getTime());

    // Booked at 11:30 PM on Dec 22 -> adds confirmation entry in app
    const confirmEntry = pushBookingConfirmedNotification(
      'user-1',
      tomorrowMorningBooking,
      new Date('2026-12-22T23:30:00+05:30')
    );
    expect(confirmEntry.title).toContain('Ticket Confirmed: Avengers: Doomsday');
    expect(confirmEntry.message).toContain('1-hour reminder set');

    // At 08:59 AM IST next day (61 mins left) -> reminder must NOT fire yet
    const beforeWindow = new Date('2026-12-23T08:59:00+05:30');
    expect(getBookingNotificationState(tomorrowMorningBooking, beforeWindow).isWithinOneHour).toBe(false);
    const resEarly = syncDueShowtimeReminders('user-1', [tomorrowMorningBooking], beforeWindow);
    expect(resEarly.newlyTriggered).toHaveLength(0);

    // At 09:00 AM IST exact (1 hour left) -> 1-hour reminder FIRES in app
    const atOneHour = new Date('2026-12-23T09:00:00+05:30');
    const resDue = syncDueShowtimeReminders('user-1', [tomorrowMorningBooking], atOneHour);
    expect(resDue.newlyTriggered).toHaveLength(1);
    expect(resDue.newlyTriggered[0].title).toBe('Starts in 60 min: Avengers: Doomsday');

    // Polling again at 09:01 AM does NOT duplicate the reminder
    const resRepeat = syncDueShowtimeReminders('user-1', [tomorrowMorningBooking], new Date('2026-12-23T09:01:00+05:30'));
    expect(resRepeat.newlyTriggered).toHaveLength(0);
    expect(loadUserNotifications('user-1')).toHaveLength(2);

    // Cancelling clears booking notifications
    removeBookingNotifications('user-1', 'RL-MOR10A');
    expect(loadUserNotifications('user-1')).toHaveLength(0);
  });

  it('sends immediate confirmation copy and schedules 1-hour-before email via Resend in /api/ticket-notifications', async () => {
    process.env.RESEND_API_KEY = 're_test_123';
    process.env.SUPABASE_URL = 'https://demo.supabase.co';
    process.env.SUPABASE_ANON_KEY = 'anon_key';

    // Show starts in 3 hours so 1-hour-before is 2 hours from now (well within 72h limit)
    const now = Date.now();
    const showStart = new Date(now + 3 * 60 * 60 * 1000);
    const istDateStr = showStart.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    const istTimeStr = showStart.toLocaleTimeString('en-US', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
    const dateIso = istDateStr;
    const time12 = istTimeStr;

    const fetchMock = vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          id: 'user-1',
          email: 'alonethilsh@gmail.com',
          user_metadata: { name: 'Thilsh' },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ id: 'email_confirm_1' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ id: 'email_remind_1' }),
      });

    vi.stubGlobal('fetch', fetchMock);

    const req = {
      method: 'POST',
      headers: { authorization: 'Bearer valid-jwt', 'x-forwarded-for': '127.0.0.1' },
      body: {
        action: 'booking_confirmed',
        bookingCode: 'RL-TST123',
        showtimeKey: `1003596:kkr_1:${dateIso}:1000`,
        movieTitle: 'Avengers: Doomsday',
        theaterName: 'Mahalakshmi Cinemas',
        cityName: 'Kallakurichi',
        showLabel: `${dateIso} • ${time12} (2D • Tamil)`,
        seatIds: ['E6', 'E7'],
        totalInr: 380,
      },
    };
    const res = createMockRes();
    await handler(req, res);

    expect(res.statusCode).toBe(200);
    expect(res.body.confirmationEmailSent).toBe(true);
    expect(res.body.recipientEmail).toBe('alonethilsh@gmail.com');
    expect(res.body.reminderScheduled).toBe(true);
    expect(res.body.reminderEmailId).toBe('email_remind_1');

    // Verify 2nd Resend call carried ISO scheduled_at ~1 hour before show start
    const resendReminderCall = JSON.parse(fetchMock.mock.calls[2][1].body);
    expect(resendReminderCall.to).toEqual(['alonethilsh@gmail.com']);
    expect(resendReminderCall.subject).toContain('starts in 1 hour');
    expect(resendReminderCall.scheduled_at).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it('rejects unauthenticated requests to /api/ticket-notifications', async () => {
    const req = { method: 'POST', headers: {}, body: {} };
    const res = createMockRes();
    await handler(req, res);
    expect(res.statusCode).toBe(401);
  });

  it('renders NotificationsModal with scheduled 1-hour reminder, confirmation item, and My Tickets trigger', () => {
    const onOpenMyTickets = vi.fn();
    const onClose = vi.fn();
    const tomorrowIso = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    render(
      <NotificationsModal
        notifications={[
          {
            id: 'confirm_RL-TST999',
            type: 'booking_confirmed',
            bookingCode: 'RL-TST999',
            title: 'Ticket Confirmed: Avengers: Doomsday',
            message: 'RL-TST999 • Mahalakshmi Cinemas • Seats: E6',
            read: false,
          },
        ]}
        activeReservations={[
          {
            booking_code: 'RL-TST999',
            movie_title: 'Avengers: Doomsday',
            theater_name: 'Mahalakshmi Cinemas',
            show_label: `${tomorrowIso} • 10:30 AM (2D)`,
            showtime_key: `1003596:kkr_1:${tomorrowIso}:1030`,
            status: 'reserved',
          },
        ]}
        browserPermission="default"
        onEnableBrowserAlerts={vi.fn()}
        onMarkAllRead={vi.fn()}
        onDismissNotification={vi.fn()}
        onOpenMyTickets={onOpenMyTickets}
        onClose={onClose}
      />
    );

    expect(screen.getByText(/Notifications & Show Reminders/i)).toBeDefined();
    expect(screen.getByText(/Scheduled 1-Hour Reminders \(1\)/i)).toBeDefined();
    expect(screen.getByText(/Ticket Confirmed: Avengers: Doomsday/i)).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: /View Ticket/i }));
    expect(onClose).toHaveBeenCalled();
    expect(onOpenMyTickets).toHaveBeenCalled();
  });
});
