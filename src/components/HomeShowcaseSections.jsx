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
import MovieCard from './MovieCard.jsx';

const KALLAKURICHI_LOCAL_IDS = [1003596, 1675315, 1404362, 1648189];

function pickRecommendedMovies(theaterMovies, trendingMovies, cityDetails, stateDetails) {
  const cityId = (cityDetails?.id || '').toLowerCase();
  const stateId = (stateDetails?.id || '').toLowerCase();
  const pool = [...(theaterMovies || []), ...(trendingMovies || [])];
  const seen = new Set();
  const unique = [];
  for (const m of pool) {
    if (!m?.id || seen.has(m.id)) continue;
    seen.add(m.id);
    unique.push(m);
  }

  // Prioritize active Tamil Nadu & Kallakurichi running films cleanly when in that region
  if (cityId === 'kallakurichi' || stateId === 'tn') {
    const localPriority = [];
    for (const targetId of KALLAKURICHI_LOCAL_IDS) {
      const found = unique.find((m) => Number(m.id) === targetId);
      if (found) localPriority.push(found);
    }
    const localIdsSet = new Set(localPriority.map((m) => m.id));
    const tamilExtras = unique.filter(
      (m) =>
        !localIdsSet.has(m.id) &&
        ((m.original_language || '').toLowerCase() === 'ta' ||
          (Array.isArray(m.dubbed_languages) && m.dubbed_languages.includes('ta')))
    );
    const combined = [...localPriority, ...tamilExtras];
    if (combined.length >= 4) {
      return cityId === 'kallakurichi' ? combined.slice(0, 4) : combined.slice(0, 5);
    }
  }

  const preferredLangs = Array.isArray(stateDetails?.preferredLanguages)
    ? stateDetails.preferredLanguages.map((l) => l.toLowerCase())
    : [];
  if (preferredLangs.length > 0) {
    const rankMap = new Map(preferredLangs.map((l, idx) => [l, idx]));
    unique.sort((a, b) => {
      const ra = rankMap.has((a.original_language || 'en').toLowerCase())
        ? rankMap.get((a.original_language || 'en').toLowerCase())
        : 99;
      const rb = rankMap.has((b.original_language || 'en').toLowerCase())
        ? rankMap.get((b.original_language || 'en').toLowerCase())
        : 99;
      if (ra !== rb) return ra - rb;
      return (b.popularity || 0) - (a.popularity || 0);
    });
  }

  return unique.slice(0, 5);
}

export default function HomeShowcaseSections({
  trendingMovies = [],
  loadingTrending = false,
  cityDetails,
  stateDetails,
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

  const recommendedMovies = useMemo(
    () => pickRecommendedMovies(theaterPicks, trendingMovies, cityDetails, stateDetails),
    [theaterPicks, trendingMovies, cityDetails, stateDetails]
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
          ) : (
            recommendedMovies.map((movie, idx) => (
              <MovieCard
                key={movie.id}
                movie={movie}
                index={idx}
                onSelect={onSelectMovie}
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
