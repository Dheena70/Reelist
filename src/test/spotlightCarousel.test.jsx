import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import SpotlightCarousel, {
  SPOTLIGHT_FILMS,
  SPOTLIGHT_AUTO_SLIDE_MS,
} from '../components/SpotlightCarousel.jsx';

vi.mock('../api/tmdb.js', () => ({
  backdropUrl: (path) => (path ? `https://image.tmdb.org/t/p/w1280${path}` : null),
  posterUrl: (path) => (path ? `https://image.tmdb.org/t/p/w342${path}` : null),
  tmdb: {
    details: vi.fn((id) => Promise.resolve({ id })),
  },
}));

describe('Trending 3-Film SpotlightCarousel', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('features Bad Day, Avengers: Doomsday, and The Man with the Bag and auto-slides every 3.5 seconds', () => {
    expect(SPOTLIGHT_AUTO_SLIDE_MS).toBe(3500);
    expect(SPOTLIGHT_FILMS.map((f) => f.title)).toEqual([
      'Bad Day',
      'Avengers: Doomsday',
      'The Man with the Bag',
    ]);

    const onSelectMovie = vi.fn();
    const onOpenShowtimes = vi.fn();

    render(
      <SpotlightCarousel
        onSelectMovie={onSelectMovie}
        onOpenShowtimes={onOpenShowtimes}
      />
    );

    const tab1 = screen.getByRole('tab', { name: /Show Bad Day/i });
    const tab2 = screen.getByRole('tab', { name: /Show Avengers: Doomsday/i });
    const tab3 = screen.getByRole('tab', { name: /Show The Man with the Bag/i });

    expect(tab1.getAttribute('aria-selected')).toBe('true');

    // Auto-advance after 3.5s -> Slide 2: Avengers: Doomsday
    act(() => {
      vi.advanceTimersByTime(3500);
    });
    expect(tab2.getAttribute('aria-selected')).toBe('true');

    // Auto-advance another 3.5s -> Slide 3: The Man with the Bag
    act(() => {
      vi.advanceTimersByTime(3500);
    });
    expect(tab3.getAttribute('aria-selected')).toBe('true');

    // Slide counter (1 / 3) must not be shown
    expect(screen.queryByText('1 / 3')).toBeNull();

    // Clicking Book Tickets triggers onOpenShowtimes for The Man with the Bag without "(2D / 3D)" clutter
    const bookBtn = screen.getByRole('button', { name: /^Book Tickets$/i });
    fireEvent.click(bookBtn);
    expect(onOpenShowtimes).toHaveBeenCalledWith(expect.objectContaining({ title: 'The Man with the Bag' }));

    // Clicking dot jumps cleanly back to Bad Day
    fireEvent.click(tab1);
    expect(tab1.getAttribute('aria-selected')).toBe('true');
  });

  it('dynamically renders up to 5 live trending movies when provided and drops slide counter', () => {
    const liveFive = [
      { id: 101, title: 'Trend One', backdrop_path: '/t1.jpg', vote_average: 8.1, release_date: '2026-12-01' },
      { id: 102, title: 'Trend Two', backdrop_path: '/t2.jpg', vote_average: 7.9, release_date: '2026-12-02' },
      { id: 103, title: 'Trend Three', backdrop_path: '/t3.jpg', vote_average: 7.6, release_date: '2026-12-03' },
      { id: 104, title: 'Trend Four', backdrop_path: '/t4.jpg', vote_average: 8.4, release_date: '2026-12-04' },
      { id: 105, title: 'Trend Five', backdrop_path: '/t5.jpg', vote_average: 7.2, release_date: '2026-12-05' },
      { id: 106, title: 'Trend Six', backdrop_path: '/t6.jpg', vote_average: 7.0, release_date: '2026-12-06' },
    ];

    render(
      <SpotlightCarousel
        trendingMovies={liveFive}
        onSelectMovie={vi.fn()}
        onOpenShowtimes={vi.fn()}
      />
    );

    expect(screen.getByRole('tab', { name: /Show Trend One/i })).toBeDefined();
    expect(screen.getByRole('tab', { name: /Show Trend Five/i })).toBeDefined();
    expect(screen.queryByRole('tab', { name: /Show Trend Six/i })).toBeNull();
    expect(screen.queryByText('1 / 5')).toBeNull();
    expect(screen.queryByText(/2D \/ 3D/i)).toBeNull();
  });
});
