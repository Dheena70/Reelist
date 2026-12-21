import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import SpotlightCarousel, { SPOTLIGHT_FILMS } from '../components/SpotlightCarousel.jsx';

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

  it('features Bad Day, Avengers: Doomsday, and The Man with the Bag and auto-slides smoothly', () => {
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

    // Slide 1: Bad Day
    expect(screen.getByRole('heading', { name: 'Bad Day' })).toBeDefined();

    // Auto-advance -> Slide 2: Avengers: Doomsday
    act(() => {
      vi.advanceTimersByTime(4600);
    });
    expect(screen.getByRole('heading', { name: 'Avengers: Doomsday' })).toBeDefined();

    // Click next arrow -> Slide 3: The Man with the Bag
    fireEvent.click(screen.getByRole('button', { name: /Next featured movie/i }));
    expect(screen.getByRole('heading', { name: 'The Man with the Bag' })).toBeDefined();

    // Clicking Book Tickets triggers onOpenShowtimes with active film
    fireEvent.click(screen.getByRole('button', { name: /Book Tickets \(2D \/ 3D\)/i }));
    expect(onOpenShowtimes).toHaveBeenCalledWith(expect.objectContaining({ title: 'The Man with the Bag' }));

    // Clicking dot jumps to Avengers: Doomsday
    fireEvent.click(screen.getByRole('tab', { name: /Show Avengers: Doomsday/i }));
    expect(screen.getByRole('heading', { name: 'Avengers: Doomsday' })).toBeDefined();
  });
});
