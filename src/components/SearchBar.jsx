import { useState, useEffect, useRef, useMemo } from 'react';
import { Search, AlertCircle, Film, Tv, Sparkles, User, Loader2, X } from 'lucide-react';
import { tmdb, posterUrl, profileUrl } from '../api/tmdb.js';
import { LIVE_EVENTS } from '../data/events.js';

export default function SearchBar({
  value,
  onChange,
  onSubmit,
  onSelectMovie,
  onSelectArtist,
  onSelectEvent,
  currentUser,
  onRequireAuth,
}) {
  const [error, setError] = useState('');
  const [suggestions, setSuggestions] = useState({ movies: [], artists: [] });
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef(null);

  const trimmedValue = (typeof value === 'string' ? value : '').trim();

  // Close suggestions dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setDropdownOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Debounced live autocomplete suggestions for movies, series, and actors
  useEffect(() => {
    if (!currentUser || trimmedValue.length < 2 || typeof tmdb?.suggest !== 'function') {
      setSuggestions({ movies: [], artists: [] });
      setLoadingSuggestions(false);
      setDropdownOpen(false);
      setActiveIndex(-1);
      return undefined;
    }

    const controller = new AbortController();
    setLoadingSuggestions(true);
    setDropdownOpen(true);

    const timerId = setTimeout(async () => {
      try {
        const res = await tmdb.suggest(trimmedValue, controller.signal);
        if (!controller.signal.aborted) {
          setSuggestions({
            movies: Array.isArray(res?.movies) ? res.movies : [],
            artists: Array.isArray(res?.artists) ? res.artists : [],
          });
          setActiveIndex(-1);
        }
      } catch {
        if (!controller.signal.aborted) {
          setSuggestions({ movies: [], artists: [] });
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoadingSuggestions(false);
        }
      }
    }, 220);

    return () => {
      clearTimeout(timerId);
      controller.abort();
    };
  }, [trimmedValue, currentUser]);

  const movieSuggestions = useMemo(
    () => suggestions.movies.filter((m) => m?.media_type !== 'tv').slice(0, 5),
    [suggestions.movies]
  );

  const seriesSuggestions = useMemo(
    () => suggestions.movies.filter((m) => m?.media_type === 'tv').slice(0, 4),
    [suggestions.movies]
  );

  const eventSuggestions = useMemo(() => {
    if (!currentUser || trimmedValue.length < 2) return [];
    const q = trimmedValue.toLowerCase();
    return LIVE_EVENTS.filter((evt) => {
      const hay = `${evt.title} ${evt.category} ${evt.cityName} ${evt.venue} ${evt.language || ''}`.toLowerCase();
      return hay.includes(q);
    }).slice(0, 4);
  }, [currentUser, trimmedValue]);

  const flatSuggestions = [
    ...movieSuggestions.map((m) => ({ kind: 'movie', item: m })),
    ...seriesSuggestions.map((s) => ({ kind: 'movie', item: s })),
    ...eventSuggestions.map((ev) => ({ kind: 'event', item: ev })),
    ...suggestions.artists.map((a) => ({ kind: 'artist', item: a })),
  ];

  const selectSuggestion = (entry) => {
    if (!entry) return;
    setDropdownOpen(false);
    setActiveIndex(-1);
    setError('');
    if (entry.kind === 'movie') {
      onChange(entry.item.title || '');
      if (onSelectMovie) {
        onSelectMovie(entry.item);
      } else {
        onSubmit(entry.item.title || trimmedValue);
      }
      return;
    }
    if (entry.kind === 'event') {
      onChange('');
      if (onSelectEvent) {
        onSelectEvent(entry.item);
      }
      return;
    }
    if (entry.kind === 'artist') {
      onChange(entry.item.name || '');
      if (onSelectArtist) {
        onSelectArtist(entry.item);
      } else {
        onSubmit(entry.item.name || trimmedValue);
      }
    }
  };

  const handleInputInteraction = () => {
    if (!currentUser && onRequireAuth) {
      onRequireAuth('Sign in to search for movies, web series, and artists', {
        type: 'search',
        query: trimmedValue,
      });
      return;
    }
    if (trimmedValue.length >= 2 && (flatSuggestions.length > 0 || loadingSuggestions)) {
      setDropdownOpen(true);
    }
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    if (!currentUser && onRequireAuth) {
      onRequireAuth('Sign in to search for movies, web series, and artists', {
        type: 'search',
        query: trimmedValue,
      });
      return;
    }
    if (!trimmedValue) {
      setError('Please enter a movie title, web series, or artist name.');
      return;
    }
    setError('');
    setDropdownOpen(false);
    onSubmit(trimmedValue);
  };

  const handleChange = (e) => {
    if (!currentUser && onRequireAuth) {
      onRequireAuth('Sign in to search for movies, web series, and artists', {
        type: 'search',
        query: e.target.value.trim(),
      });
      return;
    }
    if (error) setError('');
    onChange(e.target.value);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      if (dropdownOpen) {
        setDropdownOpen(false);
        setActiveIndex(-1);
      } else {
        onChange('');
        setError('');
      }
      return;
    }

    if (!dropdownOpen || flatSuggestions.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % flatSuggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? flatSuggestions.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && activeIndex >= 0 && flatSuggestions[activeIndex]) {
      e.preventDefault();
      selectSuggestion(flatSuggestions[activeIndex]);
    }
  };

  const showDropdown = Boolean(
    currentUser &&
      dropdownOpen &&
      trimmedValue.length >= 2 &&
      (loadingSuggestions || flatSuggestions.length > 0)
  );

  return (
    <div className="search-bar-container" ref={containerRef}>
      <form
        className={`marquee-search ${error ? 'marquee-search--has-error' : ''}`}
        onSubmit={handleFormSubmit}
        role="search"
      >
        <span className="marquee-search__icon" aria-hidden="true">
          <Search size={16} />
        </span>
        <input
          type="text"
          value={value}
          onChange={handleChange}
          onClick={handleInputInteraction}
          onFocus={handleInputInteraction}
          onKeyDown={handleKeyDown}
          placeholder="Search movies, series, events, stars..."
          aria-label="Search movies, series, events, and stars"
          aria-expanded={showDropdown}
          aria-autocomplete="list"
          aria-invalid={!!error}
          aria-describedby={error ? 'marquee-search-error' : undefined}
          autoComplete="off"
          maxLength={100}
        />
        {trimmedValue && currentUser && (
          <button
            type="button"
            onClick={() => {
              onChange('');
              setSuggestions({ movies: [], artists: [] });
              setDropdownOpen(false);
            }}
            aria-label="Clear search"
            style={{
              background: 'transparent',
              border: 'none',
              color: '#94a3b8',
              padding: '4px 6px',
              display: 'inline-flex',
              alignItems: 'center',
              cursor: 'pointer',
            }}
          >
            <X size={14} />
          </button>
        )}
        <button type="submit" className="btn-primary marquee-search__btn">Search</button>
      </form>

      {showDropdown && (
        <div
          className="search-suggestions-dropdown"
          role="listbox"
          aria-label="Search suggestions"
        >
          {loadingSuggestions && flatSuggestions.length === 0 && (
            <div className="search-suggestions-status">
              <Loader2 size={14} className="spin-icon" />
              <span>Finding movies, series, events &amp; stars...</span>
            </div>
          )}

          {movieSuggestions.length > 0 && (
            <div>
              <div className="search-suggestions-group-label">Movies</div>
              {movieSuggestions.map((m, idx) => {
                const thumb = posterUrl(m.poster_path, 'w92');
                const yr = m.release_date ? String(m.release_date).slice(0, 4) : 'TBA';
                const lang = m.original_language ? m.original_language.toUpperCase() : 'IN';
                const isSelected = activeIndex === idx;
                return (
                  <button
                    key={`movie:${m.id}`}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={`search-suggestion-item ${isSelected ? 'is-active' : ''}`}
                    onClick={() => selectSuggestion({ kind: 'movie', item: m })}
                  >
                    {thumb ? (
                      <img src={thumb} alt="" className="search-suggestion-thumb" loading="lazy" />
                    ) : (
                      <div className="search-suggestion-thumb search-suggestion-thumb-fallback">
                        <Film size={15} />
                      </div>
                    )}
                    <div className="search-suggestion-meta">
                      <span className="search-suggestion-title">{m.title}</span>
                      <span className="search-suggestion-sub">
                        Movie • {yr} • {lang}
                      </span>
                    </div>
                    {m.isUpcoming ? (
                      <span className="search-suggestion-badge search-suggestion-badge--upcoming">
                        Coming Soon
                      </span>
                    ) : (
                      <span className="search-suggestion-badge">Movie</span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {seriesSuggestions.length > 0 && (
            <div>
              <div className="search-suggestions-group-label">Series &amp; TV Shows</div>
              {seriesSuggestions.map((m, idx) => {
                const flatIdx = movieSuggestions.length + idx;
                const thumb = posterUrl(m.poster_path, 'w92');
                const yr = m.release_date ? String(m.release_date).slice(0, 4) : 'TBA';
                const lang = m.original_language ? m.original_language.toUpperCase() : 'IN';
                const isSelected = activeIndex === flatIdx;
                return (
                  <button
                    key={`tv:${m.id}`}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={`search-suggestion-item ${isSelected ? 'is-active' : ''}`}
                    onClick={() => selectSuggestion({ kind: 'movie', item: m })}
                  >
                    {thumb ? (
                      <img src={thumb} alt="" className="search-suggestion-thumb" loading="lazy" />
                    ) : (
                      <div className="search-suggestion-thumb search-suggestion-thumb-fallback">
                        <Tv size={15} />
                      </div>
                    )}
                    <div className="search-suggestion-meta">
                      <span className="search-suggestion-title">{m.title}</span>
                      <span className="search-suggestion-sub">
                        Series • {yr} • {lang}
                      </span>
                    </div>
                    <span className="search-suggestion-badge">Series</span>
                  </button>
                );
              })}
            </div>
          )}

          {eventSuggestions.length > 0 && (
            <div>
              <div className="search-suggestions-group-label">Live Events &amp; Shows</div>
              {eventSuggestions.map((evt, eIdx) => {
                const flatIdx = movieSuggestions.length + seriesSuggestions.length + eIdx;
                const isSelected = activeIndex === flatIdx;
                return (
                  <button
                    key={`event:${evt.id}`}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={`search-suggestion-item ${isSelected ? 'is-active' : ''}`}
                    onClick={() => selectSuggestion({ kind: 'event', item: evt })}
                  >
                    <div className="search-suggestion-thumb search-suggestion-thumb-fallback" style={{ color: '#e8b54d' }}>
                      <Sparkles size={15} />
                    </div>
                    <div className="search-suggestion-meta">
                      <span className="search-suggestion-title">{evt.title}</span>
                      <span className="search-suggestion-sub">
                        {evt.cityName} • {evt.venue} • {evt.dateLabel}
                      </span>
                    </div>
                    <span className="search-suggestion-badge">Event</span>
                  </button>
                );
              })}
            </div>
          )}

          {suggestions.artists.length > 0 && (
            <div>
              <div className="search-suggestions-group-label">Stars (Actors, Actresses &amp; Crew)</div>
              {suggestions.artists.map((person, pIdx) => {
                const flatIdx = movieSuggestions.length + seriesSuggestions.length + eventSuggestions.length + pIdx;
                const photo = profileUrl(person.profile_path, 'w185');
                const knownForText = (person.known_for || [])
                  .map((k) => k.title || k.name)
                  .filter(Boolean)
                  .slice(0, 2)
                  .join(', ');
                const isSelected = activeIndex === flatIdx;
                return (
                  <button
                    key={`person:${person.id}`}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={`search-suggestion-item ${isSelected ? 'is-active' : ''}`}
                    onClick={() => selectSuggestion({ kind: 'artist', item: person })}
                  >
                    {photo ? (
                      <img
                        src={photo}
                        alt=""
                        className="search-suggestion-thumb search-suggestion-thumb--person"
                        loading="lazy"
                      />
                    ) : (
                      <div className="search-suggestion-thumb search-suggestion-thumb--person search-suggestion-thumb-fallback">
                        <User size={15} />
                      </div>
                    )}
                    <div className="search-suggestion-meta">
                      <span className="search-suggestion-title">{person.name}</span>
                      <span className="search-suggestion-sub">
                        {person.known_for_department || 'Acting'}
                        {knownForText ? ` • ${knownForText}` : ''}
                      </span>
                    </div>
                    <span className="search-suggestion-badge">Artist</span>
                  </button>
                );
              })}
            </div>
          )}

          <button
            type="button"
            className="search-suggestions-footer-btn"
            onClick={() => {
              setDropdownOpen(false);
              onSubmit(trimmedValue);
            }}
          >
            <Search size={13} />
            <span>See all results for &ldquo;{trimmedValue}&rdquo;</span>
          </button>
        </div>
      )}

      {error && (
        <div id="marquee-search-error" className="marquee-search-error-msg" role="alert">
          <AlertCircle size={13} />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
