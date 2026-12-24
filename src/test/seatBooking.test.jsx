import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const { mockFrom, mockGetSession } = vi.hoisted(() => ({
  mockFrom: vi.fn(),
  mockGetSession: vi.fn(),
}));

const mockSupabaseClient = {
  from: (...args) => mockFrom(...args),
  auth: {
    getSession: (...args) => mockGetSession(...args),
  },
};

vi.mock('../lib/supabase.js', () => ({
  isSupabaseConfigured: true,
  getSupabase: vi.fn(() => Promise.resolve(mockSupabaseClient)),
  hasPersistedSession: vi.fn(() => false),
}));

import {
  parseSeatId,
  calculateSeatsTotal,
  computeSeatViewMetrics,
  isBestViewZoneSeat,
  findBestSeats,
  DEFAULT_SHOW_SLOTS,
  MAX_SEATS_PER_BOOKING,
  GLASS_3D_SURCHARGE_INR,
  getSeatTierPrice,
  getSlotFormatLabel,
  getPriceRangeLabel,
  getMovieLanguageFormatOptions,
  buildShowtimeKey,
  toLocalDateIso,
  getUpcomingShowDates,
  parseSlotMinutes,
  isShowSlotAvailable,
  getAvailableShowSlots,
  getTheaterScreens,
  getTheaterSeatLayout,
} from '../utils/seatLayout.js';
import ShowtimesModal from '../components/ShowtimesModal.jsx';
import {
  sanitizeSeatIds,
  getOccupiedSeats,
  createReservation,
  cancelReservation,
} from '../api/bookings.js';
import ScreenSeatPreview from '../components/ScreenSeatPreview.jsx';
import SeatSelectorView from '../components/SeatSelectorView.jsx';
import MyTicketsModal from '../components/MyTicketsModal.jsx';
import {
  buildQrMatrix,
  formatTicketShowtime,
  getReservationDisplayInfo,
  resolveTicketCanvasMeta,
  downloadTicketImage,
} from '../utils/ticketCanvas.js';
import { getSeatCameraPose, getHallCameraPose } from '../utils/cinema3dRenderer.js';

describe('Phase 2 Seat Layout, Screen Preview & Reservations', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetSession.mockResolvedValue({
      data: { session: { user: { id: 'viewer-uuid-1' } } },
    });
  });

  describe('Seat Layout & Perspective Math', () => {
    it('parses valid seat IDs and calculates tier pricing', () => {
      expect(parseSeatId('A1').tier.priceInr).toBe(130);
      expect(parseSeatId('E6').tier.priceInr).toBe(190);
      expect(parseSeatId('H12').tier.priceInr).toBe(260);
      expect(parseSeatId('Z99')).toBeNull();
      expect(parseSeatId('A0')).toBeNull();
      expect(calculateSeatsTotal(['A1', 'E6', 'H12'])).toBe(580);
    });

    it('computes accurate viewing angles for front, center sweet spot, and balcony seats', () => {
      const frontLeft = computeSeatViewMetrics('A1');
      expect(frontLeft.comfortLevel).toBe('close');
      expect(frontLeft.verticalTiltDeg).toBeGreaterThan(0);
      expect(frontLeft.horizontalAngleDeg).toBeLessThan(0);

      const sweetCenter = computeSeatViewMetrics('E6');
      expect(sweetCenter.comfortLevel).toBe('sweet');
      expect(Math.abs(sweetCenter.horizontalAngleDeg)).toBeLessThanOrEqual(3);

      const balconyRight = computeSeatViewMetrics('H12');
      expect(balconyRight.comfortLevel).toBe('balcony');
      expect(balconyRight.verticalTiltDeg).toBeLessThan(0);
      expect(balconyRight.horizontalAngleDeg).toBeGreaterThan(0);
    });

    it('computes distinct 3D seated POV poses for front, center, and balcony seats plus 3D hall orbit', () => {
      const frontPose = getSeatCameraPose('A1');
      const sweetPose = getSeatCameraPose('E6');
      const balconyPose = getSeatCameraPose('H12');
      const hallPose = getHallCameraPose();

      expect(frontPose.eye.z).toBeLessThan(sweetPose.eye.z);
      expect(balconyPose.eye.y).toBeGreaterThan(sweetPose.eye.y);
      expect(frontPose.pitch).toBeGreaterThan(balconyPose.pitch);
      expect(frontPose.yaw).toBeGreaterThan(0);
      expect(balconyPose.yaw).toBeLessThan(0);
      expect(hallPose.eye.y).toBeGreaterThan(balconyPose.eye.y);
    });
  });

  describe('Bookings Data Layer', () => {
    it('sanitizes, deduplicates, and caps seats at MAX_SEATS_PER_BOOKING (12)', () => {
      expect(MAX_SEATS_PER_BOOKING).toBe(12);
      const cleaned = sanitizeSeatIds([
        'a1', 'A1', 'INVALID',
        'C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8', 'C9', 'C10', 'C11', 'C12',
      ]);
      expect(cleaned.length).toBe(12);
      expect(cleaned).not.toContain('INVALID');
      expect(findBestSeats(12, [])).toHaveLength(12);
    });

    it('rejects unauthenticated reservation attempts', async () => {
      mockGetSession.mockResolvedValueOnce({ data: { session: null } });
      const res = await createReservation({
        showtimeKey: '550:kkr_1:2026-12-15:1845',
        tmdbId: 550,
        movieTitle: 'Fight Club',
        theaterName: 'Surya Cinemas',
        cityName: 'Kallakurichi',
        showLabel: '06:45 PM',
        seatIds: ['E6'],
        totalInr: 190,
      });
      expect(res.data).toBeNull();
      expect(res.error).toContain('Please sign in');
    });

    it('maps double-booking DB conflict to friendly error', async () => {
      const maybeSingle = vi.fn().mockResolvedValue({
        data: null,
        error: { message: 'Seat already reserved' },
      });
      const select = vi.fn().mockReturnValue({ maybeSingle });
      const insert = vi.fn().mockReturnValue({ select });
      mockFrom.mockReturnValue({ insert });

      const res = await createReservation({
        showtimeKey: '550:kkr_1:2026-12-15:1845',
        tmdbId: 550,
        movieTitle: 'Fight Club',
        theaterName: 'Surya Cinemas',
        cityName: 'Kallakurichi',
        showLabel: '06:45 PM',
        seatIds: ['E6'],
        totalInr: 190,
      });
      expect(res.data).toBeNull();
      expect(res.error).toContain('just reserved by another viewer');
    });

    it('fetches occupied seats from showtime_occupied_seats and cancels own reservation', async () => {
      const eqSeats = vi.fn().mockResolvedValue({
        data: [{ seat_id: 'D4' }, { seat_id: 'D5' }],
        error: null,
      });
      const selectSeats = vi.fn().mockReturnValue({ eq: eqSeats });

      const eqUser = vi.fn().mockResolvedValue({ error: null });
      const eqId = vi.fn().mockReturnValue({ eq: eqUser });
      const update = vi.fn().mockReturnValue({ eq: eqId });

      mockFrom.mockImplementation((table) => {
        if (table === 'showtime_occupied_seats') return { select: selectSeats };
        if (table === 'seat_bookings') return { update };
        return {};
      });

      const occ = await getOccupiedSeats('550:kkr_1:2026-12-15:1845');
      expect(occ.data).toEqual(['D4', 'D5']);

      const cancel = await cancelReservation('booking-uuid-1');
      expect(cancel.success).toBe(true);
      expect(eqUser).toHaveBeenCalledWith('user_id', 'viewer-uuid-1');
    });
  });

  describe('Seat View & Interactive Chart UI', () => {
    it('renders ScreenSeatPreview with correct comfort verdict for selected seat', () => {
      render(<ScreenSeatPreview seatId="E6" movie={{ id: 550, title: 'Fight Club' }} />);
      expect(screen.getByText(/Screen View From Seat/i)).toBeDefined();
      expect(screen.getByText(/Seat E6 • Executive/i)).toBeDefined();
      expect(screen.getByText(/Best Center Seat/i)).toBeDefined();
    });

    it('updates live Screen View preview when user clicks a seat on SeatSelectorView', async () => {
      const eqSeats = vi.fn().mockResolvedValue({ data: [{ seat_id: 'A1' }], error: null });
      mockFrom.mockReturnValue({ select: vi.fn().mockReturnValue({ eq: eqSeats }) });

      render(
        <SeatSelectorView
          movie={{ id: 550, title: 'Fight Club' }}
          theater={{ id: 'kkr_1', name: 'Sri Santhosh Cinemas' }}
          cityDetails={{ id: 'kallakurichi', name: 'Kallakurichi' }}
          showSlot={{ id: '1845', time: '06:45 PM', format: 'Dolby Atmos' }}
          showDate="2026-12-15"
          mapsUrl="https://maps.google.com"
          currentUser={{ id: 'viewer-uuid-1' }}
          onBack={vi.fn()}
          onClose={vi.fn()}
        />
      );

      await waitFor(() => {
        expect(screen.getByLabelText(/Seat F8 Executive ₹190 Available/i)).toBeDefined();
      });

      fireEvent.click(screen.getByLabelText(/Seat F8 Executive ₹190 Available/i));
      expect(screen.getByText(/Seat F8 • Executive/i)).toBeDefined();
      expect(screen.getByText(/Selected: F8 \(1 seat\)/i)).toBeDefined();

      // Occupied seat A1 stays disabled
      const seatA1 = screen.getByLabelText(/Seat A1 Front Row ₹130 Reserved/i);
      expect(seatA1.disabled).toBe(true);
    });

    it('scores Best View Zone higher than Front Row and finds contiguous Best Seats', () => {
      expect(isBestViewZoneSeat('E6')).toBe(true);
      expect(isBestViewZoneSeat('A1')).toBe(false);
      expect(computeSeatViewMetrics('E6').viewScore).toBeGreaterThan(computeSeatViewMetrics('A1').viewScore);

      const pair = findBestSeats(2, ['E5', 'E6']);
      expect(pair.length).toBe(2);
      expect(pair).not.toContain('E5');
      expect(pair).not.toContain('E6');
    });

    it('supports Best Seats auto-pick and switching between 2D Map, 3D Hall, and Seat View', async () => {
      const eqSeats = vi.fn().mockResolvedValue({ data: [], error: null });
      mockFrom.mockReturnValue({ select: vi.fn().mockReturnValue({ eq: eqSeats }) });

      render(
        <SeatSelectorView
          movie={{ id: 550, title: 'Fight Club' }}
          theater={{ id: 'kkr_1', name: 'Mahalakshmi Cinemas' }}
          cityDetails={{ id: 'kallakurichi', name: 'Kallakurichi' }}
          showSlot={{ id: '1845', time: '06:45 PM', format: 'Dolby Atmos' }}
          showDate="2026-12-15"
          mapsUrl="https://maps.google.com"
          currentUser={{ id: 'viewer-uuid-1' }}
          onBack={vi.fn()}
          onClose={vi.fn()}
        />
      );

      await waitFor(() => {
        expect(screen.getByText(/Best Seats/i)).toBeDefined();
      });

      fireEvent.click(screen.getByText(/Best Seats/i));
      expect(screen.getByText(/\(2 seats\)/i)).toBeDefined();

      // Switch to 3D Hall tab (with in-stage Seat | Hall toggle + fullscreen control)
      fireEvent.click(screen.getByRole('tab', { name: /3D Hall/i }));
      expect(screen.getByText(/3D Theatre • Drag to turn view/i)).toBeDefined();
      expect(screen.queryByRole('group', { name: /3D Camera View/i })).toBeNull();
      expect(screen.getByRole('group', { name: /Stage POV toggle/i })).toBeDefined();
      expect(screen.getByRole('button', { name: /Expand stage fullscreen/i })).toBeDefined();

      // Switch to Seat View via in-stage Seat toggle
      fireEvent.click(screen.getByRole('button', { name: /^Seat$/i }));
      expect(screen.getByText(/Your view from/i)).toBeDefined();

      // Quick 2D Map <-> 3D button in bottom bar
      const back2dBtn = screen.getByRole('button', { name: /Quick switch to 2D Seat Map/i });
      fireEvent.click(back2dBtn);
      const quick3dBtn = screen.getByRole('button', { name: /Quick switch to 3D Seat View/i });
      fireEvent.click(quick3dBtn);
      expect(screen.getByText(/Your view from/i)).toBeDefined();
    });

    it('completes Reelist-native checkout with optional snacks and generates M-Ticket with no BookMyShow links', async () => {
      const eqSeats = vi.fn().mockResolvedValue({ data: [], error: null });
      const maybeSingle = vi.fn().mockResolvedValue({
        data: {
          id: 'booking-uuid-99',
          booking_code: 'RL-PASS99',
          movie_title: 'Fight Club',
          theater_name: 'Mahalakshmi Cinemas',
          city_name: 'Kallakurichi',
          show_label: '2026-12-15 • 06:45 PM (Dolby Atmos)',
          seat_ids: ['E6', 'E7'],
          total_inr: 560,
        },
        error: null,
      });
      const select = vi.fn().mockReturnValue({ maybeSingle });
      const insert = vi.fn().mockReturnValue({ select });
      const updateEq2 = vi.fn().mockResolvedValue({ error: null });
      const updateEq1 = vi.fn().mockReturnValue({ eq: updateEq2 });
      const update = vi.fn().mockReturnValue({ eq: updateEq1 });

      mockFrom.mockImplementation((table) => {
        if (table === 'showtime_occupied_seats') return { select: vi.fn().mockReturnValue({ eq: eqSeats }) };
        if (table === 'seat_bookings') return { insert, update };
        return {};
      });

      render(
        <SeatSelectorView
          movie={{ id: 550, title: 'Fight Club' }}
          theater={{ id: 'kkr_1', name: 'Mahalakshmi Cinemas' }}
          cityDetails={{ id: 'kallakurichi', name: 'Kallakurichi' }}
          showSlot={{ id: '1845', time: '06:45 PM', format: 'Dolby Atmos' }}
          showDate="2026-12-15"
          mapsUrl="https://maps.google.com"
          currentUser={{ id: 'viewer-uuid-1' }}
          onBack={vi.fn()}
          onClose={vi.fn()}
        />
      );

      await waitFor(() => {
        expect(screen.getByText(/Best Seats/i)).toBeDefined();
      });

      expect(screen.queryByText(/BookMyShow/i)).toBeNull();
      fireEvent.click(screen.getByText(/Best Seats/i));
      fireEvent.click(screen.getByRole('button', { name: /Proceed/i }));

      expect(screen.getByText(/Grab a Bite!/i)).toBeDefined();
      const addButtons = screen.getAllByRole('button', { name: /\+ Add/i });
      fireEvent.click(addButtons[0]); // Classic Salted Popcorn ₹180

      fireEvent.click(screen.getByRole('button', { name: /Confirm & Generate M-Ticket/i }));

      await waitFor(() => {
        expect(screen.getByText(/Your Ticket/i)).toBeDefined();
      });
      expect(screen.getByText(/BOOKING ID: RL-PASS99/i)).toBeDefined();
      expect(screen.getByText(/SCREEN 1/i)).toBeDefined();
      expect(screen.getByRole('button', { name: /Save M-Ticket \(PNG\)/i })).toBeDefined();
      expect(screen.getByRole('img', { name: /QR code for RL-PASS99/i })).toBeDefined();
      expect(screen.queryByText(/BookMyShow/i)).toBeNull();

      // Test cancelling directly from M-Ticket pass
      fireEvent.click(screen.getByRole('button', { name: /Cancel Ticket/i }));
      fireEvent.click(screen.getByRole('button', { name: /Confirm Cancel/i }));

      await waitFor(() => {
        expect(screen.getByText(/Booking RL-PASS99 cancelled/i)).toBeDefined();
      });
      expect(update).toHaveBeenCalledWith({ status: 'cancelled' });
    });

    it('generates deterministic 21x21 QR matrix and formats ticket showtime nicely', () => {
      const m1 = buildQrMatrix('RL-ZPCQZVPY', 21);
      const m2 = buildQrMatrix('RL-ZPCQZVPY', 21);
      expect(m1.length).toBe(21);
      expect(m1).toEqual(m2);
      const fmt = formatTicketShowtime('2026-12-15 • 06:45 PM (Dolby Atmos)');
      expect(fmt.dateTimeLine).toContain('15 Dec');
      expect(fmt.dateTimeLine).toContain('06:45 PM');
      expect(fmt.formatLine).toBe('Dolby Atmos');
    });

    it('renders dedicated MyTicketsModal without account details and supports ticket cancellation', async () => {
      const limit = vi.fn().mockResolvedValue({
        data: [
          {
            id: 'res-uuid-1',
            booking_code: 'RL-TKT001',
            movie_title: 'Jailer 2',
            theater_name: 'ROX by DNC Theatres',
            city_name: 'Salem',
            show_label: '2026-12-15 • 08:45 PM (Dolby Atmos)',
            seat_ids: ['F4', 'F5'],
            total_inr: 398,
            status: 'reserved',
          },
        ],
        error: null,
      });
      const order = vi.fn().mockReturnValue({ limit });
      const eqUser = vi.fn().mockReturnValue({ order });
      const select = vi.fn().mockReturnValue({ eq: eqUser });

      const updateEq2 = vi.fn().mockResolvedValue({ error: null });
      const updateEq1 = vi.fn().mockReturnValue({ eq: updateEq2 });
      const update = vi.fn().mockReturnValue({ eq: updateEq1 });

      mockFrom.mockImplementation((table) => {
        if (table === 'seat_bookings') return { select, update };
        return {};
      });

      render(<MyTicketsModal onClose={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText('Jailer 2')).toBeDefined();
      });

      // Strictly NO account details inside My Tickets
      expect(screen.queryByText(/Cinephile Account/i)).toBeNull();
      expect(screen.queryByText(/Delete Account/i)).toBeNull();
      expect(screen.queryByText(/Data Backup/i)).toBeNull();

      fireEvent.click(screen.getByRole('button', { name: /Cancel Ticket/i }));
      fireEvent.click(screen.getByRole('button', { name: /Confirm Cancel/i }));

      await waitFor(() => {
        expect(screen.getByText(/Ticket RL-TKT001 cancelled/i)).toBeDefined();
      });
      expect(update).toHaveBeenCalledWith({ status: 'cancelled' });
    });

    it('calculates showtime ISO dates from local calendar date rather than UTC (C-02)', () => {
      const earlyMorningLocal = new Date(2026, 11, 18, 1, 30, 0);
      expect(toLocalDateIso(earlyMorningLocal)).toBe('2026-12-18');
      const dates = getUpcomingShowDates(earlyMorningLocal, 3);
      expect(dates.map((d) => d.iso)).toEqual(['2026-12-18', '2026-12-19', '2026-12-20']);
      expect(dates[0].weekday).toBe('TODAY');
      expect(dates[0].dayNum).toBe('18');
    });

    it('displays live event passes accurately and cancels them with event-pass messaging (C-03, S1-BUG-03)', async () => {
      const limit = vi.fn().mockResolvedValue({
        data: [
          {
            id: 'evt-uuid-1',
            booking_code: 'RL-EVT777',
            showtime_key: 'evt_isai_chennai_2026-12-20',
            tmdb_id: 900001,
            movie_title: 'Isai Live in Concert — Anirudh & Friends Tour',
            theater_name: 'YMCA Grounds, Nandanam',
            city_name: 'Chennai',
            show_label: 'Sun, 20 Dec • 06:30 PM (Fan Zone Standing)',
            seat_ids: ['A1', 'A2'],
            total_inr: 1948,
            status: 'reserved',
          },
        ],
        error: null,
      });
      const order = vi.fn().mockReturnValue({ limit });
      const eqUser = vi.fn().mockReturnValue({ order });
      const select = vi.fn().mockReturnValue({ eq: eqUser });

      const updateEq2 = vi.fn().mockResolvedValue({ error: null });
      const updateEq1 = vi.fn().mockReturnValue({ eq: updateEq2 });
      const update = vi.fn().mockReturnValue({ eq: updateEq1 });
      mockFrom.mockImplementation((table) => (table === 'seat_bookings' ? { select, update } : {}));

      render(<MyTicketsModal onClose={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText(/ACTIVE EVENT PASS/i)).toBeDefined();
      });
      expect(screen.getByText(/2 Passes \(Fan Zone Standing\)/i)).toBeDefined();
      expect(screen.queryByText(/Seats:/i)).toBeNull();

      fireEvent.click(screen.getByRole('button', { name: /Cancel Ticket/i }));
      fireEvent.click(screen.getByRole('button', { name: /Confirm Cancel/i }));

      await waitFor(() => {
        expect(screen.getByText(/Event pass RL-EVT777 cancelled — 2 Passes \(Fan Zone Standing\) released\./i)).toBeDefined();
      });
      expect(screen.queryByText(/released back to auditorium/i)).toBeNull();
    });

    it('classifies modern movies with tmdb_id >= 900000 as movie tickets, not event passes (S1-BUG-01)', async () => {
      const modernMovieBooking = {
        id: 'mov-uuid-900k',
        booking_code: 'RL-DOOM99',
        showtime_key: '1003596:kkr_1:2026-12-18:1845',
        tmdb_id: 1003596,
        movie_title: 'Avengers: Doomsday',
        theater_name: 'Mahalakshmi Cinemas',
        city_name: 'Kallakurichi',
        show_label: '2026-12-18 • 06:45 PM (Dolby Atmos)',
        seat_ids: ['E6', 'E7'],
        total_inr: 380,
        status: 'reserved',
      };

      const movieDisplay = getReservationDisplayInfo(modernMovieBooking);
      expect(movieDisplay.isEventPass).toBe(false);
      expect(movieDisplay.badgeLabel).toBe('ACTIVE M-TICKET');
      expect(movieDisplay.fieldLabel).toBe('Seats');
      expect(movieDisplay.valueText).toBe('E6, E7');

      const legacyEventBooking = {
        showtime_key: 'evt_isai_chennai_2026-12-19',
        tmdb_id: 900000,
        show_label: 'Sat, 19 Dec • 06:30 PM (Fan Zone Standing)',
        seat_ids: ['A1'],
      };
      expect(getReservationDisplayInfo(legacyEventBooking).isEventPass).toBe(true);

      const limit = vi.fn().mockResolvedValue({ data: [modernMovieBooking], error: null });
      const order = vi.fn().mockReturnValue({ limit });
      const eqUser = vi.fn().mockReturnValue({ order });
      const select = vi.fn().mockReturnValue({ eq: eqUser });
      mockFrom.mockImplementation((table) => (table === 'seat_bookings' ? { select } : {}));

      render(<MyTicketsModal onClose={vi.fn()} />);
      await waitFor(() => {
        expect(screen.getByText('Avengers: Doomsday')).toBeDefined();
      });
      expect(screen.getByText('ACTIVE M-TICKET')).toBeDefined();
      expect(screen.getByText('E6, E7')).toBeDefined();
      expect(screen.queryByText('ACTIVE EVENT PASS')).toBeNull();
    });

    it('preserves event date, non-Tamil event language, and non-duplicated tier in PNG metadata (S1-BUG-02)', async () => {
      const eventFmt = formatTicketShowtime('Sat, 19 Dec • 06:30 PM (Fan Zone Standing)');
      expect(eventFmt.dateTimeLine).toBe('Sat, 19 Dec | 06:30 PM');
      expect(eventFmt.formatLine).toBe('Fan Zone Standing');

      const bengaluruEventBooking = {
        booking_code: 'RL-BLR101',
        showtime_key: 'evt_bengaluru_tech_comedy_2026-12-26',
        tmdb_id: 900007,
        movie_title: 'Koramangala Arena Live — Stand-Up All Stars',
        theater_name: 'MLR Convention Centre, Whitefield',
        city_name: 'Bengaluru',
        show_label: 'Sat, 26 Dec • 08:00 PM (VIP Front Stage)',
        seat_ids: ['D1', 'D2'],
        total_inr: 2598,
      };

      const eventMeta = resolveTicketCanvasMeta(bengaluruEventBooking);
      expect(eventMeta.resolvedLanguage).toBe('English / Hindi');
      expect(eventMeta.dateTimeLine).toBe('Sat, 26 Dec | 08:00 PM');
      expect(eventMeta.formatLine).toBe('VIP Front Stage');
      expect(eventMeta.centerTitle).toBe('LIVE EVENT PASS');
      expect(eventMeta.countLine).toBe('2 Passes');
      expect(eventMeta.detailLine).toBe('VIP FRONT STAGE');

      const unknownEventMeta = resolveTicketCanvasMeta({
        showtime_key: 'evt_unknown_custom_2026-12-30',
        movie_title: 'Custom Live Concert',
        show_label: 'Wed, 30 Dec • 07:00 PM (Silver)',
        seat_ids: ['A1'],
      });
      expect(unknownEventMeta.resolvedLanguage).toBe('Live Event');

      const movieMeta = resolveTicketCanvasMeta({
        showtime_key: '1003596:kkr_1:2026-12-18:1845',
        tmdb_id: 1003596,
        movie_title: 'Avengers: Doomsday',
        show_label: '2026-12-18 • 06:45 PM (Dolby Atmos)',
        seat_ids: ['E6', 'E7'],
      });
      expect(movieMeta.resolvedLanguage).toBe('Tamil');
      expect(movieMeta.centerTitle).toBe('SCREEN 1');
      expect(movieMeta.detailLine).toBe('EXECUTIVE - E6, E7');

      const drawnTexts = [];
      const mockCtx = {
        fillStyle: '',
        strokeStyle: '',
        font: '',
        lineWidth: 1,
        textAlign: 'left',
        fillRect: vi.fn(),
        fillText: vi.fn((txt) => drawnTexts.push(String(txt))),
        beginPath: vi.fn(),
        moveTo: vi.fn(),
        lineTo: vi.fn(),
        quadraticCurveTo: vi.fn(),
        closePath: vi.fn(),
        fill: vi.fn(),
        stroke: vi.fn(),
        clip: vi.fn(),
        arc: vi.fn(),
        save: vi.fn(),
        restore: vi.fn(),
        translate: vi.fn(),
        rotate: vi.fn(),
        setLineDash: vi.fn(),
        measureText: vi.fn((t) => ({ width: String(t).length * 9 })),
        createLinearGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
      };
      const origCreateElement = document.createElement.bind(document);
      const createSpy = vi.spyOn(document, 'createElement').mockImplementation((tag) => {
        if (tag === 'canvas') {
          return {
            width: 0,
            height: 0,
            getContext: () => mockCtx,
            toBlob: (cb) => cb(new Blob(['png'], { type: 'image/png' })),
          };
        }
        return origCreateElement(tag);
      });
      const origCreateObj = URL.createObjectURL;
      const origRevokeObj = URL.revokeObjectURL;
      URL.createObjectURL = vi.fn(() => 'blob:mock-url');
      URL.revokeObjectURL = vi.fn();

      try {
        const ok = await downloadTicketImage(bengaluruEventBooking);
        expect(ok).toBe(true);
        expect(drawnTexts).toContain('English / Hindi • VIP Front Stage');
        expect(drawnTexts).toContain('Sat, 26 Dec | 08:00 PM');
        expect(drawnTexts).toContain('LIVE EVENT PASS');
        expect(drawnTexts).toContain('VIP FRONT STAGE');
        expect(drawnTexts.some((t) => t.includes('Tamil'))).toBe(false);
        expect(drawnTexts.some((t) => /\(VIP Front Stage\).*\(VIP Front Stage\)/.test(t))).toBe(false);
      } finally {
        createSpy.mockRestore();
        URL.createObjectURL = origCreateObj;
        URL.revokeObjectURL = origRevokeObj;
      }
    });

    it('hides reached/passed showtimes for today while showing all slots for tomorrow and day after tomorrow', () => {
      expect(parseSlotMinutes('10:30 AM')).toBe(630);
      expect(parseSlotMinutes('02:15 PM')).toBe(855);
      expect(parseSlotMinutes('10:15 PM')).toBe(1335);

      // Before 10:30 AM (10:29 AM) -> all 4 shows still open today
      const morningBefore = new Date(2026, 11, 19, 10, 29, 0);
      expect(getAvailableShowSlots(DEFAULT_SHOW_SLOTS, '2026-12-19', morningBefore).map((s) => s.id)).toEqual([
        '1030',
        '1415',
        '1845',
        '2215',
      ]);

      // Exactly at 10:30 AM -> 10:30 AM show has started and is removed for today
      const exactMorning = new Date(2026, 11, 19, 10, 30, 0);
      expect(isShowSlotAvailable(DEFAULT_SHOW_SLOTS[0], '2026-12-19', exactMorning)).toBe(false);
      expect(getAvailableShowSlots(DEFAULT_SHOW_SLOTS, '2026-12-19', exactMorning).map((s) => s.id)).toEqual([
        '1415',
        '1845',
        '2215',
      ]);

      // At 1:15 PM today -> Morning gone, 3 left; Tomorrow & Day After Tomorrow show all 4 including 10:30 AM
      const afternoon = new Date(2026, 11, 19, 13, 15, 0);
      expect(getAvailableShowSlots(DEFAULT_SHOW_SLOTS, '2026-12-19', afternoon).map((s) => s.id)).toEqual([
        '1415',
        '1845',
        '2215',
      ]);
      expect(getAvailableShowSlots(DEFAULT_SHOW_SLOTS, '2026-12-20', afternoon).map((s) => s.id)).toEqual([
        '1030',
        '1415',
        '1845',
        '2215',
      ]);
      expect(getAvailableShowSlots(DEFAULT_SHOW_SLOTS, '2026-12-21', afternoon).map((s) => s.id)).toEqual([
        '1030',
        '1415',
        '1845',
        '2215',
      ]);

      // At 10:30 PM today -> 0 shows left today, Tomorrow still has all 4
      const lateNight = new Date(2026, 11, 19, 22, 30, 0);
      expect(getAvailableShowSlots(DEFAULT_SHOW_SLOTS, '2026-12-19', lateNight)).toEqual([]);
      expect(getAvailableShowSlots(DEFAULT_SHOW_SLOTS, '2026-12-20', lateNight).length).toBe(4);
    });

    it('ShowtimesModal hides past today showtimes and restores 10:30 AM when switching to tomorrow', () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date(2026, 11, 19, 13, 15, 0));

      try {
        render(
          <ShowtimesModal
            movie={{ id: 1003596, title: 'Avengers: Doomsday', poster_path: '/doom.jpg', original_language: 'en' }}
            initialCityId="chennai"
            onClose={vi.fn()}
            currentUser={{ id: 'viewer-uuid-1' }}
            onRequireAuth={vi.fn()}
          />
        );

        // Today at 1:15 PM: 10:30 AM should not be shown, 02:15 PM onwards should be shown
        expect(screen.queryByText('10:30 AM')).toBeNull();
        expect(screen.getAllByText('02:15 PM').length).toBeGreaterThan(0);

        // Switch to Tomorrow (Dec 20): 10:30 AM must reappear
        const tabs = screen.getAllByRole('tab');
        const tomTab = tabs.find((t) => /TOM/i.test(t.textContent || ''));
        expect(tomTab).toBeDefined();
        fireEvent.click(tomTab);

        expect(screen.getAllByText('10:30 AM').length).toBeGreaterThan(0);
      } finally {
        vi.useRealTimers();
      }
    });

    it('allows selecting up to 12 seats in SeatSelectorView and blocks 13th seat', async () => {
      const eq = vi.fn().mockResolvedValue({ data: [], error: null });
      const select = vi.fn().mockReturnValue({ eq });
      mockFrom.mockReturnValue({ select });

      render(
        <SeatSelectorView
          movie={{ id: 1003596, title: 'Avengers: Doomsday', poster_path: '/doom.jpg', original_language: 'en' }}
          theater={{ id: 'kkr_1', name: 'Mahalakshmi Cinemas' }}
          cityDetails={{ id: 'kallakurichi', name: 'Kallakurichi' }}
          showSlot={{ id: '1845', time: '06:45 PM', format: 'Dolby Atmos' }}
          showDate="2026-12-20"
          currentUser={{ id: 'viewer-uuid-1' }}
          onBack={vi.fn()}
          onClose={vi.fn()}
        />
      );

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /Seat E1 /i })).toBeDefined();
      });

      const plusBtn = screen.getByRole('button', { name: /Increase ticket count/i });
      for (let i = 0; i < 12; i++) {
        fireEvent.click(plusBtn);
      }
      fireEvent.click(screen.getByRole('button', { name: /Best Seats/i }));
      expect(screen.getByText(/12 seats\)/i)).toBeDefined();

      // Clicking a 13th seat triggers the max 12 seats warning
      fireEvent.click(screen.getByRole('button', { name: /Seat D1 /i }));
      expect(screen.getByText(/You can book up to 12 seats at one time\./i)).toBeDefined();
    });

    it('supports 2D and 3D movie formats, 3D glass pricing, and language options', () => {
      expect(GLASS_3D_SURCHARGE_INR).toBe(30);
      expect(getSeatTierPrice(190, '2D')).toBe(190);
      expect(getSeatTierPrice(190, '3D')).toBe(220);
      expect(calculateSeatsTotal(['A1', 'E6', 'H12'], '3D')).toBe(670);
      expect(getPriceRangeLabel('2D')).toBe('₹130 – ₹260');
      expect(getPriceRangeLabel('3D')).toBe('₹160 – ₹290');
      expect(getSlotFormatLabel({ format: 'Dolby Atmos' }, '3D')).toBe('3D • Dolby Atmos');
      expect(getSlotFormatLabel({ format: '2D' }, '3D')).toBe('3D');

      const opts = getMovieLanguageFormatOptions({
        original_language: 'en',
        spoken_languages: [{ iso_639_1: 'ta', english_name: 'Tamil' }],
      });
      expect(opts.map((o) => o.label)).toContain('English');
      expect(opts.map((o) => o.label)).toContain('Tamil');
      expect(opts[0].formats).toEqual(['2D', '3D']);

      expect(
        buildShowtimeKey({
          tmdbId: 1003596,
          theaterId: 'kkr_1',
          showDate: '2026-12-21',
          slotId: '1845',
          dimension: '3D',
          language: 'Tamil',
        })
      ).toBe('1003596:kkr_1:2026-12-21:1845:3d:tamil');
    });

    it('supports toggling Seat View between 2D View and 3D View and changing seat in 2D map', () => {
      const onSelectSeat = vi.fn();
      render(
        <ScreenSeatPreview
          seatId="E6"
          movie={{ id: 1003596, title: 'Avengers: Doomsday' }}
          movieDimension="3D"
          onSelectSeat={onSelectSeat}
        />
      );

      expect(screen.getByText(/Your view from E6 — drag to look around/i)).toBeDefined();
      fireEvent.click(screen.getByRole('button', { name: /2D View/i }));
      expect(screen.getByText(/2D Screen View From Seat/i)).toBeDefined();
      expect(screen.getByText(/2D Simple View/i)).toBeDefined();
      expect(screen.getByRole('img', { name: /2D top-down sightline map for seat E6/i })).toBeDefined();

      fireEvent.click(screen.getByRole('button', { name: /3D View/i }));
      expect(screen.getByText(/Your view from E6 — drag to look around/i)).toBeDefined();
    });

    it('allows switching movie 2D/3D and Language in ShowtimesModal and SeatSelectorView', async () => {
      const eq = vi.fn().mockResolvedValue({ data: [], error: null });
      mockFrom.mockReturnValue({ select: vi.fn().mockReturnValue({ eq }) });

      vi.useFakeTimers();
      vi.setSystemTime(new Date(2026, 11, 21, 9, 0, 0));
      let unmountShowtimes;
      try {
        const rendered = render(
          <ShowtimesModal
            movie={{ id: 1003596, title: 'Avengers: Doomsday', poster_path: '/doom.jpg', original_language: 'en' }}
            initialCityId="chennai"
            onClose={vi.fn()}
            currentUser={{ id: 'viewer-uuid-1' }}
            onRequireAuth={vi.fn()}
          />
        );
        unmountShowtimes = rendered.unmount;

        expect(screen.getByText(/Tickets ₹130 – ₹260/i)).toBeDefined();

        // Filters bar starts collapsed by default until opened by the user
        const filtersToggle = screen.getByRole('button', { name: /Filters/i });
        expect(filtersToggle.getAttribute('aria-expanded')).toBe('false');
        expect(screen.queryByRole('button', { name: /3D \(\+₹30 Glass\)/i })).toBeNull();

        fireEvent.click(filtersToggle);
        expect(filtersToggle.getAttribute('aria-expanded')).toBe('true');

        // Digital showtime numbers are used instead of Morning/Matinee/Evening/Night
        expect(screen.getByRole('button', { name: '02:15 PM' })).toBeDefined();
        expect(screen.queryByRole('button', { name: 'Morning' })).toBeNull();
        expect(screen.queryByRole('button', { name: 'Matinee' })).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: /3D \(\+₹30 Glass\)/i }));
        expect(screen.getByText(/Tickets ₹160 – ₹290 \(incl\. 3D Glass\)/i)).toBeDefined();

        fireEvent.click(screen.getByRole('button', { name: /Language: English/i }));
        const dialog = screen.getByRole('dialog', { name: /Select language and format/i });
        expect(dialog).toBeDefined();
      } finally {
        if (unmountShowtimes) unmountShowtimes();
        vi.useRealTimers();
      }

      render(
        <SeatSelectorView
          movie={{ id: 1003596, title: 'Avengers: Doomsday', original_language: 'ta' }}
          theater={{ id: 'kkr_1', name: 'Mahalakshmi Cinemas' }}
          cityDetails={{ id: 'kallakurichi', name: 'Kallakurichi' }}
          showSlot={{ id: '1845', time: '06:45 PM', format: 'Dolby Atmos', dimension: '3D', language: 'Tamil' }}
          showDate="2026-12-21"
          currentUser={{ id: 'viewer-uuid-1' }}
          onBack={vi.fn()}
          onClose={vi.fn()}
        />
      );

      await waitFor(() => {
        expect(screen.getByLabelText(/Seat F8 Executive ₹220 Available/i)).toBeDefined();
      });

      fireEvent.click(screen.getByRole('button', { name: /Seat F8 Executive ₹220 Available/i }));
      expect(screen.getByText(/Est\. ₹220/i)).toBeDefined();
      expect(screen.getByText(/incl\. 3D Glasses/i)).toBeDefined();

      // Switch Seat View tab -> test 2D View vs 3D View
      fireEvent.click(screen.getByRole('tab', { name: /Seat View/i }));
      fireEvent.click(screen.getByRole('button', { name: /2D View/i }));
      expect(screen.getByText(/2D Simple View/i)).toBeDefined();
    });

    it('renders Reelist booking steps, collapsible city selector, and in-seat showtime switcher', async () => {
      const eq = vi.fn().mockResolvedValue({ data: [], error: null });
      mockFrom.mockReturnValue({ select: vi.fn().mockReturnValue({ eq }) });

      vi.useFakeTimers();
      vi.setSystemTime(new Date(2026, 11, 21, 9, 0, 0));
      let unmountShowtimes;
      try {
        const rendered = render(
          <ShowtimesModal
            movie={{ id: 1003596, title: 'Avengers: Doomsday', poster_path: '/doom.jpg', original_language: 'en' }}
            initialCityId="chennai"
            onClose={vi.fn()}
            currentUser={{ id: 'viewer-uuid-1' }}
            onRequireAuth={vi.fn()}
          />
        );
        unmountShowtimes = rendered.unmount;

        expect(screen.getByLabelText(/Booking progress/i)).toBeDefined();
        expect(screen.getByRole('button', { name: /Change City/i })).toBeDefined();
        expect(screen.queryByPlaceholderText(/Search city or district/i)).toBeNull();
        expect(screen.queryByLabelText(/Filter showtime states/i)).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: /Change City/i }));
        const citySearchInp = screen.getByPlaceholderText(/Search city or district/i);
        expect(citySearchInp).toBeDefined();
        fireEvent.change(citySearchInp, { target: { value: 'karaikal' } });
        expect(screen.getByRole('option', { name: /Karaikal/i })).toBeDefined();
      } finally {
        if (unmountShowtimes) unmountShowtimes();
        vi.useRealTimers();
      }

      const onSelectSlot = vi.fn();
      render(
        <SeatSelectorView
          movie={{ id: 1003596, title: 'Avengers: Doomsday', original_language: 'ta' }}
          theater={{ id: 'kkr_1', name: 'Mahalakshmi Cinemas' }}
          cityDetails={{ id: 'kallakurichi', name: 'Kallakurichi' }}
          showSlot={{ id: '1845', time: '06:45 PM', format: 'Dolby Atmos', dimension: '2D', language: 'Tamil' }}
          availableSlots={DEFAULT_SHOW_SLOTS}
          onSelectSlot={onSelectSlot}
          showDate="2026-12-21"
          currentUser={{ id: 'viewer-uuid-1' }}
          onBack={vi.fn()}
          onClose={vi.fn()}
        />
      );

      await waitFor(() => {
        expect(screen.getByRole('group', { name: /Switch showtime/i })).toBeDefined();
      });
      fireEvent.click(screen.getByRole('button', { name: '10:30 AM' }));
      expect(onSelectSlot).toHaveBeenCalledWith(expect.objectContaining({ id: '1030', time: '10:30 AM' }));
    });

    it('pulls camera behind selected seat on zoom out to reveal seated person and tightens eye-level FOV', () => {
      const eyePose = getSeatCameraPose('E6', 0, 0, 1);
      const pulledPose = getSeatCameraPose('E6', 0, 0, 0.55);

      expect(eyePose.isPulledBack).toBe(false);
      expect(eyePose.fovScale).toBeGreaterThan(1);
      expect(pulledPose.isPulledBack).toBe(true);
      expect(pulledPose.eye.z).toBeGreaterThan(eyePose.eye.z + 1.5);
      expect(pulledPose.eye.y).toBeGreaterThan(eyePose.eye.y + 0.5);

      render(
        <ScreenSeatPreview
          movie={{ id: 1003596, title: 'Avengers: Doomsday' }}
          theaterName="Mahalakshmi Cinemas"
          selectedSeats={['E6']}
          previewSeat="E6"
          initialViewMode="seat"
        />
      );

      expect(screen.getByText(/Your view from E6 — drag to look around/i)).toBeDefined();
      fireEvent.click(screen.getByRole('button', { name: /Zoom out stage/i }));
      expect(screen.getByText(/Seated viewer in E6/i)).toBeDefined();
      fireEvent.click(screen.getByRole('button', { name: /Zoom in stage/i }));
      expect(screen.getByText(/Your view from E6 — drag to look around/i)).toBeDefined();
    });

    it('provides Light and Dark lighting modes in 3D view and keeps Seat switcher clickable from Hall mode', async () => {
      const eqSeats = vi.fn().mockResolvedValue({ data: [], error: null });
      mockFrom.mockReturnValue({ select: vi.fn().mockReturnValue({ eq: eqSeats }) });

      const onReqSeat = vi.fn();
      const onReqHall = vi.fn();

      const { unmount } = render(
        <ScreenSeatPreview
          seatId="E6"
          movie={{ id: 1003596, title: 'Avengers: Doomsday' }}
          cameraMode="hall"
          onRequestSeatView={onReqSeat}
          onRequestHallView={onReqHall}
        />
      );

      const darkBtn = screen.getByRole('button', { name: /^Dark$/i });
      const lightBtn = screen.getByRole('button', { name: /^Light$/i });
      expect(darkBtn.getAttribute('aria-pressed')).toBe('true');
      expect(lightBtn.getAttribute('aria-pressed')).toBe('false');

      fireEvent.click(lightBtn);
      expect(lightBtn.getAttribute('aria-pressed')).toBe('true');
      expect(darkBtn.getAttribute('aria-pressed')).toBe('false');

      // Clicking Seat from Hall mode invokes onRequestSeatView even after pointerdown
      const seatBtn = screen.getByRole('button', { name: /^Seat$/i });
      fireEvent.pointerDown(seatBtn);
      fireEvent.click(seatBtn);
      expect(onReqSeat).toHaveBeenCalledTimes(1);
      unmount();
    });

    it('uses verified real theater seat capacities & multi-screen layouts (Raja Talkies 488, Sathyam 948, Rohini 624)', async () => {
      const raja = getTheaterSeatLayout({ id: 'kallakurichi-th-3', name: 'Raja Talkies' });
      expect(raja.totalSeats).toBe(488);
      expect(raja.isVerifiedVenueSpec).toBe(true);
      expect(raja.seatById.has('S28')).toBe(true);

      const sathyamScreens = getTheaterScreens({ id: 'chennai-th-11', name: 'PVR Sathyam Cinemas, Royapettah' });
      expect(sathyamScreens[0].totalSeats).toBe(948);
      expect(sathyamScreens[1].totalSeats).toBe(566);

      const rohini = getTheaterSeatLayout({ id: 'chennai-th-2', name: 'Rohini Silver Screens' });
      expect(rohini.totalSeats).toBe(624);

      expect(sanitizeSeatIds(['s28', 'v8', 'Z99'])).toEqual(['S28', 'V8']);

      const eqSeats = vi.fn().mockResolvedValue({ data: [], error: null });
      mockFrom.mockReturnValue({ select: vi.fn().mockReturnValue({ eq: eqSeats }) });

      render(
        <SeatSelectorView
          movie={{ id: 1003596, title: 'Avengers: Doomsday' }}
          theater={{ id: 'kallakurichi-th-3', name: 'Raja Talkies', format: '4K Laser • Dolby Atmos' }}
          cityDetails={{ id: 'kallakurichi', name: 'Kallakurichi' }}
          showSlot={{ id: '1845', time: '06:45 PM', format: 'Dolby Atmos' }}
          showDate="2026-12-25"
          currentUser={{ id: 'viewer-uuid-1' }}
          onBack={vi.fn()}
          onClose={vi.fn()}
        />
      );

      await waitFor(() => {
        expect(screen.getByText(/488 Seats \(19 rows\)/i)).toBeDefined();
      });
      expect(screen.getByLabelText(/Seat S28 Royal Sofa Box/i)).toBeDefined();
    });
  });
});
