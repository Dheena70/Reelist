import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Play,
  Ticket,
  Sparkles,
  Star,
} from 'lucide-react';
import { backdropUrl, posterUrl, tmdb } from '../api/tmdb.js';

export const SPOTLIGHT_FILMS = [
  {
    id: 1515392,
    media_type: 'movie',
    title: 'Bad Day',
    release_date: '2026-12-11',
    original_language: 'en',
    backdrop_path: '/rjZyftXMGmrMMxvbULQpacqhkSi.jpg',
    poster_path: '/73tLeWhmuXxpLvAIkhvy94h5HQ.jpg',
    vote_average: 6.2,
    badge: 'Trending #1',
    overview: 'A single day turns upside down in this high-energy action comedy now playing on screens.',
  },
  {
    id: 1003596,
    media_type: 'movie',
    title: 'Avengers: Doomsday',
    release_date: '2026-12-17',
    original_language: 'en',
    backdrop_path: '/tXNt66khUBZcusc22INKCeGRr4l.jpg',
    poster_path: '/jzPwsojjFStf5lR5Nm07w2hH56G.jpg',
    vote_average: 6.6,
    badge: 'Now In 2D & 3D',
    overview: 'Earth’s heroes reunite across realities as a cosmic threat reshapes the universe.',
  },
  {
    id: 1137888,
    media_type: 'movie',
    title: 'The Man with the Bag',
    release_date: '2026-12-02',
    original_language: 'en',
    backdrop_path: '/7SGz2lSS2JC2vIsoyfjX9ubYntD.jpg',
    poster_path: '/s5nq2q5tB9N0nUYsZE9LR1BuQw6.jpg',
    vote_average: 6.5,
    badge: 'Trending #3',
    overview: 'An unlikely team races against the clock in a festive comedy adventure for everyone.',
  },
];

export const SPOTLIGHT_AUTO_SLIDE_MS = 3500;
export const SPOTLIGHT_MAX_SLIDES = 5;

export function pickDynamicSpotlightSlides(items = [], maxSlides = SPOTLIGHT_MAX_SLIDES) {
  if (!Array.isArray(items) || items.length === 0) return [];
  const seen = new Set();
  const valid = [];
  for (const item of items) {
    if (!item || !item.id || !item.title) continue;
    if (!item.backdrop_path && !item.poster_path) continue;
    const key = String(item.id);
    if (seen.has(key)) continue;
    seen.add(key);
    valid.push({
      ...item,
      badge: item.badge || (valid.length === 0 ? 'Top Trending #1' : 'Trending Now'),
    });
    if (valid.length >= maxSlides) break;
  }
  return valid;
}

export default function SpotlightCarousel({
  trendingMovies = [],
  onSelectMovie,
  onOpenShowtimes,
  isGuestPreview = false,
}) {
  const initialDynamicSlides = pickDynamicSpotlightSlides(trendingMovies);
  const [films, setFilms] = useState(
    initialDynamicSlides.length >= 3 ? initialDynamicSlides : SPOTLIGHT_FILMS
  );
  const [activeIndex, setActiveIndex] = useState(0);
  const [isTouching, setIsTouching] = useState(false);
  const [touchStartX, setTouchStartX] = useState(null);

  // Sync live trending movies prop or fetch live trending movies automatically (top 3-5)
  useEffect(() => {
    let cancelled = false;
    const propSlides = pickDynamicSpotlightSlides(trendingMovies);
    if (propSlides.length >= 3) {
      setFilms(propSlides);
      setActiveIndex((prev) => (prev >= propSlides.length ? 0 : prev));
      return () => {
        cancelled = true;
      };
    }

    const hydrateFallback = () => {
      Promise.allSettled(
        SPOTLIGHT_FILMS.map((item) => tmdb.details(item.id, 'movie'))
      ).then((results) => {
        if (cancelled) return;
        setFilms((prev) =>
          prev.map((baseItem, idx) => {
            const res = results[idx];
            if (res?.status === 'fulfilled' && res.value?.id) {
              const live = res.value;
              return {
                ...baseItem,
                ...live,
                title: live.title || baseItem.title,
                backdrop_path: live.backdrop_path || baseItem.backdrop_path,
                poster_path: live.poster_path || baseItem.poster_path,
                vote_average: live.vote_average || baseItem.vote_average,
                overview: live.overview || baseItem.overview,
                badge: baseItem.badge,
              };
            }
            return baseItem;
          })
        );
      });
    };

    if (typeof tmdb.catalogTrending === 'function') {
      tmdb
        .catalogTrending({ lang: 'all', mediaType: 'movie' })
        .then((res) => {
          if (cancelled) return;
          const liveSlides = pickDynamicSpotlightSlides(res?.results || []);
          if (liveSlides.length >= 3) {
            setFilms(liveSlides);
            setActiveIndex((prev) => (prev >= liveSlides.length ? 0 : prev));
          } else {
            hydrateFallback();
          }
        })
        .catch(() => {
          if (!cancelled) hydrateFallback();
        });
    } else {
      hydrateFallback();
    }

    return () => {
      cancelled = true;
    };
  }, [trendingMovies]);

  // Auto-advance strictly every 3.5 seconds
  useEffect(() => {
    if (isTouching || films.length <= 1) return undefined;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % films.length);
    }, SPOTLIGHT_AUTO_SLIDE_MS);
    return () => clearInterval(timer);
  }, [isTouching, films.length]);

  const goPrev = () => {
    setActiveIndex((prev) => (prev - 1 + films.length) % films.length);
  };

  const goNext = () => {
    setActiveIndex((prev) => (prev + 1) % films.length);
  };

  const prevIndex = (activeIndex - 1 + films.length) % films.length;
  const nextIndex = (activeIndex + 1) % films.length;
  const prevFilm = films[prevIndex];
  const nextFilm = films[nextIndex];

  const handleTouchStart = (e) => {
    setIsTouching(true);
    setTouchStartX(e.touches?.[0]?.clientX ?? null);
  };

  const handleTouchEnd = (e) => {
    const endX = e.changedTouches?.[0]?.clientX;
    if (touchStartX !== null && typeof endX === 'number') {
      const diff = touchStartX - endX;
      if (diff > 40) goNext();
      else if (diff < -40) goPrev();
    }
    setTouchStartX(null);
    setIsTouching(false);
  };

  const prevBackdrop = backdropUrl(prevFilm?.backdrop_path, 'w780');
  const nextBackdrop = backdropUrl(nextFilm?.backdrop_path, 'w780');

  return (
    <section
      className="spotlight-carousel-wrap"
      aria-roledescription="carousel"
      aria-label="Trending Now Spotlight"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div className="spotlight-carousel-stage">
        {/* Left Side Preview Strip */}
        {prevFilm && (
          <button
            type="button"
            className="spotlight-side-peek spotlight-side-peek--left"
            onClick={goPrev}
            aria-label={`View previous movie: ${prevFilm.title}`}
            style={{
              backgroundImage: prevBackdrop ? `url("${prevBackdrop}")` : undefined,
            }}
          />
        )}

        {/* Sliding Billboard Viewport */}
        <div className="spotlight-viewport">
          <div
            className="spotlight-track"
            style={{
              transform: `translateX(-${activeIndex * 100}%)`,
            }}
          >
            {films.map((film, idx) => {
              const slideBackdrop = backdropUrl(film.backdrop_path, 'w1280');
              const slidePoster = posterUrl(film.poster_path, 'w342');
              const ratingValue = Number(film.vote_average || 0);

              return (
                <div
                  key={film.id}
                  className="spotlight-main-card"
                  aria-hidden={idx !== activeIndex}
                >
                  {slideBackdrop && (
                    <img
                      src={slideBackdrop}
                      alt={`${film.title} spotlight banner`}
                      className="spotlight-main-card__bg"
                      loading="eager"
                    />
                  )}
                  <div className="spotlight-main-card__scrim" />

                  <div className="spotlight-main-card__content">
                    {slidePoster && (
                      <img
                        src={slidePoster}
                        alt={`${film.title} poster`}
                        className="spotlight-main-card__poster"
                      />
                    )}

                    <div className="spotlight-main-card__info">
                      <div className="spotlight-main-card__badges">
                        <span className="spotlight-pill spotlight-pill--gold">
                          <Sparkles size={11} />
                          <span>{film.badge || 'Trending Film'}</span>
                        </span>
                        {ratingValue > 0 && (
                          <span className="spotlight-pill spotlight-pill--rating">
                            <Star size={11} fill="#f5c518" color="#f5c518" />
                            <span>{ratingValue.toFixed(1)} / 10</span>
                          </span>
                        )}
                        {film.release_date && (
                          <span className="spotlight-pill">
                            {film.release_date.slice(0, 4)}
                          </span>
                        )}
                      </div>

                      <h2 className="spotlight-main-card__title">{film.title}</h2>
                      {film.overview && (
                        <p className="spotlight-main-card__overview">
                          {film.overview}
                        </p>
                      )}

                      <div className="spotlight-main-card__actions">
                        {onOpenShowtimes && (
                          <button
                            type="button"
                            className="btn-primary spotlight-cta-btn"
                            tabIndex={idx === activeIndex ? 0 : -1}
                            onClick={() => onOpenShowtimes(film)}
                          >
                            <Ticket size={14} />
                            <span>{isGuestPreview ? 'Sign In to Book' : 'Book Tickets'}</span>
                          </button>
                        )}
                        {onSelectMovie && (
                          <button
                            type="button"
                            className="btn-outline spotlight-secondary-btn"
                            tabIndex={idx === activeIndex ? 0 : -1}
                            onClick={() => onSelectMovie(film)}
                          >
                            <Play size={13} />
                            <span>{isGuestPreview ? 'Preview Movie' : 'Trailer & Details'}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Side Preview Strip */}
        {nextFilm && (
          <button
            type="button"
            className="spotlight-side-peek spotlight-side-peek--right"
            onClick={goNext}
            aria-label={`View next movie: ${nextFilm.title}`}
            style={{
              backgroundImage: nextBackdrop ? `url("${nextBackdrop}")` : undefined,
            }}
          />
        )}

        {/* Floating Left & Right Arrow Controls */}
        <button
          type="button"
          className="spotlight-arrow spotlight-arrow--left"
          onClick={goPrev}
          aria-label="Previous featured movie"
        >
          <ChevronLeft size={20} />
        </button>
        <button
          type="button"
          className="spotlight-arrow spotlight-arrow--right"
          onClick={goNext}
          aria-label="Next featured movie"
        >
          <ChevronRight size={20} />
        </button>
      </div>

      {/* Dot Indicators */}
      <div className="spotlight-dots" role="tablist" aria-label="Featured trending films">
        {films.map((film, idx) => (
          <button
            key={film.id}
            type="button"
            role="tab"
            aria-selected={idx === activeIndex}
            aria-label={`Show ${film.title}`}
            className={`spotlight-dot ${idx === activeIndex ? 'is-active' : ''}`}
            onClick={() => setActiveIndex(idx)}
          />
        ))}
      </div>
    </section>
  );
}
