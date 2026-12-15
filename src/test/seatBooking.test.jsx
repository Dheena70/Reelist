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
  MAX_SEATS_PER_BOOKING,
} from '../utils/seatLayout.js';
import {
  sanitizeSeatIds,
  getOccupiedSeats,
  createReservation,
  cancelReservation,
} from '../api/bookings.js';
import ScreenSeatPreview from '../components/ScreenSeatPreview.jsx';
import SeatSelectorView from '../components/SeatSelectorView.jsx';
import MyTicketsModal from '../components/MyTicketsModal.jsx';
import { buildQrMatrix, formatTicketShowtime } from '../utils/ticketCanvas.js';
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
    it('sanitizes, deduplicates, and caps seats at MAX_SEATS_PER_BOOKING', () => {
      const cleaned = sanitizeSeatIds(['a1', 'A1', 'E6', 'INVALID', 'C1', 'C2', 'C3', 'C4', 'C5']);
      expect(cleaned.length).toBe(MAX_SEATS_PER_BOOKING);
      expect(cleaned).not.toContain('INVALID');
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
      expect(screen.getByText(/Prime Center Sweet Spot/i)).toBeDefined();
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

      // Switch to 3D Hall tab (single clean switcher, no duplicate inner toggle)
      fireEvent.click(screen.getByRole('tab', { name: /3D Hall/i }));
      expect(screen.getByText(/3D Auditorium • Drag to orbit/i)).toBeDefined();
      expect(screen.queryByRole('group', { name: /3D Camera View/i })).toBeNull();

      // Switch to Seat View tab
      fireEvent.click(screen.getByRole('tab', { name: /Seat View/i }));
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
  });
});
