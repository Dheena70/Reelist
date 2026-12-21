import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import fs from 'node:fs';
import path from 'node:path';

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

import { parseAppRoute, resolveCityIdFromSlug } from '../utils/cityRoutes.js';
import {
  getTheatersForCity,
  getCityDetails,
  getStateForCity,
  getCitiesForState,
  INDIAN_STATES,
  ALL_CITIES,
  TAMIL_NADU_CITIES,
  METRO_CITIES,
} from '../data/theaters.js';
import { evaluatePromoCode } from '../utils/offers.js';
import { getUpcomingEvents } from '../data/events.js';
import EventsSection from '../components/EventsSection.jsx';
import DistrictTheatersBoard from '../components/DistrictTheatersBoard.jsx';
import CityPickerModal from '../components/CityPickerModal.jsx';

describe('City SEO Routing, Promo Offers & Live Events', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetSession.mockResolvedValue({
      data: { session: { user: { id: 'viewer-uuid-1' } } },
    });
  });

  it('parses city movie routes, events route, and handles slugs accurately', () => {
    expect(resolveCityIdFromSlug('chennai')).toBe('chennai');
    expect(resolveCityIdFromSlug('tiruchirappalli')).toBe('trichy');
    expect(resolveCityIdFromSlug('ooty')).toBe('nilgiris');
    expect(resolveCityIdFromSlug('bangalore')).toBe('bengaluru');
    expect(resolveCityIdFromSlug('delhi')).toBe('delhi-ncr');

    expect(parseAppRoute('/movies/chennai', '')).toMatchObject({
      type: 'city_movies',
      cityId: 'chennai',
    });
    expect(parseAppRoute('/movies/bengaluru', '')).toMatchObject({
      type: 'city_movies',
      cityId: 'bengaluru',
    });
    expect(parseAppRoute('/events', '')).toEqual({
      type: 'section',
      section: 'events',
    });
    expect(parseAppRoute('/stream', '')).toEqual({
      type: 'section',
      section: 'stream',
    });
    expect(parseAppRoute('/in-theatres', '')).toEqual({
      type: 'section',
      section: 'now_playing',
    });

    expect(ALL_CITIES.length).toBe(TAMIL_NADU_CITIES.length + METRO_CITIES.length);
    expect(METRO_CITIES.length).toBeGreaterThanOrEqual(7);
    expect(getTheatersForCity('mumbai').some((t) => /PVR ICON/i.test(t.name))).toBe(true);
    expect(getTheatersForCity('hyderabad').some((t) => /AMB Cinemas/i.test(t.name))).toBe(true);
  });

  it('evaluates promo and bank codes accurately with minimum order enforcement', () => {
    const validFlat = evaluatePromoCode('REELIST50', { seatSubtotal: 380, snacksSubtotal: 0 });
    expect(validFlat.valid).toBe(true);
    expect(validFlat.discountInr).toBe(50);
    expect(validFlat.finalTotal).toBe(330);

    const tooLow = evaluatePromoCode('HDFC15', { seatSubtotal: 250, snacksSubtotal: 0 });
    expect(tooLow.valid).toBe(false);
    expect(tooLow.reason).toContain('400');

    const snackOffer = evaluatePromoCode('SNACK25', { seatSubtotal: 300, snacksSubtotal: 200 });
    expect(snackOffer.valid).toBe(true);
    expect(snackOffer.discountInr).toBe(50);
    expect(snackOffer.finalTotal).toBe(450);

    const noSnacks = evaluatePromoCode('SNACK25', { seatSubtotal: 300, snacksSubtotal: 0 });
    expect(noSnacks.valid).toBe(false);
  });

  it('filters live events by category and reserves an event M-Ticket pass with promo applied', async () => {
    const eqSeats = vi.fn().mockResolvedValue({ data: [], error: null });
    const selectOccupied = vi.fn().mockReturnValue({ eq: eqSeats });
    const maybeSingle = vi.fn().mockResolvedValue({
      data: {
        id: 'evt-booking-1',
        booking_code: 'RL-EVT100',
        movie_title: 'Isai Live in Concert — Anirudh & Friends Tour',
        theater_name: 'YMCA Grounds, Nandanam',
        city_name: 'Chennai',
        show_label: 'Sat, 19 Dec • 06:30 PM (Fan Zone Standing)',
        seat_ids: ['A1'],
        total_inr: 949,
      },
      error: null,
    });
    const select = vi.fn().mockReturnValue({ maybeSingle });
    const insert = vi.fn().mockReturnValue({ select });
    mockFrom.mockImplementation((table) => {
      if (table === 'showtime_occupied_seats') return { select: selectOccupied };
      if (table === 'seat_bookings') return { insert };
      return {};
    });

    render(<EventsSection currentUser={{ id: 'viewer-uuid-1' }} onRequireAuth={vi.fn()} />);

    fireEvent.click(screen.getByRole('tab', { name: /Concerts & Music/i }));
    expect(screen.getByText(/Isai Live in Concert/i)).toBeDefined();

    const passButtons = screen.getAllByRole('button', { name: /Book Passes/i });
    fireEvent.click(passButtons[0]);

    // Apply REELIST50 on ₹999 pass -> ₹949
    fireEvent.click(screen.getByRole('button', { name: 'REELIST50' }));
    expect(screen.getByText(/Saved ₹50/i)).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: /Confirm Event M-Ticket/i }));
    await waitFor(() => {
      expect(screen.getByText(/RL-EVT100/)).toBeDefined();
    });
    expect(screen.getByText(/Fan Zone Standing • 1 Pass/i)).toBeDefined();
    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({
        tmdb_id: 900001,
      })
    );
  });

  it('generates rolling future dates for LIVE_EVENTS so schedules never expire (C-03)', () => {
    const feb2027 = new Date(2027, 1, 10);
    const futureEvents = getUpcomingEvents(feb2027);
    expect(futureEvents.length).toBeGreaterThanOrEqual(10);
    expect(futureEvents[0].isoDate).toBe('2027-02-11');
    expect(futureEvents[0].dateLabel).toContain('11 Feb');
    const codeIds = futureEvents.map((e) => e.eventCodeId);
    expect(new Set(codeIds).size).toBe(futureEvents.length);
  });

  it('sitemap.xml includes city movie URLs and /events alongside vercel.json SPA rewrites', () => {
    const sitemap = fs.readFileSync(path.join(process.cwd(), 'public', 'sitemap.xml'), 'utf8');
    expect(sitemap).toContain('https://reelist-ufzq.vercel.app/movies/chennai');
    expect(sitemap).toContain('https://reelist-ufzq.vercel.app/movies/madurai');
    expect(sitemap).toContain('https://reelist-ufzq.vercel.app/events');

    const vercel = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'vercel.json'), 'utf8'));
    expect(Array.isArray(vercel.rewrites)).toBe(true);
    expect(vercel.rewrites[0].destination).toBe('/index.html');
  });

  it('maps all 28 Indian states and 8 union territories (36 total), removes closed Geetha Navanithan theater, and renders active cinemas board', () => {
    expect(INDIAN_STATES.length).toBe(36);
    expect(INDIAN_STATES.filter((s) => s.type !== 'ut').length).toBe(28);
    expect(INDIAN_STATES.filter((s) => s.type === 'ut').length).toBe(8);
    expect(getStateForCity('pune').id).toBe('mh');
    expect(getCitiesForState('mh').map((c) => c.id)).toEqual(['mumbai', 'pune']);
    expect(getCitiesForState('tn').length).toBe(38);
    expect(getTheatersForCity('kallakurichi').some((t) => /Geetha Navanithan/i.test(t.name))).toBe(false);

    const onOpenTheaterSlot = vi.fn();
    render(
      <DistrictTheatersBoard
        cityDetails={getCityDetails('kallakurichi')}
        stateDetails={getStateForCity('kallakurichi')}
        movies={[
          { id: 701, title: 'Tamil Blockbuster', original_language: 'ta', poster_path: '/ta.jpg', vote_average: 8.2, popularity: 100 },
          { id: 702, title: 'English Action', original_language: 'en', poster_path: '/en.jpg', vote_average: 7.4, popularity: 80 },
        ]}
        currentUser={{ id: 'viewer-uuid-1' }}
        onSelectMovie={vi.fn()}
        onOpenShowtimes={vi.fn()}
        onOpenTheaterSlot={onOpenTheaterSlot}
      />
    );

    expect(screen.getAllByText('Avengers: Doomsday').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Love Bite').length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('tab', { name: /Cinemas \(13\)/i }));
    expect(screen.getByText('Mahalakshmi Cinemas')).toBeDefined();
    expect(screen.getByText('Lena Cine Space')).toBeDefined();
    expect(screen.queryByText(/Geetha Navanithan/i)).toBeNull();

    const showButtons = screen.getAllByRole('button', { name: /Showtimes & Seats/i });
    fireEvent.click(showButtons[0]);
    expect(onOpenTheaterSlot).toHaveBeenCalledWith(
      expect.objectContaining({
        theater: expect.objectContaining({ name: 'Mahalakshmi Cinemas' }),
      })
    );
  });

  it('includes Karaikal, Puducherry, Yanam under Puducherry UT and splits Silvassa, Daman, Diu with verified cinemas', () => {
    expect(getCitiesForState('py').map((c) => c.id)).toEqual(['puducherry', 'karaikal', 'yanam']);
    expect(getCitiesForState('dn').map((c) => c.id)).toEqual(['silvassa', 'daman', 'diu']);

    expect(resolveCityIdFromSlug('pondicherry')).toBe('puducherry');
    expect(resolveCityIdFromSlug('karaikal')).toBe('karaikal');
    expect(resolveCityIdFromSlug('hosur')).toBe('krishnagiri');
    expect(resolveCityIdFromSlug('kanniyakumari')).toBe('kanyakumari');
    expect(parseAppRoute('/movies/karaikal', '')).toMatchObject({
      type: 'city_movies',
      cityId: 'karaikal',
    });

    const karaikalTheaters = getTheatersForCity('karaikal');
    expect(karaikalTheaters.some((t) => /LA Cinema: Shamina/i.test(t.name))).toBe(true);

    const puducherryTheaters = getTheatersForCity('puducherry');
    expect(puducherryTheaters.length).toBeGreaterThanOrEqual(9);
    expect(puducherryTheaters.some((t) => /Murugaa Theatre/i.test(t.name))).toBe(true);
    expect(puducherryTheaters.find((t) => /Rathna Theatre/i.test(t.name))?.location).toContain('Anna Salai');

    render(
      <DistrictTheatersBoard
        cityDetails={getCityDetails('karaikal')}
        stateDetails={getStateForCity('karaikal')}
        movies={[{ id: 1003596, title: 'Avengers: Doomsday', original_language: 'en', poster_path: '/doom.jpg', vote_average: 8.6, popularity: 200 }]}
        currentUser={{ id: 'viewer-uuid-1' }}
        onSelectMovie={vi.fn()}
        onOpenShowtimes={vi.fn()}
        onOpenTheaterSlot={vi.fn()}
      />
    );
    expect(screen.getByText('1 Active Cinema')).toBeDefined();
    expect(screen.getByRole('tab', { name: /Cinemas \(1\)/i })).toBeDefined();
  });

  it('CityPickerModal shows Popular Cities, live city search (including Karaikal/Pondicherry), and View All Cities explorer', () => {
    const onSelectCity = vi.fn();
    const onClose = vi.fn();
    const onClearCity = vi.fn();

    render(
      <CityPickerModal
        selectedCityId="chennai"
        selectedStateId="tn"
        onSelectCity={onSelectCity}
        onSelectState={vi.fn()}
        onClearCity={onClearCity}
        onClose={onClose}
      />
    );

    expect(screen.getByText('Popular Cities')).toBeDefined();
    expect(screen.getByText('Mumbai')).toBeDefined();
    expect(screen.getByText('Chennai')).toBeDefined();

    // Expand View All Cities
    fireEvent.click(screen.getByRole('button', { name: /View All Cities/i }));
    expect(screen.getByLabelText(/Filter cities by State or Region/i)).toBeDefined();
    expect(screen.queryByText(/28 Indian States/i)).toBeNull();
    expect(screen.queryByText(/8 Union Territories/i)).toBeNull();
    expect(screen.queryByText(/36 States & UTs/i)).toBeNull();

    // Search for Karaikal
    const searchInput = screen.getByLabelText(/Search for your city/i);
    fireEvent.change(searchInput, { target: { value: 'karaikal' } });
    const karaikalBtn = screen.getByRole('button', { name: /Karaikal/i });
    expect(karaikalBtn).toBeDefined();
    fireEvent.click(karaikalBtn);

    expect(onSelectCity).toHaveBeenCalledWith('karaikal');
    expect(onClose).toHaveBeenCalled();

    // Search alias "pondicherry" finds Puducherry
    onSelectCity.mockClear();
    onClose.mockClear();
    fireEvent.change(searchInput, { target: { value: 'pondicherry' } });
    const pondyBtn = screen.getByRole('button', { name: /Puducherry/i });
    expect(pondyBtn).toBeDefined();
    fireEvent.click(pondyBtn);
    expect(onSelectCity).toHaveBeenCalledWith('puducherry');
  });

  it('DistrictTheatersBoard omits the redundant inline State/District picker card when no city is selected', () => {
    render(
      <DistrictTheatersBoard
        cityDetails={null}
        stateDetails={null}
        movies={[
          { id: 701, title: 'Tamil Blockbuster', original_language: 'ta', poster_path: '/ta.jpg', vote_average: 8.2, popularity: 100 },
        ]}
        currentUser={{ id: 'viewer-uuid-1' }}
        onSelectMovie={vi.fn()}
        onOpenShowtimes={vi.fn()}
      />
    );

    expect(screen.getAllByText('Tamil Blockbuster').length).toBeGreaterThan(0);
    expect(screen.queryByText(/Select Your State & District/i)).toBeNull();
    expect(screen.queryByText(/28 Indian States/i)).toBeNull();
    expect(screen.queryByText(/8 Union Territories/i)).toBeNull();
  });
});
