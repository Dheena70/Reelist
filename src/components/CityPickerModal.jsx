import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  X,
  Search,
  MapPin,
  Building2,
  Landmark,
  Check,
  ChevronRight,
} from 'lucide-react';
import {
  INDIAN_STATES,
  ALL_CITIES,
  getCitiesForState,
  getStateForCity,
} from '../data/theaters.js';

const POPULAR_CITY_IDS = [
  'mumbai',
  'delhi-ncr',
  'bengaluru',
  'hyderabad',
  'chandigarh',
  'ahmedabad',
  'pune',
  'chennai',
  'kolkata',
  'kochi',
];

const POPULAR_CITIES = POPULAR_CITY_IDS.map((id) => {
  const city = ALL_CITIES.find((c) => c.id === id);
  return city ? { ...city, shortName: city.name.replace(/\s*\([^)]*\)/, '') } : null;
}).filter(Boolean);

const CITY_SEARCH_ALIASES = {
  puducherry: ['pondicherry', 'pondy'],
  trichy: ['tiruchirappalli'],
  coimbatore: ['kovai'],
  nilgiris: ['ooty', 'udhagamandalam'],
  krishnagiri: ['hosur'],
  bengaluru: ['bangalore'],
  'delhi-ncr': ['delhi', 'new delhi', 'ncr', 'noida', 'ghaziabad'],
  chennai: ['madras'],
  kolkata: ['calcutta'],
  mumbai: ['bombay'],
  kochi: ['cochin', 'ernakulam'],
};

function matchesCityQuery(city, stateName, rawQuery) {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;
  const aliases = CITY_SEARCH_ALIASES[city.id] || [];
  const haystack = `${city.name} ${city.tamilName || ''} ${city.id} ${stateName} ${aliases.join(' ')}`.toLowerCase();
  return haystack.includes(q);
}

export default function CityPickerModal({
  selectedCityId = '',
  selectedStateId = '',
  onSelectCity,
  onSelectState,
  onClearCity,
  onClose,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [showAllCities, setShowAllCities] = useState(() => Boolean(selectedCityId && !POPULAR_CITY_IDS.includes(selectedCityId)));
  const [browseStateId, setBrowseStateId] = useState(() => selectedStateId || (selectedCityId ? getStateForCity(selectedCityId)?.id || '' : ''));
  const inputRef = useRef(null);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    const focusTimer = setTimeout(() => {
      if (inputRef.current) inputRef.current.focus();
    }, 30);

    return () => {
      clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  const stateNameById = useMemo(
    () => Object.fromEntries(INDIAN_STATES.map((st) => [st.id, st.name])),
    []
  );

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim();
    if (!q) return [];
    return ALL_CITIES.filter((c) => matchesCityQuery(c, stateNameById[c.stateId] || '', q));
  }, [searchQuery, stateNameById]);

  const allCitiesList = useMemo(() => {
    if (browseStateId) {
      return getCitiesForState(browseStateId);
    }
    return ALL_CITIES;
  }, [browseStateId]);

  const handleChooseCity = (cityId) => {
    if (onSelectCity) onSelectCity(cityId);
    onClose();
  };

  return (
    <div
      className="modal-scrim city-picker-scrim"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="city-picker-title"
    >
      <div className="city-picker-card" onClick={(e) => e.stopPropagation()}>
        <div className="city-picker-header">
          <div className="city-picker-title-row">
            <h2 id="city-picker-title" className="city-picker-title">
              <MapPin size={16} color="#e8b54d" aria-hidden="true" />
              <span>Select Your City or District</span>
            </h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              {selectedCityId && onClearCity && (
                <button
                  type="button"
                  className="city-picker-clear-selection"
                  onClick={() => {
                    onClearCity();
                    onClose();
                  }}
                >
                  Clear City
                </button>
              )}
              <button
                type="button"
                className="btn-close"
                onClick={onClose}
                aria-label="Close city selector"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          <div className="city-picker-search-wrap">
            <Search size={16} className="city-picker-search-icon" aria-hidden="true" />
            <input
              ref={inputRef}
              type="text"
              className="city-picker-search-input"
              aria-label="Search for your city"
              placeholder="Search for your city (e.g. Karaikal, Puducherry, Chennai, Mumbai)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                className="city-picker-search-clear"
                onClick={() => setSearchQuery('')}
                aria-label="Clear city search"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        <div className="city-picker-body">
          {searchQuery.trim() ? (
            <div>
              <div className="city-picker-section-label">
                Search Results ({searchMatches.length})
              </div>
              {searchMatches.length === 0 ? (
                <div className="city-picker-empty">
                  <p>No city or district found matching &ldquo;{searchQuery.trim()}&rdquo;.</p>
                  <button
                    type="button"
                    className="btn-outline"
                    onClick={() => setSearchQuery('')}
                  >
                    Clear Search
                  </button>
                </div>
              ) : (
                <div className="city-picker-all-grid">
                  {searchMatches.map((city) => {
                    const isSelected = selectedCityId === city.id;
                    const shortName = city.name.replace(/\s*\([^)]*\)/, '');
                    const stateName = stateNameById[city.stateId] || '';
                    return (
                      <button
                        key={city.id}
                        type="button"
                        className={`city-picker-city-item ${isSelected ? 'is-selected' : ''}`}
                        onClick={() => handleChooseCity(city.id)}
                      >
                        <div className="city-picker-city-main">
                          <span className="city-picker-city-name">{shortName}</span>
                          {city.tamilName && (
                            <span className="city-picker-city-local">{city.tamilName}</span>
                          )}
                        </div>
                        <div className="city-picker-city-meta">
                          <span>{stateName}</span>
                          <span>• {city.theatersCount} {city.theatersCount === 1 ? 'Cinema' : 'Cinemas'}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="city-picker-section-label">Popular Cities</div>
              <div className="city-picker-popular-grid" role="list" aria-label="Popular Cities">
                {POPULAR_CITIES.map((city) => {
                  const isSelected = selectedCityId === city.id;
                  return (
                    <button
                      key={city.id}
                      type="button"
                      className={`city-picker-popular-card ${isSelected ? 'is-selected' : ''}`}
                      onClick={() => handleChooseCity(city.id)}
                      title={`Select ${city.shortName} (${city.theatersCount} cinemas)`}
                    >
                      <div className="city-picker-popular-icon" aria-hidden="true">
                        {isSelected ? <Check size={20} /> : <Landmark size={20} />}
                      </div>
                      <span className="city-picker-popular-name">{city.shortName}</span>
                    </button>
                  );
                })}
              </div>

              <div className="city-picker-all-toggle-wrap">
                <button
                  type="button"
                  className="city-picker-all-toggle-btn"
                  aria-expanded={showAllCities}
                  onClick={() => setShowAllCities((prev) => !prev)}
                >
                  <Building2 size={14} aria-hidden="true" />
                  <span>{showAllCities ? 'Hide All Cities' : `View All Cities (${ALL_CITIES.length} across 36 States & UTs)`}</span>
                  <ChevronRight
                    size={14}
                    aria-hidden="true"
                    style={{ transform: showAllCities ? 'rotate(90deg)' : 'none', transition: 'transform 0.2s ease' }}
                  />
                </button>
              </div>

              {showAllCities && (
                <div className="city-picker-all-section">
                  <div className="city-picker-state-bar">
                    <label htmlFor="city-picker-state-select" className="city-picker-state-label">
                      Filter by State / Union Territory
                    </label>
                    <select
                      id="city-picker-state-select"
                      aria-label="Filter cities by State or Union Territory"
                      className="city-picker-state-select"
                      value={browseStateId}
                      onChange={(e) => {
                        const nextState = e.target.value;
                        setBrowseStateId(nextState);
                        if (onSelectState) onSelectState(nextState);
                      }}
                    >
                      <option value="">All 28 States &amp; 8 UTs ({ALL_CITIES.length} Cities)</option>
                      <optgroup label="28 Indian States">
                        {INDIAN_STATES.filter((st) => st.type !== 'ut').map((st) => (
                          <option key={st.id} value={st.id}>
                            {st.name}
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="8 Union Territories">
                        {INDIAN_STATES.filter((st) => st.type === 'ut').map((st) => (
                          <option key={st.id} value={st.id}>
                            {st.name}
                          </option>
                        ))}
                      </optgroup>
                    </select>
                  </div>

                  <div className="city-picker-all-grid" aria-label="All Cities Directory">
                    {allCitiesList.map((city) => {
                      const isSelected = selectedCityId === city.id;
                      const shortName = city.name.replace(/\s*\([^)]*\)/, '');
                      const stateName = stateNameById[city.stateId] || '';
                      return (
                        <button
                          key={city.id}
                          type="button"
                          className={`city-picker-city-item ${isSelected ? 'is-selected' : ''}`}
                          onClick={() => handleChooseCity(city.id)}
                        >
                          <div className="city-picker-city-main">
                            <span className="city-picker-city-name">{shortName}</span>
                            {city.tamilName && (
                              <span className="city-picker-city-local">{city.tamilName}</span>
                            )}
                          </div>
                          <div className="city-picker-city-meta">
                            <span>{stateName}</span>
                            <span>• {city.theatersCount} {city.theatersCount === 1 ? 'Cinema' : 'Cinemas'}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
