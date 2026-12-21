import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import {
  resolveCityRunningMovies,
  CITY_RUNNING_SLATES,
} from '../data/cityRunningMovies.js';
import DistrictTheatersBoard from '../components/DistrictTheatersBoard.jsx';

vi.mock('../api/tmdb.js', async () => {
  const actual = await vi.importActual('../api/tmdb.js');
  return {
    ...actual,
    tmdb: {
      ...actual.tmdb,
      details: vi.fn((id) => Promise.resolve({ id })),
    },
  };
});

describe('City-Specific Running Movies & Direct Theater Lookup', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows only verified running movies for Kallakurichi and Karaikal', () => {
    expect(CITY_RUNNING_SLATES.kallakurichi).toEqual([1003596, 1675315, 1404362, 1648189]);
    const extraGlobalMovies = [
      { id: 999001, title: 'Random Unrelated Hollywood Movie', original_language: 'en', poster_path: '/x.jpg' },
      { id: 999002, title: 'Random Japanese Anime', original_language: 'ja', poster_path: '/y.jpg' },
    ];

    const kallakurichiFilms = resolveCityRunningMovies(
      { id: 'kallakurichi', name: 'Kallakurichi' },
      { id: 'tn', name: 'Tamil Nadu', preferredLanguages: ['ta', 'en'] },
      extraGlobalMovies
    );
    expect(kallakurichiFilms.map((m) => m.title)).toEqual([
      'Avengers: Doomsday',
      'Love Bite',
      'Mr. Bhaarath',
      'Arivu',
    ]);

    const karaikalFilms = resolveCityRunningMovies(
      { id: 'karaikal', name: 'Karaikal' },
      { id: 'py', name: 'Puducherry', preferredLanguages: ['ta', 'en'] },
      extraGlobalMovies
    );
    expect(karaikalFilms.map((m) => m.title)).toEqual([
      'Avengers: Doomsday',
      'Love Bite',
    ]);
  });

  it('shows strictly the 16 active running movies in Chennai and excludes ended Oct-Nov films', () => {
    const stalePool = [
      { id: 901001, title: 'O.M: Operation Mole', original_language: 'ta', release_date: '2026-11-20', poster_path: '/om.jpg' },
      { id: 901002, title: 'Appa Kutty', original_language: 'ta', release_date: '2026-11-20', poster_path: '/ak.jpg' },
      { id: 901003, title: 'Scene', original_language: 'ta', release_date: '2026-11-06', poster_path: '/sc.jpg' },
      { id: 901004, title: 'Clayface', original_language: 'en', release_date: '2026-10-23', poster_path: '/cf.jpg' },
      { id: 901005, title: 'Udta Teer', original_language: 'hi', release_date: '2026-10-23', poster_path: '/ut.jpg' },
    ];

    const chennaiFilms = resolveCityRunningMovies(
      { id: 'chennai', name: 'Chennai' },
      { id: 'tn', name: 'Tamil Nadu', preferredLanguages: ['ta', 'en'] },
      stalePool
    );

    expect(chennaiFilms).toHaveLength(16);
    expect(chennaiFilms.map((m) => m.title)).toEqual([
      'Avengers: Doomsday',
      'Dune: Part Three',
      'Love Bite',
      'King',
      'Mr. Bhaarath',
      'Makkal Kaavalan',
      'Arivu',
      'Eetha',
      'Ramayana: Rise of a Legend',
      'Athimanoharam',
      'Navoria',
      'Kannamoochi',
      'Train',
      'Godzilla Minus Zero',
      'You Can See Everything',
      'Yeh Prem Mol Liya',
    ]);
    expect(chennaiFilms.some((m) => m.title === 'O.M: Operation Mole')).toBe(false);
    expect(chennaiFilms.some((m) => m.title === 'Appa Kutty')).toBe(false);
    expect(chennaiFilms.some((m) => m.title === 'Scene')).toBe(false);
    expect(chennaiFilms.some((m) => m.title === 'Clayface')).toBe(false);
    expect(chennaiFilms.some((m) => m.title === 'Udta Teer')).toBe(false);
  });

  it('clicking a movie card in Movies In Kallakurichi immediately opens theater showtimes', () => {
    const onOpenShowtimes = vi.fn();
    const onSelectMovie = vi.fn();

    render(
      <DistrictTheatersBoard
        cityDetails={{ id: 'kallakurichi', name: 'Kallakurichi' }}
        stateDetails={{ id: 'tn', name: 'Tamil Nadu', preferredLanguages: ['ta', 'en'] }}
        movies={[]}
        currentUser={{ id: 'u1' }}
        onSelectMovie={onSelectMovie}
        onOpenShowtimes={onOpenShowtimes}
      />
    );

    expect(screen.getByText('Movies In Kallakurichi')).toBeDefined();
    expect(screen.getByText('Avengers: Doomsday')).toBeDefined();
    expect(screen.getByText('Love Bite')).toBeDefined();
    expect(screen.getByText('Mr. Bhaarath')).toBeDefined();
    expect(screen.getByText('Arivu')).toBeDefined();

    // Clicking a movie card opens onOpenShowtimes directly to list running theaters
    fireEvent.click(screen.getByRole('button', { name: /Play trailer and view details for Love Bite/i }));
    expect(onOpenShowtimes).toHaveBeenCalledWith(
      expect.objectContaining({ id: 1675315, title: 'Love Bite' }),
      expect.any(Object)
    );
    expect(onSelectMovie).not.toHaveBeenCalled();
  });
});
