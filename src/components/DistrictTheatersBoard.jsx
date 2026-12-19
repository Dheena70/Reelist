import React, { useMemo, useState } from 'react';
import {
  Building2,
  MapPin,
  Search,
  LayoutGrid,
  Navigation,
  Loader2,
  Info,
  Ticket,
} from 'lucide-react';
import { getTheatersForCity } from '../data/theaters.js';
import MovieGrid from './MovieGrid.jsx';

function prioritizeMoviesForState(movies, preferredLanguages = []) {
  if (!Array.isArray(movies) || movies.length === 0) return [];
  if (!Array.isArray(preferredLanguages) || preferredLanguages.length === 0) return movies;

  const rankMap = new Map(preferredLanguages.map((lang, idx) => [lang.toLowerCase(), idx]));
  return [...movies].sort((a, b) => {
    const langA = (a.original_language || 'en').toLowerCase();
    const langB = (b.original_language || 'en').toLowerCase();
    const rankA = rankMap.has(langA) ? rankMap.get(langA) : 99;
    const rankB = rankMap.has(langB) ? rankMap.get(langB) : 99;
    if (rankA !== rankB) return rankA - rankB;
    return (b.popularity || 0) - (a.popularity || 0);
  });
}

export default function DistrictTheatersBoard({
  cityDetails,
  stateDetails,
  movies = [],
  loading = false,
  error = null,
  onSelectMovie,
  onOpenShowtimes,
  onOpenTheaterSlot,
  onRetry,
  currentUser,
}) {
  const [boardMode, setBoardMode] = useState('movies_grid'); // 'movies_grid' | 'by_theaters'
  const [filterQuery, setFilterQuery] = useState('');

  const cityName = (cityDetails?.name || '').replace(/\s*\([^)]*\)/, '');
  const stateName = stateDetails?.name || '';
  const theaters = useMemo(() => getTheatersForCity(cityDetails?.id), [cityDetails?.id]);

  const prioritizedMovies = useMemo(
    () => prioritizeMoviesForState(movies, stateDetails?.preferredLanguages),
    [movies, stateDetails?.preferredLanguages]
  );

  const filteredTheaters = useMemo(() => {
    const q = filterQuery.trim().toLowerCase();
    if (!q) return theaters;
    return theaters.filter((t) =>
      `${t.name} ${t.location} ${t.format}`.toLowerCase().includes(q)
    );
  }, [theaters, filterQuery]);

  if (!cityDetails?.id) {
    return (
      <div style={{ marginTop: '0.5rem' }}>
        <MovieGrid
          movies={movies}
          loading={loading}
          error={error}
          emptyLabel="Pick a city from Select City above to inspect active local cinemas."
          onSelect={onSelectMovie}
          onOpenShowtimes={onOpenShowtimes}
          showShowtimes={Boolean(currentUser)}
          isGuestPreview={!currentUser}
          onRetry={onRetry}
        />
      </div>
    );
  }

  if (loading) {
    return (
      <div style={{ padding: '2.5rem 1rem', textAlign: 'center', color: '#94a3b8', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
        <Loader2 size={18} className="spin" />
        <span>Loading Now Playing &amp; active cinemas in {cityName}, {stateName}...</span>
      </div>
    );
  }

  return (
    <div style={{ marginTop: '0.25rem' }}>
      {/* District Summary + View Mode Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
          flexWrap: 'wrap',
          padding: '10px 14px',
          marginBottom: '1rem',
          borderRadius: '12px',
          background: '#13141f',
          border: '1px solid rgba(232, 181, 77, 0.22)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <MapPin size={15} color="#e8b54d" />
          <span style={{ fontSize: '13px', fontWeight: 700, color: '#f8fafc' }}>
            {cityName}, {stateName}
          </span>
          <span
            style={{
              fontSize: '11px',
              fontWeight: 700,
              padding: '2px 8px',
              borderRadius: '999px',
              background: 'rgba(232,181,77,0.14)',
              color: '#e8b54d',
            }}
          >
            {theaters.length} Active {theaters.length === 1 ? 'Cinema' : 'Cinemas'}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', flex: '1 1 260px', justifyContent: 'flex-end' }}>
          {boardMode === 'by_theaters' && (
            <div style={{ position: 'relative', flex: '1 1 180px', maxWidth: '280px' }}>
              <Search
                size={13}
                style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8', pointerEvents: 'none' }}
              />
              <input
                type="text"
                value={filterQuery}
                onChange={(e) => setFilterQuery(e.target.value)}
                placeholder={`Filter cinemas in ${cityName}...`}
                style={{
                  width: '100%',
                  padding: '6px 10px 6px 28px',
                  borderRadius: '8px',
                  border: '1px solid rgba(255,255,255,0.12)',
                  background: '#0b0c12',
                  color: '#f3f1ea',
                  fontSize: '12px',
                  boxSizing: 'border-box',
                }}
              />
            </div>
          )}

          <div className="media-type-toggle" role="tablist" aria-label="District view mode">
            <button
              type="button"
              role="tab"
              aria-selected={boardMode === 'movies_grid'}
              className={`media-type-toggle__opt ${boardMode === 'movies_grid' ? 'is-active' : ''}`}
              onClick={() => setBoardMode('movies_grid')}
            >
              <LayoutGrid size={13} />
              <span>Now Playing ({prioritizedMovies.length})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={boardMode === 'by_theaters'}
              className={`media-type-toggle__opt ${boardMode === 'by_theaters' ? 'is-active' : ''}`}
              onClick={() => setBoardMode('by_theaters')}
            >
              <Building2 size={13} />
              <span>Cinemas ({theaters.length})</span>
            </button>
          </div>
        </div>
      </div>

      {boardMode === 'movies_grid' ? (
        <MovieGrid
          movies={prioritizedMovies}
          loading={loading}
          error={error}
          emptyLabel={`No verified Now Playing movies found for ${cityName}.`}
          onSelect={onSelectMovie}
          onOpenShowtimes={onOpenShowtimes}
          showShowtimes={Boolean(currentUser)}
          isGuestPreview={!currentUser}
          onRetry={onRetry}
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '8px 12px',
              borderRadius: '9px',
              background: 'rgba(56, 189, 248, 0.08)',
              border: '1px solid rgba(56, 189, 248, 0.24)',
              color: '#bae6fd',
              fontSize: '12px',
            }}
          >
            <Info size={14} style={{ flexShrink: 0 }} />
            <span>
              Showtimes use verified TMDB Now Playing India movies — live cinema POS schedule sync activates as each theater partners with Reelist.
            </span>
          </div>

          {filteredTheaters.length === 0 ? (
            <div className="state-panel" style={{ padding: '2rem', textAlign: 'center' }}>
              <p className="state-panel__title">No matching cinemas found in {cityName}.</p>
              {filterQuery && (
                <button type="button" className="btn-secondary" onClick={() => setFilterQuery('')} style={{ marginTop: '0.5rem' }}>
                  Show All {theaters.length} Cinemas
                </button>
              )}
            </div>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(min(280px, 100%), 1fr))',
                gap: '12px',
              }}
            >
              {filteredTheaters.map((theater) => {
                const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                  `${theater.name} ${theater.location || cityName}`
                )}`;
                const primaryMovie = prioritizedMovies[0] || null;

                return (
                  <article
                    key={theater.id}
                    style={{
                      background: '#12131d',
                      border: '1px solid rgba(255,255,255,0.09)',
                      borderRadius: '12px',
                      padding: '14px',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: '10px',
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '7px', flexWrap: 'wrap' }}>
                        <Building2 size={14} color="#e8b54d" />
                        <h3 style={{ margin: 0, fontSize: '14.5px', fontWeight: 800, color: '#f8fafc' }}>
                          {theater.name}
                        </h3>
                      </div>
                      <span
                        style={{
                          display: 'inline-block',
                          marginTop: '6px',
                          fontSize: '10.5px',
                          fontWeight: 700,
                          padding: '2px 8px',
                          borderRadius: '999px',
                          background: 'rgba(16,185,129,0.14)',
                          color: '#6ee7b7',
                          border: '1px solid rgba(16,185,129,0.28)',
                        }}
                      >
                        {theater.format}
                      </span>
                      <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '6px', lineHeight: 1.4 }}>
                        {theater.location}
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', paddingTop: '8px', borderTop: '1px solid rgba(255,255,255,0.07)' }}>
                      {primaryMovie && (
                        <button
                          type="button"
                          className="btn-primary"
                          onClick={() => onOpenTheaterSlot?.({ movie: primaryMovie, theater, slot: null })}
                          style={{ flex: '1 1 130px', justifyContent: 'center', padding: '6px 10px', minHeight: '36px', fontSize: '12px', fontWeight: 700 }}
                        >
                          <Ticket size={13} />
                          <span>Showtimes &amp; Seats</span>
                        </button>
                      )}
                      <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-outline"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '6px 10px', minHeight: '36px', fontSize: '12px', textDecoration: 'none' }}
                      >
                        <Navigation size={11} />
                        <span>Map</span>
                      </a>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
