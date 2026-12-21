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
    badge: 'Trending Spotlight',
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
    badge: 'Holiday Blockbuster',
    overview: 'An unlikely team races against the clock in a festive comedy adventure for everyone.',
  },
];

const AUTO_SLIDE_MS = 4500;

export default function SpotlightCarousel({
  onSelectMovie,
  onOpenShowtimes,
  isGuestPreview = false,
}) {
  const [films, setFilms] = useState(SPOTLIGHT_FILMS);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [touchStartX, setTouchStartX] = useState(null);

  // Hydrate live TMDB backdrops/ratings without blocking initial display
  useEffect(() => {
    let cancelled = false;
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
    return () => {
      cancelled = true;
    };
  }, []);

  // Auto-advance every 4.5s unless paused by hover/focus
  useEffect(() => {
    if (isPaused || films.length <= 1) return undefined;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % films.length);
    }, AUTO_SLIDE_MS);
    return () => clearInterval(timer);
  }, [isPaused, films.length]);

  const goPrev = () => {
    setActiveIndex((prev) => (prev - 1 + films.length) % films.length);
  };

  const goNext = () => {
    setActiveIndex((prev) => (prev + 1) % films.length);
  };

  const prevIndex = (activeIndex - 1 + films.length) % films.length;
  const nextIndex = (activeIndex + 1) % films.length;
  const activeFilm = films[activeIndex] || films[0];
  const prevFilm = films[prevIndex];
  const nextFilm = films[nextIndex];

  const handleTouchStart = (e) => {
    setIsPaused(true);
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
    setIsPaused(false);
  };

  const activeBackdrop = backdropUrl(activeFilm?.backdrop_path, 'w1280');
  const prevBackdrop = backdropUrl(prevFilm?.backdrop_path, 'w780');
  const nextBackdrop = backdropUrl(nextFilm?.backdrop_path, 'w780');
  const activePoster = posterUrl(activeFilm?.poster_path, 'w342');
  const ratingValue = Number(activeFilm?.vote_average || 0);

  return (
    <section
      className="spotlight-carousel-wrap"
      aria-roledescription="carousel"
      aria-label="Trending Now Spotlight"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div className="spotlight-carousel-stage">
        {/* Left Peek Preview */}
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

        {/* Active Hero Slide */}
        <div
          className="spotlight-main-card"
          key={activeFilm.id}
        >
          {activeBackdrop && (
            <img
              src={activeBackdrop}
              alt={`${activeFilm.title} spotlight banner`}
              className="spotlight-main-card__bg"
              loading="eager"
            />
          )}
          <div className="spotlight-main-card__scrim" />

          <div className="spotlight-main-card__content">
            {activePoster && (
              <img
                src={activePoster}
                alt={`${activeFilm.title} poster`}
                className="spotlight-main-card__poster"
              />
            )}

            <div className="spotlight-main-card__info">
              <div className="spotlight-main-card__badges">
                <span className="spotlight-pill spotlight-pill--gold">
                  <Sparkles size={11} />
                  <span>{activeFilm.badge || 'Trending Film'}</span>
                </span>
                {ratingValue > 0 && (
                  <span className="spotlight-pill spotlight-pill--rating">
                    <Star size={11} fill="#f5c518" color="#f5c518" />
                    <span>{ratingValue.toFixed(1)} / 10</span>
                  </span>
                )}
                {activeFilm.release_date && (
                  <span className="spotlight-pill">
                    {activeFilm.release_date.slice(0, 4)}
                  </span>
                )}
              </div>

              <h2 className="spotlight-main-card__title">{activeFilm.title}</h2>
              {activeFilm.overview && (
                <p className="spotlight-main-card__overview">
                  {activeFilm.overview}
                </p>
              )}

              <div className="spotlight-main-card__actions">
                {onOpenShowtimes && (
                  <button
                    type="button"
                    className="btn-primary spotlight-cta-btn"
                    onClick={() => onOpenShowtimes(activeFilm)}
                  >
                    <Ticket size={14} />
                    <span>{isGuestPreview ? 'Sign In to Book (2D / 3D)' : 'Book Tickets (2D / 3D)'}</span>
                  </button>
                )}
                {onSelectMovie && (
                  <button
                    type="button"
                    className="btn-outline spotlight-secondary-btn"
                    onClick={() => onSelectMovie(activeFilm)}
                  >
                    <Play size={13} />
                    <span>{isGuestPreview ? 'Preview Movie' : 'Trailer & Details'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          <span className="spotlight-slide-counter" aria-hidden="true">
            {activeIndex + 1} / {films.length}
          </span>
        </div>

        {/* Right Peek Preview */}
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
