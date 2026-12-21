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

    // Clicking Book Tickets triggers onOpenShowtimes for The Man with the Bag
    const bookBtn = screen.getByRole('button', { name: /Book Tickets \(2D \/ 3D\)/i });
    fireEvent.click(bookBtn);
    expect(onOpenShowtimes).toHaveBeenCalledWith(expect.objectContaining({ title: 'The Man with the Bag' }));

    // Clicking dot jumps cleanly back to Bad Day
    fireEvent.click(tab1);
    expect(tab1.getAttribute('aria-selected')).toBe('true');
  });
});
