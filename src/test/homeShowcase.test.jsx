import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import HomeShowcaseSections from '../components/HomeShowcaseSections.jsx';

vi.mock('../api/tmdb.js', async () => {
  const actual = await vi.importActual('../api/tmdb.js');
  return {
    ...actual,
    tmdb: {
      ...actual.tmdb,
      catalogInTheaters: vi.fn().mockResolvedValue({
        results: [
          { id: 1003596, title: 'Avengers: Doomsday', original_language: 'en', poster_path: '/doom.jpg', release_date: '2026-12-17' },
          { id: 1675315, title: 'Love Bite', original_language: 'ta', poster_path: '/lb.jpg', release_date: '2026-12-18' },
          { id: 1404362, title: 'Mr. Bhaarath', original_language: 'ta', poster_path: '/mb.jpg', release_date: '2026-12-11' },
          { id: 1648189, title: 'Arivu', original_language: 'ta', poster_path: '/ar.jpg', release_date: '2026-12-11' },
          { id: 999999, title: 'Unrelated Film', original_language: 'fr', poster_path: '/fr.jpg', release_date: '2026-12-01' },
        ],
      }),
      catalogStream: vi.fn().mockResolvedValue({
        results: [
          { id: 550, title: 'Digital Premiere Film', original_language: 'en', poster_path: '/prem.jpg' },
        ],
      }),
    },
  };
});

describe('HomeShowcaseSections Ordered Home Experience', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders ordered Home sections and focuses Recommended Movies on Kallakurichi running films', async () => {
    const onSeeAllMovies = vi.fn();
    const onOpenStream = vi.fn();
    const onOpenEventsCategory = vi.fn();

    render(
      <HomeShowcaseSections
        trendingMovies={[]}
        cityDetails={{ id: 'kallakurichi', name: 'Kallakurichi' }}
        stateDetails={{ id: 'tn', name: 'Tamil Nadu', preferredLanguages: ['ta', 'en', 'hi'] }}
        currentUser={{ id: 'u1' }}
        onSelectMovie={vi.fn()}
        onOpenShowtimes={vi.fn()}
        onSeeAllMovies={onSeeAllMovies}
        onOpenStream={onOpenStream}
        onOpenEventsCategory={onOpenEventsCategory}
        onOpenEventBooking={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Recommended Movies in Kallakurichi')).toBeDefined();
      expect(screen.getByText('Avengers: Doomsday')).toBeDefined();
      expect(screen.getByText('Love Bite')).toBeDefined();
      expect(screen.getByText('Mr. Bhaarath')).toBeDefined();
      expect(screen.getByText('Arivu')).toBeDefined();
      expect(screen.getByText('Digital Premiere Film')).toBeDefined();
    });

    expect(screen.queryByText('Unrelated Film')).toBeNull();
    expect(screen.getByText('The Best Of Live Events')).toBeDefined();
    expect(screen.getByText('Premieres')).toBeDefined();
    expect(screen.getByText('Your Music Studio')).toBeDefined();
    expect(screen.getByText('Popular Events, Comedy & Stage Plays')).toBeDefined();
    expect(screen.getByText('Top Games & Sport Events')).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: /Explore Stream/i }));
    expect(onOpenStream).toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /MUSIC SHOWS/i }));
    expect(onOpenEventsCategory).toHaveBeenCalledWith('concert');
  });

  it('filters Recommended Movies when language filter is passed from Home Filters', async () => {
    render(
      <HomeShowcaseSections
        trendingMovies={[]}
        cityDetails={{ id: 'kallakurichi', name: 'Kallakurichi' }}
        stateDetails={{ id: 'tn', name: 'Tamil Nadu', preferredLanguages: ['ta', 'en', 'hi'] }}
        selectedLanguages={['en']}
        selectedGenreIds={[]}
        currentUser={{ id: 'u1' }}
        onSelectMovie={vi.fn()}
        onOpenShowtimes={vi.fn()}
        onSeeAllMovies={vi.fn()}
        onOpenStream={vi.fn()}
        onOpenEventsCategory={vi.fn()}
        onOpenEventBooking={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Avengers: Doomsday')).toBeDefined();
    });
    expect(screen.queryByText('Love Bite')).toBeNull();
  });
});
