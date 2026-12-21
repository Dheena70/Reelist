import React, { useState } from 'react';
import {
  Building2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  MOVIE_LANGUAGE_CHIPS,
  MOVIE_GENRE_CHIPS,
  MOVIE_FORMAT_CHIPS,
} from '../data/movieFilters.js';

export default function MovieFiltersSidebar({
  selectedLanguages = [],
  onToggleLanguage,
  onClearLanguages,
  selectedGenreIds = [],
  onToggleGenre,
  onClearGenres,
  selectedFormats = [],
  onToggleFormat,
  onClearFormats,
  onClearAll,
  onBrowseByCinemas,
  mobileOpen = false,
  showBrowseByCinemas = true,
  browseCinemasLabel = 'Browse by Cinemas',
}) {
  const [openSections, setOpenSections] = useState({
    languages: true,
    genres: true,
    format: true,
  });

  const activeFilterCount =
    selectedLanguages.length + selectedGenreIds.length + selectedFormats.length;

  const toggleAccordion = (key) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <aside
      className={`bms-filters-sidebar ${mobileOpen ? 'is-mobile-open' : ''}`}
      aria-label="Movie Filters"
    >
      <div className="bms-filters-header">
        <h3 className="bms-filters-title">Filters</h3>
        {activeFilterCount > 0 && (
          <button
            type="button"
            className="bms-filter-clear-btn"
            onClick={onClearAll}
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
            onClick={onClearLanguages}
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
                  onClick={() => onToggleLanguage?.(lang.code)}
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
            onClick={onClearGenres}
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
                  onClick={() => onToggleGenre?.(genre.id)}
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
            onClick={onClearFormats}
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
                  onClick={() => onToggleFormat?.(fmt.id)}
                >
                  {fmt.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 4. Browse by Cinemas Button */}
      {showBrowseByCinemas && onBrowseByCinemas && (
        <button
          type="button"
          className="bms-browse-cinemas-btn"
          onClick={onBrowseByCinemas}
        >
          <Building2 size={14} />
          <span>{browseCinemasLabel}</span>
        </button>
      )}
    </aside>
  );
}
