import React, { useMemo, useState } from 'react';
import {
  Building2,
  MapPin,
  Search,
  Star,
  Clock,
  Film,
  LayoutGrid,
  Navigation,
  Loader2,
} from 'lucide-react';
import { getTheatersForCity } from '../data/theaters.js';
import { DEFAULT_SHOW_SLOTS } from '../utils/seatLayout.js';
import { posterUrl, getLanguageLabel } from '../api/tmdb.js';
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
  const [boardMode, setBoardMode] = useState('by_theaters'); // 'by_theaters' | 'movies_grid'
  const [filterQuery, setFilterQuery] = useState('');

  const cityName = (cityDetails?.name || 'Chennai').replace(/\s*\([^)]*\)/, '');
  const stateName = stateDetails?.name || 'Tamil Nadu';
  const theaters = useMemo(() => getTheatersForCity(cityDetails?.id), [cityDetails?.id]);

  const prioritizedMovies = useMemo(
    () => prioritizeMoviesForState(movies, stateDetails?.preferredLanguages),
    [movies, stateDetails?.preferredLanguages]
  );

  const theaterLineups = useMemo(() => {
    if (prioritizedMovies.length === 0) return [];
    const q = filterQuery.trim().toLowerCase();

    return theaters
      .map((theater, tIdx) => {
        const isMultiplex = /multiplex|imax|pvr|inox|cinepolis|broadway|rox|screen|dmax/i.test(
          `${theater.name} ${theater.format}`
        );
        const count = Math.min(prioritizedMovies.length, isMultiplex ? 4 : 3);
        const assignedMovies = [];
        for (let i = 0; i < count; i++) {
          const movieIdx = (tIdx * 2 + i) % prioritizedMovies.length;
          const m = prioritizedMovies[movieIdx];
          if (m && !assignedMovies.some((existing) => existing.id === m.id)) {
            assignedMovies.push(m);
          }
        }

        return {
          theater,
          movies: assignedMovies,
        };
      })
      .filter(({ theater, movies: list }) => {
        if (!q) return true;
        const tText = `${theater.name} ${theater.location} ${theater.format}`.toLowerCase();
        if (tText.includes(q)) return true;
        return list.some((m) => (m.title || m.name || '').toLowerCase().includes(q));
      });
  }, [theaters, prioritizedMovies, filterQuery]);

  if (loading) {
    return (
      <div style={{ padding: '2.5rem 1rem', textAlign: 'center', color: '#94a3b8', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
        <Loader2 size={18} className="spin" />
        <span>Loading movies &amp; theaters in {cityName}, {stateName}...</span>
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
            {theaters.length} Active Theaters
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', flex: '1 1 280px', justifyContent: 'flex-end' }}>
          {boardMode === 'by_theaters' && (
            <div style={{ position: 'relative', flex: '1 1 190px', maxWidth: '280px' }}>
              <Search
                size={13}
                style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8', pointerEvents: 'none' }}
              />
              <input
                type="text"
                value={filterQuery}
                onChange={(e) => setFilterQuery(e.target.value)}
                placeholder={`Filter theaters or movies in ${cityName}...`}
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
              aria-selected={boardMode === 'by_theaters'}
              className={`media-type-toggle__opt ${boardMode === 'by_theaters' ? 'is-active' : ''}`}
              onClick={() => setBoardMode('by_theaters')}
            >
              <Building2 size={13} />
              <span>Theaters ({theaters.length})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={boardMode === 'movies_grid'}
              className={`media-type-toggle__opt ${boardMode === 'movies_grid' ? 'is-active' : ''}`}
              onClick={() => setBoardMode('movies_grid')}
            >
              <LayoutGrid size={13} />
              <span>Movies ({prioritizedMovies.length})</span>
            </button>
          </div>
        </div>
      </div>

      {boardMode === 'movies_grid' ? (
        <MovieGrid
          movies={prioritizedMovies}
          loading={loading}
          error={error}
          emptyLabel={`No active theatrical releases found for ${cityName}.`}
          onSelect={onSelectMovie}
          onOpenShowtimes={onOpenShowtimes}
          showShowtimes={Boolean(currentUser)}
          isGuestPreview={!currentUser}
          onRetry={onRetry}
        />
      ) : theaterLineups.length === 0 ? (
        <div className="state-panel" style={{ padding: '2rem', textAlign: 'center' }}>
          <p className="state-panel__title">No matching theaters or movies found in {cityName}.</p>
          {filterQuery && (
            <button type="button" className="btn-secondary" onClick={() => setFilterQuery('')} style={{ marginTop: '0.5rem' }}>
              Show All {theaters.length} Theaters
            </button>
          )}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {theaterLineups.map(({ theater, movies: theaterMovies }) => {
            const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
              `${theater.name} ${theater.location || cityName}`
            )}`;

            return (
              <article
                key={theater.id}
                style={{
                  background: '#12131d',
                  border: '1px solid rgba(255,255,255,0.09)',
                  borderRadius: '14px',
                  padding: '14px 16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                }}
              >
                {/* Theater Header */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px', flexWrap: 'wrap', paddingBottom: '10px', borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <Building2 size={15} color="#e8b54d" />
                      <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: '#f8fafc' }}>
                        {theater.name}
                      </h3>
                      <span
                        style={{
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
                    </div>
                    <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px' }}>
                      {theater.location}
                    </div>
                  </div>

                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-outline"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '4px 10px', fontSize: '11.5px', textDecoration: 'none', borderRadius: '7px' }}
                  >
                    <Navigation size={11} />
                    <span>Directions</span>
                  </a>
                </div>

                {/* Running Movies inside THIS Theater */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(275px, 1fr))',
                    gap: '10px',
                  }}
                >
                  {theaterMovies.map((m, idx) => {
                    const thumb = posterUrl(m.poster_path, 'w154');
                    const title = m.title || m.name;
                    const langLabel = getLanguageLabel(m.original_language || 'ta');
                    const rating = m.vote_average ? m.vote_average.toFixed(1) : null;
                    // Rotate slot emphasis slightly per movie index
                    const slots = DEFAULT_SHOW_SLOTS;

                    return (
                      <div
                        key={`${theater.id}-${m.id}`}
                        style={{
                          display: 'flex',
                          gap: '10px',
                          padding: '10px',
                          borderRadius: '10px',
                          background: 'rgba(255,255,255,0.025)',
                          border: '1px solid rgba(255,255,255,0.07)',
                        }}
                      >
                        {thumb ? (
                          <button
                            type="button"
                            onClick={() => onSelectMovie?.(m)}
                            style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', flexShrink: 0 }}
                            title={`Watch trailer & details for ${title}`}
                          >
                            <img
                              src={thumb}
                              alt={title}
                              width="56"
                              height="84"
                              style={{ borderRadius: '6px', objectFit: 'cover', display: 'block' }}
                              loading="lazy"
                            />
                          </button>
                        ) : (
                          <div style={{ width: '56px', height: '84px', borderRadius: '6px', background: '#1e2030', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                            <Film size={18} color="#64748b" />
                          </div>
                        )}

                        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '6px' }}>
                          <div>
                            <button
                              type="button"
                              onClick={() => onSelectMovie?.(m)}
                              style={{
                                background: 'none',
                                border: 'none',
                                padding: 0,
                                textAlign: 'left',
                                color: '#f8fafc',
                                fontSize: '13px',
                                fontWeight: 800,
                                cursor: 'pointer',
                                lineHeight: 1.25,
                              }}
                            >
                              {title}
                            </button>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '3px', fontSize: '11px', color: '#94a3b8', flexWrap: 'wrap' }}>
                              <span>Screen {idx + 1}</span>
                              <span>•</span>
                              <span>{langLabel}</span>
                              {rating && (
                                <>
                                  <span>•</span>
                                  <span style={{ color: '#e8b54d', display: 'inline-flex', alignItems: 'center', gap: '2px', fontWeight: 700 }}>
                                    <Star size={10} fill="currentColor" />
                                    {rating}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>

                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                            {slots.map((slot) => (
                              <button
                                key={slot.id}
                                type="button"
                                onClick={() => onOpenTheaterSlot?.({ movie: m, theater, slot })}
                                style={{
                                  borderRadius: '6px',
                                  padding: '3px 7px',
                                  fontSize: '10.5px',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  border: '1px solid rgba(52, 211, 153, 0.35)',
                                  background: 'rgba(16, 185, 129, 0.1)',
                                  color: '#6ee7b7',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '3px',
                                }}
                                title={`Book seats for ${title} at ${theater.name} (${slot.time})`}
                              >
                                <Clock size={9} />
                                <span>{slot.time}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
