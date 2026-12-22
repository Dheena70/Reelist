import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import {
  MOVIE_LANGUAGE_CHIPS,
  MOVIE_GENRE_CHIPS,
  MOVIE_FORMAT_CHIPS,
  filterMoviesBySelections,
  getSelectedFormatDimension,
} from '../data/movieFilters.js';
import DistrictTheatersBoard from '../components/DistrictTheatersBoard.jsx';

describe('Movies Filters Sidebar & Quick Language Strip', () => {
  const sampleMovies = [
    {
      id: 1,
      title: 'Avengers: Doomsday',
      original_language: 'en',
      genre_ids: [28, 12, 878],
      poster_path: '/doom.jpg',
      popularity: 95,
    },
    {
      id: 2,
      title: 'Love Bite',
      original_language: 'ta',
      genre_ids: [35, 10749],
      poster_path: '/love.jpg',
      popularity: 80,
    },
    {
      id: 3,
      title: 'King',
      original_language: 'hi',
      genre_ids: [28, 53],
      poster_path: '/king.jpg',
      popularity: 88,
    },
  ];

  it('filters movies accurately by Language (including dubbed_languages) and Genre chips and resolves 2D/3D format', () => {
    expect(MOVIE_LANGUAGE_CHIPS.length).toBeGreaterThanOrEqual(12);
    expect(MOVIE_GENRE_CHIPS.length).toBeGreaterThanOrEqual(15);
    expect(MOVIE_FORMAT_CHIPS.map((f) => f.label)).toContain('IMAX 3D');

    const withDubs = [
      { ...sampleMovies[0], dubbed_languages: ['en', 'ta', 'hi', 'te'] },
      sampleMovies[1],
      sampleMovies[2],
    ];
    expect(filterMoviesBySelections(withDubs, { languages: ['ta'] })).toHaveLength(2);
    expect(filterMoviesBySelections(sampleMovies, { languages: ['ta'] })).toHaveLength(1);
    expect(filterMoviesBySelections(sampleMovies, { genreIds: [28] })).toHaveLength(2);
    expect(filterMoviesBySelections(sampleMovies, { languages: ['hi'], genreIds: [53] })).toHaveLength(1);
    expect(filterMoviesBySelections(sampleMovies, { languages: ['ta'], genreIds: [878] })).toHaveLength(0);

    expect(getSelectedFormatDimension(['2D'])).toBe('2D');
    expect(getSelectedFormatDimension(['IMAX_3D'])).toBe('3D');
    expect(getSelectedFormatDimension([])).toBeNull();
  });

  it('renders Filters sidebar, top language strip, Coming Soon link, and Browse by Cinemas in DistrictTheatersBoard', () => {
    const onCatalogLanguageChange = vi.fn();
    const onOpenComingSoon = vi.fn();
    const onOpenShowtimes = vi.fn();

    render(
      <DistrictTheatersBoard
        cityDetails={{ id: 'chennai', name: 'Chennai', tamilName: 'சென்னை' }}
        stateDetails={{ id: 'tn', name: 'Tamil Nadu', preferredLanguages: ['ta', 'en'] }}
        movies={sampleMovies}
        currentUser={{ id: 'u1' }}
        catalogLanguage="all"
        onCatalogLanguageChange={onCatalogLanguageChange}
        onOpenComingSoon={onOpenComingSoon}
        onOpenShowtimes={onOpenShowtimes}
      />
    );

    expect(screen.getByText('Movies In Chennai')).toBeDefined();
    // Sidebar filters stay collapsed until user clicks Filters
    expect(screen.queryByRole('complementary', { name: /Movie Filters/i })).toBeNull();
    const filterToggle = screen.getByRole('button', { name: /Filters/i });
    expect(filterToggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(filterToggle);
    expect(filterToggle.getAttribute('aria-expanded')).toBe('true');

    expect(screen.getByRole('heading', { name: /Filters/i })).toBeDefined();
    expect(screen.getByText('Languages')).toBeDefined();
    expect(screen.getByText('Genres')).toBeDefined();
    expect(screen.getByText('Format')).toBeDefined();

    // Filter by Genre -> Comedy (Love Bite)
    fireEvent.click(screen.getByRole('button', { name: 'Comedy' }));
    expect(screen.getByText('Love Bite')).toBeDefined();
    expect(screen.queryByText('King')).toBeNull();

    // Select 3D Format + Tamil Language chip from quick strip
    fireEvent.click(screen.getByRole('button', { name: '3D' }));
    const tamilButtons = screen.getAllByRole('button', { name: 'Tamil' });
    fireEvent.click(tamilButtons[0]);
    expect(onCatalogLanguageChange).toHaveBeenCalledWith('ta');

    // Coming Soon link
    fireEvent.click(screen.getByRole('button', { name: /Explore Upcoming Movies/i }));
    expect(onOpenComingSoon).toHaveBeenCalled();

    // Browse by Cinemas switches board to cinema directory
    fireEvent.click(screen.getByRole('button', { name: /Browse by Cinemas/i }));
    expect(screen.getByText(/Pick any cinema below/i)).toBeDefined();
  });
});
