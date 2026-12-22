import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import SearchBar from '../components/SearchBar.jsx';
import { tmdb } from '../api/tmdb.js';

describe('SearchBar Live Movie & Actor Suggestions + Date Classification', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.spyOn(tmdb, 'suggest').mockResolvedValue({
      movies: [
        {
          id: 1145110,
          media_type: 'movie',
          title: 'King',
          original_language: 'hi',
          release_date: '2026-12-25',
          poster_path: '/king.jpg',
          isUpcoming: true,
        },
        {
          id: 1003596,
          media_type: 'movie',
          title: 'Avengers: Doomsday',
          original_language: 'en',
          release_date: '2026-12-17',
          poster_path: '/doom.jpg',
          isUpcoming: false,
        },
        {
          id: 245703,
          media_type: 'tv',
          title: 'Stranger Things',
          original_language: 'en',
          release_date: '2016-07-15',
          poster_path: '/st.jpg',
          isUpcoming: false,
        },
      ],
      artists: [
        {
          id: 35742,
          tmdb_id: 35742,
          name: 'Shah Rukh Khan',
          profile_path: '/srk.jpg',
          known_for_department: 'Acting',
          known_for: [{ title: 'Jawan' }, { title: 'Pathaan' }],
        },
      ],
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('shows movie and actor suggestions when typing and opens movie or artist directly on click', async () => {
    const onSelectMovie = vi.fn();
    const onSelectArtist = vi.fn();
    const onSelectEvent = vi.fn();
    const onSubmit = vi.fn();

    function ControlledWrapper() {
      const [val, setVal] = React.useState('');
      return (
        <SearchBar
          value={val}
          onChange={setVal}
          onSubmit={onSubmit}
          onSelectMovie={onSelectMovie}
          onSelectArtist={onSelectArtist}
          onSelectEvent={onSelectEvent}
          currentUser={{ id: 'u1' }}
        />
      );
    }

    render(<ControlledWrapper />);
    const input = screen.getByPlaceholderText(/Search movies, series, events, stars/i);

    fireEvent.change(input, { target: { value: 'Chennai' } });
    await act(async () => {
      vi.advanceTimersByTime(300);
    });

    await waitFor(() => {
      expect(screen.getByText('Movies')).toBeDefined();
      expect(screen.getByText('Series & TV Shows')).toBeDefined();
      expect(screen.getByText('Live Events & Shows')).toBeDefined();
      expect(screen.getByText('Stars (Actors, Actresses & Crew)')).toBeDefined();
    });

    expect(screen.getByText('King')).toBeDefined();
    expect(screen.getByText('Coming Soon')).toBeDefined();
    expect(screen.getByText('Stranger Things')).toBeDefined();
    expect(screen.getByText('Shah Rukh Khan')).toBeDefined();
    expect(screen.getByText(/Isai Live in Concert/i)).toBeDefined();

    // Clicking an event triggers onSelectEvent directly
    fireEvent.click(screen.getByRole('option', { name: /Isai Live in Concert/i }));
    expect(onSelectEvent).toHaveBeenCalledWith(expect.objectContaining({ id: 'evt_isai_chennai' }));

    // Re-open and test clicking a star
    fireEvent.change(input, { target: { value: 'King' } });
    await act(async () => {
      vi.advanceTimersByTime(300);
    });
    await waitFor(() => {
      expect(screen.getByRole('option', { name: /Shah Rukh Khan/i })).toBeDefined();
    });

    // Clicking an actor opens artist filmography callback directly
    fireEvent.click(screen.getByRole('option', { name: /Shah Rukh Khan/i }));
    expect(onSelectArtist).toHaveBeenCalledWith(expect.objectContaining({ name: 'Shah Rukh Khan' }));
  });
});
