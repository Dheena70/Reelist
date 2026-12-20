import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  MapPin,
  Search,
  LayoutGrid,
  Navigation,
  Loader2,
  Info,
  Ticket,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  SlidersHorizontal,
} from 'lucide-react';
import { getTheatersForCity } from '../data/theaters.js';
import {
  MOVIE_LANGUAGE_CHIPS,
  MOVIE_GENRE_CHIPS,
  MOVIE_FORMAT_CHIPS,
  filterMoviesBySelections,
  getSelectedFormatDimension,
  getLanguageChipLabel,
} from '../data/movieFilters.js';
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

function parseCatalogLangList(langStr) {
  if (!langStr || langStr === 'all') return [];
  return String(langStr)
    .split('|')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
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
  catalogLanguage = 'all',
  onCatalogLanguageChange,
  onOpenComingSoon,
}) {
  const [boardMode, setBoardMode] = useState('movies_grid'); // 'movies_grid' | 'by_theaters'
  const [filterQuery, setFilterQuery] = useState('');
  const [selectedLanguages, setSelectedLanguages] = useState(() => parseCatalogLangList(catalogLanguage));
  const [selectedGenreIds, setSelectedGenreIds] = useState([]);
  const [selectedFormats, setSelectedFormats] = useState([]);
  const [openSections, setOpenSections] = useState({
    languages: true,
    genres: true,
    format: true,
  });
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  useEffect(() => {
    setSelectedLanguages(parseCatalogLangList(catalogLanguage));
  }, [catalogLanguage]);

  const cityName = (cityDetails?.name || '').replace(/\s*\([^)]*\)/, '');
  const stateName = stateDetails?.name || '';
  const theaters = useMemo(() => getTheatersForCity(cityDetails?.id), [cityDetails?.id]);

  const toggleLanguage = (code) => {
    const clean = String(code).toLowerCase();
    setSelectedLanguages((prev) => {
      const next = prev.includes(clean)
        ? prev.filter((item) => item !== clean)
        : [...prev, clean];
      onCatalogLanguageChange?.(next.length > 0 ? next.join('|') : 'all');
      return next;
    });
  };

  const clearLanguages = () => {
    setSelectedLanguages([]);
    onCatalogLanguageChange?.('all');
  };

  const toggleGenre = (genreId) => {
    setSelectedGenreIds((prev) =>
      prev.includes(genreId) ? prev.filter((id) => id !== genreId) : [...prev, genreId]
    );
  };

  const toggleFormat = (formatId) => {
    setSelectedFormats((prev) =>
      prev.includes(formatId) ? prev.filter((id) => id !== formatId) : [...prev, formatId]
    );
  };

  const resetAllMovieFilters = () => {
    setSelectedLanguages([]);
    setSelectedGenreIds([]);
    setSelectedFormats([]);
    onCatalogLanguageChange?.('all');
  };

  const activeFilterCount =
    selectedLanguages.length + selectedGenreIds.length + selectedFormats.length;

  const prioritizedMovies = useMemo(
    () => prioritizeMoviesForState(movies, stateDetails?.preferredLanguages),
    [movies, stateDetails?.preferredLanguages]
  );

  const filteredMovies = useMemo(
    () =>
      filterMoviesBySelections(prioritizedMovies, {
        languages: selectedLanguages,
        genreIds: selectedGenreIds,
      }),
    [prioritizedMovies, selectedLanguages, selectedGenreIds]
  );

  const filteredTheaters = useMemo(() => {
    const q = filterQuery.trim().toLowerCase();
    return theaters.filter((t) => {
      if (q && !`${t.name} ${t.location} ${t.format}`.toLowerCase().includes(q)) {
        return false;
      }
      if (selectedFormats.length > 0) {
        const theaterFmt = String(t.format || '').toLowerCase();
        const hardwareSpecs = selectedFormats
          .map((fid) => MOVIE_FORMAT_CHIPS.find((f) => f.id === fid)?.theaterKeyword)
          .filter(Boolean);
        if (hardwareSpecs.length > 0) {
          const matchesSpec = hardwareSpecs.some((kw) => theaterFmt.includes(kw));
          if (!matchesSpec) return true; // Keep local cinemas visible so user always has booking options
        }
      }
      return true;
    });
  }, [theaters, filterQuery, selectedFormats]);

  const bookingPrefs = useMemo(() => {
    const preferredDim = getSelectedFormatDimension(selectedFormats);
    const preferredLang =
      selectedLanguages.length === 1 ? getLanguageChipLabel(selectedLanguages[0]) : undefined;
    return {
      dimension: preferredDim || undefined,
      language: preferredLang,
    };
  }, [selectedFormats, selectedLanguages]);

  const handleOpenMovieShowtimes = (movie) => {
    onOpenShowtimes?.(movie, bookingPrefs);
  };

  const toggleAccordion = (key) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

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
            {cityDetails?.id ? `${cityName}${stateName ? `, ${stateName}` : ''}` : 'All Cities (Pick your city above)'}
          </span>
          {cityDetails?.id && (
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
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', flex: '1 1 260px', justifyContent: 'flex-end' }}>
          {boardMode === 'by_theaters' && cityDetails?.id && (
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

          {boardMode === 'movies_grid' && (
            <button
              type="button"
              className="bms-mobile-filter-toggle"
              onClick={() => setMobileFiltersOpen((v) => !v)}
              aria-expanded={mobileFiltersOpen}
            >
              <SlidersHorizontal size={13} />
              <span>
                Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
              </span>
            </button>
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
              <span>Movies ({filteredMovies.length})</span>
            </button>
            {cityDetails?.id && (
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
            )}
          </div>
        </div>
      </div>

      {boardMode === 'movies_grid' ? (
        <div className="bms-catalog-layout">
          {/* Left Column: Collapsible Filters (Languages, Genres, Format, Browse by Cinemas) */}
          <aside
            className={`bms-filters-sidebar ${mobileFiltersOpen ? 'is-mobile-open' : ''}`}
            aria-label="Movie Filters"
          >
            <div className="bms-filters-header">
              <h3 className="bms-filters-title">Filters</h3>
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  className="bms-filter-clear-btn"
                  onClick={resetAllMovieFilters}
                >
                  Clear All
                </button>
              )}
            </div>

            {/* 1. Languages Filter Card */}
            <div className="bms-filter-card">
              <div className="bms-filter-card__head">
                <button
                  type="button"
                  className="bms-filter-accordion-btn"
                  onClick={() => toggleAccordion('languages')}
                  aria-expanded={openSections.languages}
                >
                  {openSections.languages ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  <span>Languages</span>
                </button>
                <button
                  type="button"
                  className="bms-filter-clear-btn"
                  onClick={clearLanguages}
                >
                  Clear
                </button>
              </div>
              {openSections.languages && (
                <div className="bms-filter-chips-grid">
                  {MOVIE_LANGUAGE_CHIPS.map((lang) => {
                    const isActive = selectedLanguages.includes(lang.code);
                    return (
                      <button
                        key={lang.code}
                        type="button"
                        aria-pressed={isActive}
                        className={`bms-filter-chip ${isActive ? 'is-active' : ''}`}
                        onClick={() => toggleLanguage(lang.code)}
                      >
                        {lang.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 2. Genres Filter Card */}
            <div className="bms-filter-card">
              <div className="bms-filter-card__head">
                <button
                  type="button"
                  className="bms-filter-accordion-btn"
                  onClick={() => toggleAccordion('genres')}
                  aria-expanded={openSections.genres}
                >
                  {openSections.genres ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  <span>Genres</span>
                </button>
                <button
                  type="button"
                  className="bms-filter-clear-btn"
                  onClick={() => setSelectedGenreIds([])}
                >
                  Clear
                </button>
              </div>
              {openSections.genres && (
                <div className="bms-filter-chips-grid">
                  {MOVIE_GENRE_CHIPS.map((genre) => {
                    const isActive = selectedGenreIds.includes(genre.id);
                    return (
                      <button
                        key={genre.id}
                        type="button"
                        aria-pressed={isActive}
                        className={`bms-filter-chip ${isActive ? 'is-active' : ''}`}
                        onClick={() => toggleGenre(genre.id)}
                      >
                        {genre.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 3. Format Filter Card */}
            <div className="bms-filter-card">
              <div className="bms-filter-card__head">
                <button
                  type="button"
                  className="bms-filter-accordion-btn"
                  onClick={() => toggleAccordion('format')}
                  aria-expanded={openSections.format}
                >
                  {openSections.format ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  <span>Format</span>
                </button>
                <button
                  type="button"
                  className="bms-filter-clear-btn"
                  onClick={() => setSelectedFormats([])}
                >
                  Clear
                </button>
              </div>
              {openSections.format && (
                <div className="bms-filter-chips-grid">
                  {MOVIE_FORMAT_CHIPS.map((fmt) => {
                    const isActive = selectedFormats.includes(fmt.id);
                    return (
                      <button
                        key={fmt.id}
                        type="button"
                        aria-pressed={isActive}
                        className={`bms-filter-chip ${isActive ? 'is-active' : ''}`}
                        onClick={() => toggleFormat(fmt.id)}
                      >
                        {fmt.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 4. Browse by Cinemas Button */}
            {cityDetails?.id && (
              <button
                type="button"
                className="bms-browse-cinemas-btn"
                onClick={() => setBoardMode('by_theaters')}
              >
                <Building2 size={14} />
                <span>Browse by Cinemas</span>
              </button>
            )}
          </aside>

          {/* Right Column: Movies In <City> + Quick Language Chips + Coming Soon Strip + Movie Grid */}
          <div className="bms-movies-main">
            <div className="bms-movies-header-block">
              <h3 className="bms-movies-city-title">
                {cityDetails?.id ? `Movies In ${cityName}` : 'Movies In Theatres'}
              </h3>

              {/* Quick Language Pill Strip (synced with left Languages filter) */}
              <div className="bms-lang-strip" role="group" aria-label="Quick language filter">
                {MOVIE_LANGUAGE_CHIPS.map((lang) => {
                  const isActive = selectedLanguages.includes(lang.code);
                  return (
                    <button
                      key={lang.code}
                      type="button"
                      aria-pressed={isActive}
                      className={`bms-lang-pill ${isActive ? 'is-active' : ''}`}
                      onClick={() => toggleLanguage(lang.code)}
                    >
                      {lang.label}
                    </button>
                  );
                })}
              </div>

              {/* Coming Soon Banner */}
              <div className="bms-coming-soon-banner">
                <strong>Coming Soon</strong>
                <button
                  type="button"
                  className="bms-coming-soon-link"
                  onClick={() => onOpenComingSoon?.()}
                >
                  <span>Explore Upcoming Movies</span>
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>

            {loading ? (
              <div style={{ padding: '2.5rem 1rem', textAlign: 'center', color: '#94a3b8', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                <Loader2 size={18} className="spin" />
                <span>Loading movies{cityName ? ` in ${cityName}` : ''}...</span>
              </div>
            ) : filteredMovies.length === 0 ? (
              <div className="state-panel" style={{ padding: '2rem', textAlign: 'center' }}>
                <p className="state-panel__title">
                  No movies match those filters{cityName ? ` in ${cityName}` : ''}.
                </p>
                {activeFilterCount > 0 && (
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={resetAllMovieFilters}
                    style={{ marginTop: '0.6rem' }}
                  >
                    Clear All Filters
                  </button>
                )}
              </div>
            ) : (
              <MovieGrid
                movies={filteredMovies}
                loading={loading}
                error={error}
                emptyLabel={`No movies found${cityName ? ` for ${cityName}` : ''}.`}
                onSelect={onSelectMovie}
                onOpenShowtimes={handleOpenMovieShowtimes}
                showShowtimes={Boolean(currentUser)}
                isGuestPreview={!currentUser}
                onRetry={onRetry}
              />
            )}
          </div>
        </div>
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
              Pick any cinema below to check movie showtimes, 2D / 3D seat view, and digital tickets.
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
                const primaryMovie = filteredMovies[0] || prioritizedMovies[0] || null;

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
