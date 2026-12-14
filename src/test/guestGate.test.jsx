import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import MovieCard from '../components/MovieCard.jsx';

describe('Guest View vs Authenticated MovieCard', () => {
  const sampleMovie = {
    id: 550,
    title: 'Fight Club',
    release_date: '1999-10-15',
    poster_path: '/poster.jpg',
    vote_average: 8.4,
    original_language: 'en',
  };

  it('renders only poster artwork when isGuestPreview=true (before login)', () => {
    const onSelect = vi.fn();
    render(
      <MovieCard
        movie={sampleMovie}
        onSelect={onSelect}
        onOpenShowtimes={vi.fn()}
        showShowtimes={true}
        isGuestPreview={true}
        index={0}
      />
    );

    expect(screen.getByAltText('Fight Club official theatrical poster')).toBeDefined();
    expect(screen.queryByText('Fight Club')).toBeNull();
    expect(screen.queryByText('Showtimes')).toBeNull();
    expect(screen.queryByText('Trailer')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Sign in to view Fight Club/i }));
    expect(onSelect).toHaveBeenCalledWith(sampleMovie);
  });

  it('renders full metadata and Showtimes button when signed in (isGuestPreview=false)', () => {
    const onOpenShowtimes = vi.fn();
    render(
      <MovieCard
        movie={sampleMovie}
        onSelect={vi.fn()}
        onOpenShowtimes={onOpenShowtimes}
        showShowtimes={true}
        isGuestPreview={false}
        index={0}
      />
    );

    expect(screen.getByText('Fight Club')).toBeDefined();
    expect(screen.getByText('Trailer')).toBeDefined();
    const showtimesBtn = screen.getByRole('button', { name: /Showtimes/i });
    expect(showtimesBtn).toBeDefined();

    fireEvent.click(showtimesBtn);
    expect(onOpenShowtimes).toHaveBeenCalledWith(sampleMovie);
  });

  it('never renders Showtimes button for TV series cards even when signed in', () => {
    const tvShow = {
      id: 1399,
      media_type: 'tv',
      name: 'Signal',
      first_air_date: '2016-01-22',
      poster_path: '/signal.jpg',
      vote_average: 8.1,
      original_language: 'ko',
    };

    render(
      <MovieCard
        movie={tvShow}
        onSelect={vi.fn()}
        onOpenShowtimes={vi.fn()}
        showShowtimes={true}
        isGuestPreview={false}
        index={0}
      />
    );

    expect(screen.getByText('Signal')).toBeDefined();
    expect(screen.getByText('Series')).toBeDefined();
    expect(screen.queryByText('Showtimes')).toBeNull();
  });
});
