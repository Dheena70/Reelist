import { Film, Play, Ticket, Clock, Calendar, Globe2 } from 'lucide-react';
import { posterUrl } from '../api/tmdb.js';
import { isUpcomingByDate } from '../utils/releaseDates.js';

export default function SearchSpotlight({ movie, onSelectMovie, onOpenShowtimes }) {
  if (!movie) return null;

  const isTv = movie.media_type === 'tv' || !!movie.first_air_date || !!movie.number_of_seasons;
  const title = movie.title || movie.name || movie.original_title || movie.original_name || 'Untitled';
  const poster = posterUrl(movie.poster_path, 'w342');
  const releaseDate = movie.full_release_date || movie.release_date || movie.first_air_date || 'TBA';
  const isUpcomingRelease = !isTv && isUpcomingByDate(movie.release_date || movie.first_air_date);
  const duration = movie.duration || (movie.runtime ? `${Math.floor(movie.runtime / 60)}h ${movie.runtime % 60}m` : null);
  const director = movie.director || null;
  const musicDirector = movie.music_director || null;
  const producers = movie.producers || null;
  const lang = movie.original_language ? movie.original_language.toUpperCase() : 'TA';

  const tmdbScore = movie.vote_average ? `${Number(movie.vote_average).toFixed(1)}/10` : null;
  const voteCount = Number(movie.vote_count || 0);
  const popScore = movie.popularity ? Math.round(Number(movie.popularity)) : null;

  return (
    <div className="search-spotlight-card" role="region" aria-label={`Featured match: ${title}`}>
      <div className="search-spotlight-card__badge-row">
        <span className="search-spotlight-badge">
          <Globe2 size={13} />
          <span>Reelist Film Spotlight</span>
        </span>
        <span className="search-spotlight-subtext">Instant Film Knowledge Panel</span>
      </div>

      <div className="search-spotlight-card__body">
        <div
          className="search-spotlight-card__poster-box"
          onClick={() => onSelectMovie(movie)}
          role="button"
          tabIndex={0}
          title={`View details for ${title}`}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onSelectMovie(movie);
            }
          }}
        >
          {poster ? (
            <img src={poster} alt={`${title} official theatrical spotlight poster`} width="220" height="330" className="search-spotlight__img" />
          ) : (
            <div className="search-spotlight__no-poster">
              <Film size={28} />
            </div>
          )}
          <div className="search-spotlight__play-overlay" aria-hidden="true">
            <Play size={22} fill="currentColor" />
          </div>
        </div>

        <div className="search-spotlight-card__content">
          <div className="search-spotlight__eyebrow">
            {releaseDate && (
              <span className="spotlight-eyebrow-item">
                <Calendar size={13} />
                <span>{releaseDate}</span>
              </span>
            )}
            {duration && (
              <>
                <span className="spotlight-eyebrow-sep">•</span>
                <span className="spotlight-eyebrow-item">
                  <Clock size={13} />
                  <span>{duration}</span>
                </span>
              </>
            )}
            <span className="spotlight-eyebrow-sep">•</span>
            <span className="spotlight-eyebrow-lang">[{lang}]</span>
          </div>

          <h3 className="search-spotlight__title" onClick={() => onSelectMovie(movie)}>
            {title}
          </h3>

          {/* Verified TMDB Score & Engagement */}
          {(tmdbScore || popScore) && (
            <div className="google-ratings-trio google-ratings-trio--compact">
              {tmdbScore && (
                <div className="rating-trio-item rating-trio-item--imdb">
                  <span className="rating-trio-score">★ {tmdbScore}</span>
                  <span className="rating-trio-source">TMDB Score</span>
                </div>
              )}
              {voteCount > 0 && (
                <div className="rating-trio-item rating-trio-item--prime">
                  <span className="rating-trio-score">{voteCount.toLocaleString()}</span>
                  <span className="rating-trio-source">TMDB Votes</span>
                </div>
              )}
              {popScore > 0 && (
                <div className="rating-trio-item rating-trio-item--rt">
                  <span className="rating-trio-score">{popScore.toLocaleString()}</span>
                  <span className="rating-trio-source">TMDB Index</span>
                </div>
              )}
            </div>
          )}

          {/* Synopsis */}
          <p className="search-spotlight__overview">
            {movie.overview || 'No synopsis available.'}
          </p>

          {/* Key Facts Table */}
          <div className="search-spotlight__facts">
            {releaseDate && (
              <div className="spotlight-fact-row">
                <span className="spotlight-fact-label">Release date</span>
                <span className="spotlight-fact-val spotlight-fact-val--highlight">{releaseDate}</span>
              </div>
            )}
            {director && (
              <div className="spotlight-fact-row">
                <span className="spotlight-fact-label">Director</span>
                <span className="spotlight-fact-val">{director}</span>
              </div>
            )}
            {musicDirector && (
              <div className="spotlight-fact-row">
                <span className="spotlight-fact-label">Music director</span>
                <span className="spotlight-fact-val">{musicDirector}</span>
              </div>
            )}
            {producers && (
              <div className="spotlight-fact-row">
                <span className="spotlight-fact-label">Producers</span>
                <span className="spotlight-fact-val">{producers}</span>
              </div>
            )}
            {duration && (
              <div className="spotlight-fact-row">
                <span className="spotlight-fact-label">Running time</span>
                <span className="spotlight-fact-val">{duration}</span>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="search-spotlight__actions">
            <button
              type="button"
              className="btn-primary"
              onClick={() => onSelectMovie(movie)}
            >
              <Play size={14} fill="currentColor" />
              <span>Watch Trailer & Details</span>
            </button>
            {!isTv && onOpenShowtimes && !isUpcomingRelease && (
              <button
                type="button"
                className="btn-subtle-outline"
                onClick={() => onOpenShowtimes(movie)}
              >
                <Ticket size={14} />
                <span>Showtimes</span>
              </button>
            )}
            {isUpcomingRelease && (
              <span
                style={{
                  padding: '6px 12px',
                  borderRadius: '999px',
                  fontSize: '12px',
                  fontWeight: 700,
                  background: 'rgba(232,181,77,0.14)',
                  border: '1px solid rgba(232,181,77,0.38)',
                  color: '#e8b54d',
                }}
              >
                Coming Soon
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
