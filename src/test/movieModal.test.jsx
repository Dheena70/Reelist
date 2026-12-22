import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { tmdb } from '../api/tmdb.js';
import MovieModal from '../components/MovieModal.jsx';

vi.mock('../lib/supabase.js', () => ({
  isSupabaseConfigured: true,
  getSupabase: vi.fn(() => Promise.resolve(null)),
  hasPersistedSession: vi.fn(() => false),
}));

vi.mock('../api/tmdb.js', () => ({
  tmdb: {
    details: vi.fn(() => Promise.resolve({
      id: 550,
      media_type: 'movie',
      title: 'Fight Club',
      overview: 'An insomniac office worker forms an underground fight club.',
      release_date: '1999-10-15',
      poster_path: '/poster.jpg',
      backdrop_path: '/backdrop.jpg',
      vote_average: 8.4,
      vote_count: 25000,
      runtime: 139,
      genres: [{ id: 18, name: 'Drama' }],
      videos: { results: [] },
      credits: { cast: [], crew: [] },
      'watch/providers': { results: {} },
      similar: { results: [] },
      recommendations: { results: [] },
    })),
    collection: vi.fn(() => Promise.resolve(null)),
  },
  backdropUrl: vi.fn((p) => (p ? `https://image.tmdb.org/t/p/w1280${p}` : null)),
  posterUrl: vi.fn((p) => (p ? `https://image.tmdb.org/t/p/w500${p}` : null)),
  profileUrl: vi.fn((p) => (p ? `https://image.tmdb.org/t/p/w185${p}` : null)),
  providerLogoUrl: vi.fn((p) => (p ? `https://image.tmdb.org/t/p/w92${p}` : null)),
  FRANCHISE_COLLECTIONS: {},
}));

vi.mock('../api/userData.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    getWatchlist: vi.fn(() => Promise.resolve({ data: [], error: null })),
    addToWatchlist: vi.fn(() => Promise.resolve({ data: null, error: null })),
    removeFromWatchlist: vi.fn(() => Promise.resolve({ data: null, error: null })),
    getMyRatings: vi.fn(() => Promise.resolve({ data: [], error: null })),
    setRating: vi.fn(() => Promise.resolve({ data: null, error: null })),
    removeRating: vi.fn(() => Promise.resolve({ data: null, error: null })),
    getMyReactions: vi.fn(() => Promise.resolve({ data: {}, error: null })),
    toggleReaction: vi.fn(() => Promise.resolve({ data: null, error: null })),
    getRatingStats: vi.fn(() => Promise.resolve({ data: { avg_score: 8.8, votes: 12 }, error: null })),
    getReactionCounts: vi.fn(() => Promise.resolve({
      data: { thumbsUp: 0, heart: 0, clap: 0, lightbulb: 0, smile: 0, starFace: 0 },
      error: null,
    })),
  };
});

vi.mock('../components/MovieReviewsSection.jsx', () => ({
  default: () => <div data-testid="reviews-section-stub" />,
}));

vi.mock('../components/AddToListModal.jsx', () => ({
  default: () => null,
}));

describe('MovieModal Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders cleanly without TDZ initialization errors and displays movie title', async () => {
    render(
      <MovieModal
        movieId={550}
        onClose={vi.fn()}
        onSelectMovie={vi.fn()}
        onSelectArtist={vi.fn()}
        currentUser={null}
        onRequireAuth={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Fight Club')).toBeDefined();
    });

    // Ensure no fabricated metrics or false claims are rendered
    expect(screen.queryByText(/watching now/i)).toBeNull();
    expect(screen.queryByText(/Included with Prime/i)).toBeNull();
    expect(screen.queryByText(/15 Videos/i)).toBeNull();
    expect(screen.queryByText(/81,420/i)).toBeNull();
  });

  it('locks star ratings and user reviews before release date for upcoming movies', async () => {
    const futureYear = new Date().getUTCFullYear() + 1;
    vi.mocked(tmdb.details).mockResolvedValueOnce({
      id: 999001,
      media_type: 'movie',
      title: 'Future Blockbuster',
      overview: 'Upcoming film with trailer only.',
      release_date: `${futureYear}-11-20`,
      poster_path: '/future.jpg',
      backdrop_path: '/future-bg.jpg',
      vote_average: 0,
      vote_count: 0,
      runtime: 0,
      genres: [{ id: 28, name: 'Action' }],
      videos: { results: [] },
      credits: { cast: [], crew: [] },
      'watch/providers': { results: {} },
      similar: { results: [] },
      recommendations: { results: [] },
    });

    render(
      <MovieModal
        movieId={999001}
        onClose={vi.fn()}
        onSelectMovie={vi.fn()}
        onSelectArtist={vi.fn()}
        currentUser={{ id: 'viewer-1' }}
        onRequireAuth={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Future Blockbuster')).toBeDefined();
    });

    const lockedRateBtn = screen.getByRole('button', { name: /On Release/i });
    expect(lockedRateBtn.hasAttribute('disabled')).toBe(true);
    expect(screen.getByText(/Ratings & reviews open on release/i)).toBeDefined();

    // Verify actual MovieReviewsSection also locks writing reviews when upcoming
    const { default: RealMovieReviewsSection } = await vi.importActual('../components/MovieReviewsSection.jsx');
    render(
      <RealMovieReviewsSection
        mediaType="movie"
        tmdbId={999001}
        movieTitle="Future Blockbuster"
        isUpcomingRelease={true}
        releaseDateLabel={`20 Nov ${futureYear}`}
        onRequireAuth={vi.fn()}
      />
    );

    expect(screen.queryByRole('button', { name: /Write a Review/i })).toBeNull();
    expect(screen.getByText(/Unlocks After Release/i)).toBeDefined();
    await waitFor(() => {
      expect(screen.getByText(/Reviews Open After Release/i)).toBeDefined();
    });
  });
});
