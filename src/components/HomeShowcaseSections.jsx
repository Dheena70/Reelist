import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronRight,
  Film,
  Music,
  Mic,
  Trophy,
  Drama,
  Play,
  Calendar,
  MapPin,
  Sparkles,
} from 'lucide-react';
import { tmdb, posterUrl, getLanguageLabel } from '../api/tmdb.js';
import { LIVE_EVENTS } from '../data/events.js';
import { resolveCityRunningMovies } from '../data/cityRunningMovies.js';
import { filterMoviesBySelections } from '../data/movieFilters.js';
import MovieCard from './MovieCard.jsx';

function pickRecommendedMovies(theaterMovies, trendingMovies, cityDetails, stateDetails, filters = {}) {
  const pool = [...(theaterMovies || []), ...(trendingMovies || [])];
  const base = !cityDetails?.id
    ? resolveCityRunningMovies({ id: 'chennai', name: 'Chennai' }, stateDetails, pool)
    : resolveCityRunningMovies(cityDetails, stateDetails, pool);

  const hasFilters = (filters.languages?.length || 0) > 0 || (filters.genreIds?.length || 0) > 0;
  const filtered = hasFilters
    ? filterMoviesBySelections(base, {
        languages: filters.languages || [],
        genreIds: filters.genreIds || [],
      })
    : base;
  return filtered.slice(0, cityDetails?.id ? 6 : 5);
}

export default function HomeShowcaseSections({
  trendingMovies = [],
  loadingTrending = false,
  cityDetails,
  stateDetails,
  selectedLanguages = [],
  selectedGenreIds = [],
  onClearFilters,
  currentUser,
  onSelectMovie,
  onOpenShowtimes,
  onSeeAllMovies,
  onOpenStream,
  onOpenEventsCategory,
  onOpenEventBooking,
}) {
  const [theaterPicks, setTheaterPicks] = useState([]);
  const [premierePicks, setPremierePicks] = useState([]);

  const cityShort = (cityDetails?.name || '').replace(/\s*\([^)]*\)/, '');

  useEffect(() => {
    let cancelled = false;
    Promise.allSettled([
      tmdb.catalogInTheaters('all'),
      tmdb.catalogStream('all'),
    ]).then(([inTheaterRes, streamRes]) => {
      if (cancelled) return;
      if (inTheaterRes.status === 'fulfilled' && Array.isArray(inTheaterRes.value?.results)) {
        setTheaterPicks(inTheaterRes.value.results);
      }
      if (streamRes.status === 'fulfilled' && Array.isArray(streamRes.value?.results)) {
        setPremierePicks(streamRes.value.results.slice(0, 5));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [cityDetails?.id]);

  const hasActiveFilters = selectedLanguages.length > 0 || selectedGenreIds.length > 0;

  const recommendedMovies = useMemo(
    () =>
      pickRecommendedMovies(theaterPicks, trendingMovies, cityDetails, stateDetails, {
        languages: selectedLanguages,
        genreIds: selectedGenreIds,
      }),
    [theaterPicks, trendingMovies, cityDetails, stateDetails, selectedLanguages, selectedGenreIds]
  );

  const musicEvents = useMemo(
    () => LIVE_EVENTS.filter((e) => e.category === 'concert'),
    []
  );
  const comedyAndPlayEvents = useMemo(
    () => LIVE_EVENTS.filter((e) => e.category === 'comedy' || e.category === 'play'),
    []
  );
  const sportsEvents = useMemo(
    () => LIVE_EVENTS.filter((e) => e.category === 'sports'),
    []
  );

  const eventCategoryCards = useMemo(
    () => [
      {
        id: 'concert',
        title: 'MUSIC SHOWS',
        subtitle: `${musicEvents.length} Live Tours`,
        gradient: 'linear-gradient(135deg, #4f46e5 0%, #9333ea 100%)',
        Icon: Music,
      },
      {
        id: 'comedy',
        title: 'COMEDY SHOWS',
        subtitle: `${LIVE_EVENTS.filter((e) => e.category === 'comedy').length} Stand-Up Nights`,
        gradient: 'linear-gradient(135deg, #ea580c 0%, #e11d48 100%)',
        Icon: Mic,
      },
      {
        id: 'sports',
        title: 'SPORTS & CRICKET',
        subtitle: `${sportsEvents.length} Stadium Matches`,
        gradient: 'linear-gradient(135deg, #0284c7 0%, #1d4ed8 100%)',
        Icon: Trophy,
      },
      {
        id: 'play',
        title: 'THEATRE SHOWS',
        subtitle: `${LIVE_EVENTS.filter((e) => e.category === 'play').length} Stage Plays`,
        gradient: 'linear-gradient(135deg, #059669 0%, #0f766e 100%)',
        Icon: Drama,
      },
    ],
    [musicEvents.length, sportsEvents.length]
  );

  return (
    <div className="home-showcase-stack">
      {/* 1. Recommended Movies (City-Focused) */}
      <section className="home-section-block" aria-labelledby="recommended-movies-heading">
        <div className="home-section-header">
          <div>
            <h2 id="recommended-movies-heading" className="home-section-title">
              {cityShort ? `Recommended Movies in ${cityShort}` : 'Recommended Movies'}
            </h2>
            <p className="home-section-sub">
              {cityShort
                ? `Movies currently playing in ${cityShort} theatres`
                : 'Handpicked theatrical titles playing now'}
            </p>
          </div>
          <button
            type="button"
            className="home-see-all-btn"
            onClick={() => onSeeAllMovies?.()}
          >
            <span>See All</span>
            <ChevronRight size={14} />
          </button>
        </div>

        <div className="home-recommended-grid">
          {loadingTrending && recommendedMovies.length === 0 ? (
            <p style={{ color: '#94a3b8', fontSize: '13px' }}>Loading recommended movies...</p>
          ) : recommendedMovies.length === 0 && hasActiveFilters ? (
            <div style={{ gridColumn: '1 / -1', padding: '1rem', borderRadius: '10px', background: 'rgba(255,255,255,0.03)', border: '1px dashed rgba(255,255,255,0.14)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
              <span style={{ color: '#cbd5e1', fontSize: '13px' }}>No recommended movies match those selected filters.</span>
              {onClearFilters && (
                <button type="button" className="btn-outline" onClick={onClearFilters} style={{ padding: '5px 12px', fontSize: '12px' }}>
                  Clear Filters
                </button>
              )}
            </div>
          ) : (
            recommendedMovies.map((movie, idx) => (
              <MovieCard
                key={movie.id}
                movie={movie}
                index={idx}
                onSelect={currentUser && cityShort && onOpenShowtimes ? onOpenShowtimes : onSelectMovie}
                onOpenShowtimes={onOpenShowtimes}
                showShowtimes={Boolean(currentUser)}
                isGuestPreview={!currentUser}
              />
            ))
          )}
        </div>
      </section>

      {/* 2. Reelist Stream Promo Strip */}
      <section className="home-stream-strip" aria-label="Reelist Stream OTT Releases">
        <div className="home-stream-strip__left">
          <div className="home-stream-logo">
            <Film size={16} color="#e8b54d" />
            <span>REELIST</span>
            <span className="home-stream-pill">STREAM</span>
          </div>
          <p className="home-stream-tagline">
            Endless Entertainment Anytime. Anywhere! Watch digital releases &amp; official trailers.
          </p>
        </div>
        <button
          type="button"
          className="btn-primary home-stream-cta"
          onClick={() => onOpenStream?.()}
        >
          <Play size={13} fill="currentColor" />
          <span>Explore Stream</span>
        </button>
      </section>

      {/* 3. The Best Of Live Events */}
      <section className="home-section-block" aria-labelledby="best-events-heading">
        <div className="home-section-header">
          <h2 id="best-events-heading" className="home-section-title">
            The Best Of Live Events
          </h2>
          <button
            type="button"
            className="home-see-all-btn"
            onClick={() => onOpenEventsCategory?.('all')}
          >
            <span>See All</span>
            <ChevronRight size={14} />
          </button>
        </div>

        <div className="home-event-cat-grid">
          {eventCategoryCards.map((cat) => {
            const IconComp = cat.Icon;
            return (
              <button
                key={cat.id}
                type="button"
                className="home-event-cat-card"
                style={{ background: cat.gradient }}
                onClick={() => onOpenEventsCategory?.(cat.id)}
              >
                <IconComp size={22} color="#ffffff" />
                <div className="home-event-cat-title">{cat.title}</div>
                <div className="home-event-cat-sub">{cat.subtitle}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4. Premieres Showcase Band */}
      {premierePicks.length > 0 && (
        <section className="home-premiere-band" aria-labelledby="premiere-heading">
          <div className="home-section-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span className="home-premiere-badge">
                <Play size={14} fill="currentColor" />
              </span>
              <div>
                <h2 id="premiere-heading" className="home-section-title" style={{ margin: 0 }}>
                  Premieres
                </h2>
                <p className="home-section-sub" style={{ margin: 0 }}>
                  Brand new digital &amp; OTT releases to watch at home
                </p>
              </div>
            </div>
            <button
              type="button"
              className="home-see-all-btn"
              onClick={() => onOpenStream?.()}
            >
              <span>See All</span>
              <ChevronRight size={14} />
            </button>
          </div>

          <div className="home-premiere-row">
            {premierePicks.map((m) => {
              const pUrl = posterUrl(m.poster_path, 'w342');
              return (
                <button
                  key={m.id}
                  type="button"
                  className="home-premiere-card"
                  onClick={() => onSelectMovie?.(m)}
                >
                  <div className="home-premiere-poster-wrap">
                    {pUrl ? (
                      <img src={pUrl} alt={`${m.title} premiere poster`} loading="lazy" />
                    ) : (
                      <div className="movie-card__noposter">No Artwork</div>
                    )}
                    <span className="home-premiere-tag">PREMIERE</span>
                  </div>
                  <div className="home-premiere-name">{m.title}</div>
                  <div className="home-premiere-lang">
                    {getLanguageLabel(m.original_language || 'en')}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 5. Music Studio (Live Concerts) */}
      <section className="home-section-block" aria-labelledby="music-studio-heading">
        <div className="home-section-header">
          <h2 id="music-studio-heading" className="home-section-title">
            Your Music Studio
          </h2>
          <button
            type="button"
            className="home-see-all-btn"
            onClick={() => onOpenEventsCategory?.('concert')}
          >
            <span>See All</span>
            <ChevronRight size={14} />
          </button>
        </div>

        <div className="home-events-row">
          {musicEvents.map((evt) => (
            <button
              key={evt.id}
              type="button"
              className="home-event-poster-card"
              onClick={() => onOpenEventBooking?.(evt)}
            >
              <div className="home-event-visual" style={{ background: evt.accentGradient }}>
                <Music size={28} color="rgba(255,255,255,0.9)" />
                <span className="home-event-highlight">{evt.highlight}</span>
                <span className="home-event-date-strip">
                  <Calendar size={11} />
                  <span>{evt.dateLabel}</span>
                </span>
              </div>
              <div className="home-event-name">{evt.title}</div>
              <div className="home-event-venue">
                <MapPin size={11} />
                <span>{evt.venue}, {evt.cityName}</span>
              </div>
              <div className="home-event-price">From ₹{evt.priceInr}</div>
            </button>
          ))}
        </div>
      </section>

      {/* 6. Popular Comedy & Stage Shows */}
      <section className="home-section-block" aria-labelledby="comedy-events-heading">
        <div className="home-section-header">
          <h2 id="comedy-events-heading" className="home-section-title">
            Popular Events, Comedy &amp; Stage Plays
          </h2>
          <button
            type="button"
            className="home-see-all-btn"
            onClick={() => onOpenEventsCategory?.('comedy')}
          >
            <span>See All</span>
            <ChevronRight size={14} />
          </button>
        </div>

        <div className="home-events-row">
          {comedyAndPlayEvents.slice(0, 5).map((evt) => (
            <button
              key={evt.id}
              type="button"
              className="home-event-poster-card"
              onClick={() => onOpenEventBooking?.(evt)}
            >
              <div className="home-event-visual" style={{ background: evt.accentGradient }}>
                {evt.category === 'play' ? (
                  <Drama size={28} color="rgba(255,255,255,0.9)" />
                ) : (
                  <Mic size={28} color="rgba(255,255,255,0.9)" />
                )}
                <span className="home-event-highlight">{evt.categoryLabel}</span>
                <span className="home-event-date-strip">
                  <Calendar size={11} />
                  <span>{evt.dateLabel}</span>
                </span>
              </div>
              <div className="home-event-name">{evt.title}</div>
              <div className="home-event-venue">
                <MapPin size={11} />
                <span>{evt.venue}, {evt.cityName}</span>
              </div>
              <div className="home-event-price">From ₹{evt.priceInr}</div>
            </button>
          ))}
        </div>
      </section>

      {/* 7. Top Games & Sport Events */}
      <section className="home-section-block" aria-labelledby="sports-events-heading">
        <div className="home-section-header">
          <h2 id="sports-events-heading" className="home-section-title">
            Top Games &amp; Sport Events
          </h2>
          <button
            type="button"
            className="home-see-all-btn"
            onClick={() => onOpenEventsCategory?.('sports')}
          >
            <span>See All</span>
            <ChevronRight size={14} />
          </button>
        </div>

        <div className="home-events-row">
          {sportsEvents.map((evt) => (
            <button
              key={evt.id}
              type="button"
              className="home-event-poster-card"
              onClick={() => onOpenEventBooking?.(evt)}
            >
              <div className="home-event-visual" style={{ background: evt.accentGradient }}>
                <Trophy size={28} color="rgba(255,255,255,0.9)" />
                <span className="home-event-highlight">{evt.highlight}</span>
                <span className="home-event-date-strip">
                  <Calendar size={11} />
                  <span>{evt.dateLabel}</span>
                </span>
              </div>
              <div className="home-event-name">{evt.title}</div>
              <div className="home-event-venue">
                <MapPin size={11} />
                <span>{evt.venue}, {evt.cityName}</span>
              </div>
              <div className="home-event-price">
                <Sparkles size={10} /> From ₹{evt.priceInr}
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
