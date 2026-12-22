import { useEffect, useRef, useState, useMemo } from 'react';
import {
  X,
  Ticket,
  Calendar,
  Clock,
  MapPin,
  Sparkles,
  ExternalLink,
  Building2,
  Film,
  Navigation,
  Search,
  Smartphone,
  Popcorn,
  Eye,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { posterUrl } from '../api/tmdb.js';
import {
  INDIAN_STATES,
  ALL_CITIES,
  getTheatersForCity,
  getCityDetails,
  getSavedCity,
  saveCity,
} from '../data/theaters.js';
import {
  DEFAULT_SHOW_SLOTS,
  GLASS_3D_SURCHARGE_INR,
  MOVIE_EXPERIENCE_FORMATS,
  getMovieLanguageFormatOptions,
  getSlotFormatLabel,
  getPriceRangeLabel,
  getUpcomingShowDates,
  getAvailableShowSlots,
  isShowSlotAvailable,
} from '../utils/seatLayout.js';
import SeatSelectorView from './SeatSelectorView.jsx';

const FORMAT_FILTERS = [
  { id: 'all', label: 'All Screens' },
  { id: 'laser', label: '4K / Laser' },
  { id: 'atmos', label: 'Dolby Atmos' },
];

const TIME_WINDOWS = ['All Shows', ...DEFAULT_SHOW_SLOTS.map((s) => s.time)];

export default function ShowtimesModal({
  movie,
  onClose,
  onWatchTrailer,
  _onSelectMovie,
  initialCityId,
  onCityChange,
  initialTheaterId,
  initialSlot,
  initialDimension,
  initialLanguage,
  currentUser,
  onRequireAuth,
}) {
  const [viewMode, setViewMode] = useState(() => (initialTheaterId && !initialSlot ? 'by_theater' : 'by_movie')); // 'by_movie' | 'by_theater'
  const [selectedCityId, setSelectedCityId] = useState(() => initialCityId || getSavedCity());
  const [districtSearch, setDistrictSearch] = useState('');
  const [cinemaSearch, setCinemaSearch] = useState('');
  const [formatFilter, setFormatFilter] = useState('all');
  const [timeFilter, setTimeFilter] = useState('All Shows');
  const [showFilters, setShowFilters] = useState(false);
  const [nowTick, setNowTick] = useState(() => new Date());
  const upcomingDates = useMemo(() => getUpcomingShowDates(nowTick), [nowTick]);
  const [selectedDate, setSelectedDate] = useState(() => getUpcomingShowDates()[0].iso);
  const [activeSeatSession, setActiveSeatSession] = useState(() => {
    const initDate = getUpcomingShowDates()[0].iso;
    if (initialSlot && isShowSlotAvailable(initialSlot, initDate)) {
      const cityTheaters = getTheatersForCity(initialCityId || getSavedCity());
      const matchedTheater = cityTheaters.find((t) => t.id === initialTheaterId) || cityTheaters[0];
      if (matchedTheater) {
        return { theater: matchedTheater, slot: initialSlot };
      }
    }
    return null;
  }); // { theater, slot } | null

  const cityDetails = useMemo(() => getCityDetails(selectedCityId), [selectedCityId]);
  const theaters = useMemo(() => getTheatersForCity(selectedCityId), [selectedCityId]);

  const [selectedTheaterId, setSelectedTheaterId] = useState(() => initialTheaterId || theaters[0]?.id || '');
  const [currentMovie, setCurrentMovie] = useState(movie || null);
  const languageFormatOptions = useMemo(() => getMovieLanguageFormatOptions(currentMovie), [currentMovie]);
  const [selectedLanguage, setSelectedLanguage] = useState(
    () => initialLanguage || getMovieLanguageFormatOptions(movie)[0]?.label || 'Tamil'
  );
  const [selectedDimension, setSelectedDimension] = useState(() => {
    if (initialDimension === '3D' || initialDimension === '2D') return initialDimension;
    return /3d/i.test(initialSlot?.format || '') ? '3D' : '2D';
  });
  const [showFormatPickerModal, setShowFormatPickerModal] = useState(false);
  const [showCityPicker, setShowCityPicker] = useState(() => !(initialCityId || getSavedCity()));
  const modalRef = useRef(null);

  const dynamicPriceRangeLabel = useMemo(() => getPriceRangeLabel(selectedDimension), [selectedDimension]);

  const stateNameById = useMemo(
    () => Object.fromEntries(INDIAN_STATES.map((st) => [st.id, st.name])),
    []
  );

  const citySuggestions = useMemo(() => {
    const q = districtSearch.toLowerCase().trim();
    if (!q) return [];
    const aliases = {
      puducherry: 'pondicherry pondy',
      trichy: 'tiruchirappalli',
      coimbatore: 'kovai',
      nilgiris: 'ooty udhagamandalam',
      krishnagiri: 'hosur',
      bengaluru: 'bangalore',
      'delhi-ncr': 'delhi new delhi noida gurgaon',
      chennai: 'madras',
      kolkata: 'calcutta',
      mumbai: 'bombay',
      kochi: 'cochin ernakulam',
    };
    return ALL_CITIES.filter((c) => {
      const stateName = stateNameById[c.stateId] || '';
      const alias = aliases[c.id] || '';
      const hay = `${c.name} ${c.id} ${stateName} ${alias}`.toLowerCase();
      return hay.includes(q);
    }).slice(0, 10);
  }, [districtSearch, stateNameById]);

  const popularQuickCities = useMemo(
    () =>
      ['chennai', 'mumbai', 'bengaluru', 'delhi-ncr', 'hyderabad', 'kochi']
        .map((id) => ALL_CITIES.find((c) => c.id === id))
        .filter(Boolean),
    []
  );

  const filteredTheaters = useMemo(() => {
    return theaters.filter((t) => {
      if (cinemaSearch.trim()) {
        const q = cinemaSearch.toLowerCase().trim();
        const hay = `${t.name} ${t.shortName} ${t.location}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      const fmt = (t.format || '').toLowerCase();
      if (formatFilter === 'laser' && !fmt.includes('laser') && !fmt.includes('4k')) return false;
      if (formatFilter === 'atmos' && !fmt.includes('atmos')) return false;
      return true;
    });
  }, [theaters, cinemaSearch, formatFilter]);

  const availableSlotsForDate = useMemo(
    () => getAvailableShowSlots(DEFAULT_SHOW_SLOTS, selectedDate, nowTick),
    [selectedDate, nowTick]
  );

  const visibleSlots = useMemo(() => {
    if (timeFilter === 'All Shows') return availableSlotsForDate;
    return availableSlotsForDate.filter((s) => s.time === timeFilter);
  }, [availableSlotsForDate, timeFilter]);

  const activeFilterCount =
    (formatFilter !== 'all' ? 1 : 0) +
    (timeFilter !== 'All Shows' ? 1 : 0) +
    (cinemaSearch.trim() ? 1 : 0);

  useEffect(() => {
    const intervalId = setInterval(() => {
      setNowTick(new Date());
    }, 30_000);
    return () => clearInterval(intervalId);
  }, []);

  const prevInitialCityRef = useRef(initialCityId);
  // Synchronize selectedCityId when parent initialCityId prop actually changes
  useEffect(() => {
    if (initialCityId && initialCityId !== prevInitialCityRef.current) {
      prevInitialCityRef.current = initialCityId;
      setSelectedCityId(initialCityId);
      setActiveSeatSession(null);
    } else {
      prevInitialCityRef.current = initialCityId;
    }
  }, [initialCityId]);

  // Synchronize theater selection when city changes
  useEffect(() => {
    if (theaters.length > 0 && !theaters.some((t) => t.id === selectedTheaterId)) {
      setSelectedTheaterId(theaters[0].id);
    }
  }, [theaters, selectedTheaterId]);

  useEffect(() => {
    if (movie) {
      setCurrentMovie(movie);
      setSelectedLanguage(initialLanguage || getMovieLanguageFormatOptions(movie)[0]?.label || 'Tamil');
      if (initialDimension === '3D' || initialDimension === '2D') {
        setSelectedDimension(initialDimension);
      }
    }
  }, [movie, initialLanguage, initialDimension]);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function onKeyDown(e) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  if (!currentMovie) return null;

  const poster = posterUrl(currentMovie.poster_path, 'w342');
  const releaseLabel =
    currentMovie.release_label ||
    (currentMovie.release_date ? `In Theaters: ${currentMovie.release_date}` : 'Now in Theaters');

  const selectedTheater = theaters.find((t) => t.id === selectedTheaterId) || theaters[0];
  const defaultSlot = visibleSlots.find((s) => s.id === '1845') || visibleSlots[0] || null;
  const cinemaDefaultSlot = availableSlotsForDate.find((s) => s.id === '1845') || availableSlotsForDate[0] || null;
  const tomorrowIso = upcomingDates[1]?.iso || selectedDate;

  const handleCityChange = (cityId) => {
    setSelectedCityId(cityId);
    setActiveSeatSession(null);
    if (cityId) {
      prevInitialCityRef.current = cityId;
      saveCity(cityId);
      if (onCityChange) onCityChange(cityId);
      setShowCityPicker(false);
    }
    setDistrictSearch('');
    setCinemaSearch('');
  };

  const getMapsUrl = (theater) => {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      `${theater.name} ${theater.location} ${cityDetails?.name || ''}`
    )}`;
  };

  const openSeatSession = (theater, slot) => {
    setActiveSeatSession({
      theater,
      slot: {
        ...slot,
        dimension: selectedDimension,
        language: selectedLanguage,
        displayFormat: getSlotFormatLabel(slot, selectedDimension),
      },
    });
  };

  return (
    <div
      className="showtimes-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="showtimes-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={`showtimes-modal-container ${activeSeatSession ? 'showtimes-modal-container--seats' : ''}`} ref={modalRef}>
        <button
          type="button"
          className="showtimes-modal__close"
          onClick={onClose}
          aria-label="Close Showtimes"
        >
          <X size={18} />
        </button>

        {activeSeatSession ? (
          <SeatSelectorView
            movie={currentMovie}
            theater={activeSeatSession.theater}
            cityDetails={cityDetails}
            showSlot={activeSeatSession.slot}
            availableSlots={availableSlotsForDate}
            onSelectSlot={(nextSlot) =>
              setActiveSeatSession((prev) =>
                prev
                  ? {
                      ...prev,
                      slot: {
                        ...nextSlot,
                        dimension: selectedDimension,
                        language: selectedLanguage,
                        displayFormat: getSlotFormatLabel(nextSlot, selectedDimension),
                      },
                    }
                  : null
              )
            }
            showDate={selectedDate}
            mapsUrl={getMapsUrl(activeSeatSession.theater)}
            currentUser={currentUser}
            onRequireAuth={onRequireAuth}
            onBack={() => setActiveSeatSession(null)}
            onClose={onClose}
          />
        ) : (
          <>
            {/* Reelist Booking Step Progress Bar */}
            <div className="reelist-booking-steps" aria-label="Booking progress">
              <span className="booking-step-pill is-active">1. Showtimes</span>
              <span className="booking-step-sep">→</span>
              <span className="booking-step-pill">2. Seats &amp; 2D/3D View</span>
              <span className="booking-step-sep">→</span>
              <span className="booking-step-pill">3. Snacks &amp; Summary</span>
              <span className="booking-step-sep">→</span>
              <span className="booking-step-pill">4. Digital Ticket</span>
            </div>

            {/* Compact City / District Selector Bar (expands cleanly on demand) */}
            <div className="showtimes-city-selector-section">
              <div className="city-selector-header">
                <span className="city-selector-title">
                  <MapPin size={13} className="city-pin-icon" />
                  <span>
                    {cityDetails
                      ? `${cityDetails.name} • ${theaters.length} Active ${theaters.length === 1 ? 'Cinema' : 'Cinemas'}`
                      : 'Search your city or district'}
                  </span>
                </span>
                <button
                  type="button"
                  className="city-current-badge"
                  onClick={() => setShowCityPicker((prev) => !prev)}
                  style={{ cursor: 'pointer' }}
                  aria-expanded={showCityPicker}
                >
                  {showCityPicker ? 'Hide Search ▲' : cityDetails ? 'Change City ▾' : 'Search City ▾'}
                </button>
              </div>

              {(showCityPicker || !cityDetails) && (
                <div className="showtime-city-search-box">
                  <div className="city-search-input-wrap" style={{ marginTop: '8px' }}>
                    <Search size={13} className="city-search-icon" />
                    <input
                      type="text"
                      className="city-search-input"
                      aria-label="Search district or city"
                      placeholder="Search city or district (e.g. Chennai, Mumbai, Karaikal)..."
                      value={districtSearch}
                      onChange={(e) => setDistrictSearch(e.target.value)}
                      autoComplete="off"
                    />
                    {districtSearch && (
                      <button
                        type="button"
                        className="city-search-clear"
                        onClick={() => setDistrictSearch('')}
                        title="Clear district search"
                      >
                        <X size={12} />
                      </button>
                    )}
                  </div>

                  {districtSearch.trim() ? (
                    <div className="showtime-city-suggestions" role="listbox" aria-label="City suggestions">
                      {citySuggestions.length === 0 ? (
                        <div className="showtime-city-suggestion-empty">
                          No matching city found for &ldquo;{districtSearch.trim()}&rdquo;.
                        </div>
                      ) : (
                        citySuggestions.map((c) => {
                          const stateName = stateNameById[c.stateId] || '';
                          const tCount = getTheatersForCity(c.id).length;
                          return (
                            <button
                              key={c.id}
                              type="button"
                              role="option"
                              aria-selected={selectedCityId === c.id}
                              className={`showtime-city-suggestion-item ${selectedCityId === c.id ? 'is-selected' : ''}`}
                              onClick={() => handleCityChange(c.id)}
                            >
                              <span className="showtime-city-suggestion-name">{c.name}</span>
                              <span className="showtime-city-suggestion-meta">
                                {stateName} • {tCount} {tCount === 1 ? 'Cinema' : 'Cinemas'}
                              </span>
                            </button>
                          );
                        })
                      )}
                    </div>
                  ) : (
                    <div className="showtime-city-quick-picks" aria-label="Popular Cities">
                      {popularQuickCities.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          className={`city-select-chip ${selectedCityId === c.id ? 'is-selected' : ''}`}
                          onClick={() => handleCityChange(c.id)}
                        >
                          <span className="city-chip-en">{c.name.replace(/\s*\([^)]*\)/, '')}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Modal Mode Selector: By Movie vs Browse by Cinema */}
            <div className="showtimes-view-toggle">
              <button
                type="button"
                className={`view-toggle-btn ${viewMode === 'by_movie' ? 'is-active' : ''}`}
                onClick={() => setViewMode('by_movie')}
              >
                <Film size={14} />
                <span>By Movie</span>
              </button>
              <button
                type="button"
                className={`view-toggle-btn ${viewMode === 'by_theater' ? 'is-active' : ''}`}
                onClick={() => setViewMode('by_theater')}
              >
                <Building2 size={14} />
                <span>
                  {cityDetails ? `${cityDetails.name} Cinemas (${theaters.length})` : 'Browse Cinemas'}
                </span>
              </button>
            </div>

            {/* Reelist Direct Ticketing Notice */}
            <div className="showtimes-disclosure-notice reelist-ticketing-banner">
              <Ticket size={15} color="#e8b54d" style={{ flexShrink: 0 }} />
              <span>
                <strong>Reelist Ticket Booking:</strong> Pick a date and showtime below to check <strong>2D &amp; 3D Seat View</strong>, add snacks, and get your digital ticket (₹0 online, pay at theatre).
              </span>
            </div>

            {viewMode === 'by_movie' ? (
              <>
                {/* Header with Movie Info */}
                <div className="showtimes-modal__header">
                  <div className="showtimes-modal__poster-wrap">
                    {poster ? (
                      <img
                        src={poster}
                        alt={`${currentMovie.title} theatrical poster`}
                        width="85"
                        height="128"
                        className="showtimes-modal__poster"
                      />
                    ) : (
                      <div className="showtimes-modal__poster-placeholder">
                        <Ticket size={24} />
                      </div>
                    )}
                  </div>
                  <div className="showtimes-modal__info">
                    <span className="showtimes-modal__tag">
                      <Sparkles size={12} />
                      <span>
                        {cityDetails ? `BOX OFFICE • ${cityDetails.name.toUpperCase()}` : 'PICK YOUR CITY ABOVE'}
                      </span>
                    </span>
                    <h2 id="showtimes-modal-title" className="showtimes-modal__title">
                      {currentMovie.title} <span style={{ fontSize: '0.78em', color: selectedDimension === '3D' ? '#38bdf8' : '#e8b54d', fontWeight: 800 }}>({selectedDimension})</span>
                    </h2>
                    <div className="showtimes-modal__meta">
                      <span className="showtimes-modal__badge showtimes-modal__badge--date">
                        <Calendar size={12} />
                        <span>{currentMovie.full_release_date || releaseLabel}</span>
                      </span>
                      {currentMovie.duration && (
                        <span className="showtimes-modal__badge showtimes-modal__badge--date">
                          <Clock size={12} />
                          <span>{currentMovie.duration}</span>
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowFormatPickerModal(true)}
                        className="showtimes-modal__badge showtimes-modal__badge--rating"
                        style={{ cursor: 'pointer', border: '1px solid rgba(232,181,77,0.45)', background: 'rgba(232,181,77,0.14)', color: '#e8b54d', fontWeight: 800 }}
                        title="Select language and 2D / 3D format"
                      >
                        <span>{selectedLanguage} • {selectedDimension} ▾</span>
                      </button>
                      {Number(currentMovie.vote_average) > 0 && (
                        <span className="showtimes-modal__badge showtimes-modal__badge--rating">
                          ★ {Number(currentMovie.vote_average).toFixed(1)} / 10
                        </span>
                      )}
                    </div>
                    <div className="showtimes-modal__actions-row">
                      {theaters[0] && defaultSlot ? (
                        <button
                          type="button"
                          className="showtimes-primary-btn"
                          onClick={() => openSeatSession(theaters[0], defaultSlot)}
                        >
                          <Ticket size={13} />
                          <span>Quick Book Seats ({theaters[0].shortName} • {selectedDimension})</span>
                        </button>
                      ) : theaters[0] && upcomingDates[1] ? (
                        <button
                          type="button"
                          className="showtimes-primary-btn"
                          onClick={() => {
                            setSelectedDate(tomorrowIso);
                            setTimeFilter('All Shows');
                          }}
                        >
                          <Calendar size={13} />
                          <span>View Tomorrow&apos;s Shows</span>
                        </button>
                      ) : null}

                      {onWatchTrailer && (
                        <button
                          type="button"
                          className="showtimes-modal__trailer-link"
                          onClick={() => {
                            onClose();
                            onWatchTrailer(currentMovie);
                          }}
                        >
                          <span>▶ Trailer &amp; Movie Details</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* 5-Day Date Strip + Filters (Search, Format, Showtime Window) */}
                <div className="showtimes-controls-strip">
                  <div className="date-strip-row" role="tablist" aria-label="Select show date">
                    {upcomingDates.map((d) => (
                      <button
                        key={d.iso}
                        type="button"
                        role="tab"
                        aria-selected={selectedDate === d.iso}
                        className={`date-pill-btn ${selectedDate === d.iso ? 'is-active' : ''}`}
                        onClick={() => setSelectedDate(d.iso)}
                      >
                        <span className="date-pill-btn__day">{d.weekday}</span>
                        <span className="date-pill-btn__num">{d.dayNum}</span>
                        <span className="date-pill-btn__mon">{d.month}</span>
                      </button>
                    ))}
                  </div>

                  <div className="showtimes-filter-toggle-row">
                    <button
                      type="button"
                      className={`showtimes-filter-toggle-btn ${showFilters || activeFilterCount > 0 ? 'is-active' : ''}`}
                      onClick={() => setShowFilters((v) => !v)}
                      aria-expanded={showFilters}
                    >
                      <SlidersHorizontal size={13} />
                      <span>
                        Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
                      </span>
                      <span className="showtimes-filter-summary">
                        {selectedDimension} • {selectedLanguage}
                        {timeFilter !== 'All Shows' ? ` • ${timeFilter}` : ''}
                      </span>
                      {showFilters ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                    </button>
                  </div>

                  {showFilters && (
                    <div className="showtime-filter-bar">
                      <div className="filter-pills-group" role="group" aria-label="Select movie experience format">
                        {MOVIE_EXPERIENCE_FORMATS.map((dim) => (
                          <button
                            key={dim}
                            type="button"
                            aria-pressed={selectedDimension === dim}
                            className={`filter-chip-btn ${selectedDimension === dim ? 'is-active' : ''}`}
                            onClick={() => setSelectedDimension(dim)}
                          >
                            {dim === '3D' ? `3D (+₹${GLASS_3D_SURCHARGE_INR} Glass)` : '2D'}
                          </button>
                        ))}
                        <button
                          type="button"
                          className="filter-chip-btn"
                          onClick={() => setShowFormatPickerModal(true)}
                        >
                          Language: {selectedLanguage} ▾
                        </button>
                      </div>

                      <div className="cinema-filter-search">
                        <Search size={13} className="city-search-icon" />
                        <input
                          type="text"
                          className="city-search-input"
                          aria-label={`Filter cinemas in ${cityDetails?.name || 'selected district'}`}
                          placeholder={`Filter cinemas in ${cityDetails?.name || 'selected district'}...`}
                          value={cinemaSearch}
                          onChange={(e) => setCinemaSearch(e.target.value)}
                        />
                        {cinemaSearch && (
                          <button
                            type="button"
                            className="city-search-clear"
                            onClick={() => setCinemaSearch('')}
                            aria-label="Clear cinema search"
                          >
                            <X size={12} />
                          </button>
                        )}
                      </div>

                      <div className="filter-pills-group" role="group" aria-label="Filter by screen format">
                        {FORMAT_FILTERS.map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            className={`filter-chip-btn ${formatFilter === f.id ? 'is-active' : ''}`}
                            onClick={() => setFormatFilter(f.id)}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>

                      <div className="filter-pills-group" role="group" aria-label="Filter by showtime">
                        {TIME_WINDOWS.map((win) => (
                          <button
                            key={win}
                            type="button"
                            className={`filter-chip-btn ${timeFilter === win ? 'is-active' : ''}`}
                            onClick={() => setTimeFilter(win)}
                          >
                            {win}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Theaters List */}
                <div className="showtimes-theaters-list">
                  {!cityDetails ? (
                    <div className="theaters-empty-filter">
                      <p>Select your city or district above to see active local cinemas, showtimes, and ticket prices ({dynamicPriceRangeLabel}).</p>
                    </div>
                  ) : (
                    <>
                      <div className="theaters-list-heading">
                        <h3>
                          Cinemas in {cityDetails.name} ({filteredTheaters.length}
                          {filteredTheaters.length !== theaters.length ? ` of ${theaters.length}` : ''})
                        </h3>
                        <span className="theaters-price-note">
                          Tickets {dynamicPriceRangeLabel}{selectedDimension === '3D' ? ' (incl. 3D Glass)' : ''}
                        </span>
                      </div>

                      {filteredTheaters.length === 0 ? (
                        <div className="theaters-empty-filter">
                          <p>No cinemas match those filters in {cityDetails.name}.</p>
                          <button
                            type="button"
                            className="btn-outline"
                            onClick={() => {
                              setCinemaSearch('');
                              setFormatFilter('all');
                              setTimeFilter('All Shows');
                            }}
                          >
                            Reset Filters
                          </button>
                        </div>
                      ) : (
                        filteredTheaters.map((theater) => (
                      <div key={theater.id} className="theater-schedule-card">
                        <div className="theater-schedule-card__info">
                          <div className="theater-schedule-card__name-row">
                            <div className="theater-title-group">
                              <h3 className="theater-name">{theater.name}</h3>
                              {theater.distance && (
                                <span className="theater-distance-pill">
                                  <Navigation size={10} />
                                  <span>{theater.distance}</span>
                                </span>
                              )}
                            </div>
                            <span className="theater-format-badge">{theater.format}</span>
                          </div>
                          <div className="theater-location">
                            <MapPin size={12} />
                            <span>{theater.location}</span>
                          </div>
                          <div className="theater-amenities-row">
                            <span className="theater-amenity-tag theater-amenity-tag--mticket">
                              <Smartphone size={11} />
                              <span>M-Ticket</span>
                            </span>
                            <span className="theater-amenity-tag theater-amenity-tag--food">
                              <Popcorn size={11} />
                              <span>Snacks &amp; Combos</span>
                            </span>
                            <span className="theater-amenity-tag">
                              <Eye size={11} />
                              <span>3D Seat Preview</span>
                            </span>
                            <span className="theater-amenity-tag">{dynamicPriceRangeLabel}</span>
                          </div>
                        </div>

                        {/* Interactive Showtime Slots -> Opens Reelist Seat Selector + 3D Hall + Seat View */}
                        {visibleSlots.length > 0 ? (
                          <div className="showtime-slots-row" role="group" aria-label={`Showtimes at ${theater.name}`}>
                            {visibleSlots.map((slot) => {
                              const slotFormatDisplay = getSlotFormatLabel(slot, selectedDimension);
                              return (
                                <button
                                  key={slot.id}
                                  type="button"
                                  className="showtime-slot-pill"
                                  onClick={() => openSeatSession(theater, slot)}
                                  title={`Select seats & preview screen view for ${slot.time} (${slotFormatDisplay}) at ${theater.name}`}
                                >
                                  <span className="showtime-slot-pill__time">{slot.time}</span>
                                  <span className="showtime-slot-pill__fmt">{slotFormatDisplay}</span>
                                </button>
                              );
                            })}
                          </div>
                        ) : (
                          <div style={{ fontSize: '12px', color: '#94a3b8', padding: '8px 0 2px', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <span>
                              {availableSlotsForDate.length === 0
                                ? 'All shows for today have already started.'
                                : `No remaining ${timeFilter.toLowerCase()} shows today.`}
                            </span>
                            {availableSlotsForDate.length === 0 && upcomingDates[1] && (
                              <button
                                type="button"
                                className="btn-outline"
                                style={{ padding: '4px 10px', fontSize: '11.5px', borderRadius: '6px' }}
                                onClick={() => {
                                  setSelectedDate(tomorrowIso);
                                  setTimeFilter('All Shows');
                                }}
                              >
                                View Tomorrow&apos;s Shows
                              </button>
                            )}
                          </div>
                        )}

                        {/* Actions: Native Reelist Seat Picker & Google Maps Directions */}
                        <div style={{ display: 'flex', gap: '8px', marginTop: '12px', flexWrap: 'wrap' }}>
                          {defaultSlot ? (
                            <button
                              type="button"
                              className="showtimes-primary-btn"
                              style={{ flex: '1 1 180px', justifyContent: 'center' }}
                              onClick={() => openSeatSession(theater, defaultSlot)}
                            >
                              <Ticket size={13} />
                              <span>Select Seats ({selectedDimension})</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="showtimes-primary-btn"
                              style={{ flex: '1 1 180px', justifyContent: 'center' }}
                              onClick={() => {
                                if (availableSlotsForDate.length === 0 && upcomingDates[1]) {
                                  setSelectedDate(tomorrowIso);
                                }
                                setTimeFilter('All Shows');
                              }}
                            >
                              <Calendar size={13} />
                              <span>
                                {availableSlotsForDate.length === 0 ? "Check Tomorrow's Shows" : 'Show All Remaining'}
                              </span>
                            </button>
                          )}
                          <a
                            href={getMapsUrl(theater)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn-outline"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                              padding: '8px 12px',
                              fontSize: '0.8rem',
                              textDecoration: 'none',
                              borderRadius: '8px',
                            }}
                            title={`Directions to ${theater.name} on Google Maps`}
                          >
                            <MapPin size={12} />
                            <span>Directions</span>
                            <ExternalLink size={10} />
                          </a>
                        </div>
                      </div>
                    ))
                      )}
                    </>
                  )}
                </div>
              </>
            ) : (
              /* VIEW MODE 2: BROWSE BY CINEMA */
              <div className="showtimes-by-cinema-view">
                <div className="cinema-selector-bar" role="tablist" aria-label="Cinemas in selected city">
                  {theaters.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      className={`cinema-tab-chip ${selectedTheaterId === t.id ? 'is-active' : ''}`}
                      onClick={() => setSelectedTheaterId(t.id)}
                    >
                      <Building2 size={13} />
                      <span>{t.shortName}</span>
                    </button>
                  ))}
                </div>

                {selectedTheater && (
                  <div className="cinema-spotlight-card">
                    <div className="cinema-spotlight-header">
                      <div>
                        <h3 className="cinema-spotlight-title">{selectedTheater.name}</h3>
                        <div className="cinema-spotlight-location">
                          <MapPin size={12} />
                          <span>{selectedTheater.location}</span>
                          {selectedTheater.distance && (
                            <>
                              <span className="spotlight-dot">•</span>
                              <span className="spotlight-dist">{selectedTheater.distance}</span>
                            </>
                          )}
                        </div>
                      </div>
                      <span className="cinema-spotlight-format">{selectedTheater.format}</span>
                    </div>

                    <div className="theater-amenities-row" style={{ marginTop: '10px' }}>
                      <span className="theater-amenity-tag theater-amenity-tag--mticket">
                        <Smartphone size={11} />
                        <span>M-Ticket Enabled</span>
                      </span>
                      <span className="theater-amenity-tag theater-amenity-tag--food">
                        <Popcorn size={11} />
                        <span>Snacks Pre-order</span>
                      </span>
                      <span className="theater-amenity-tag">
                        <Eye size={11} />
                        <span>3D Seat Preview</span>
                      </span>
                      <span className="theater-amenity-tag">{dynamicPriceRangeLabel}</span>
                    </div>

                    <div style={{ marginTop: '14px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap', marginBottom: '8px' }}>
                        <div style={{ fontSize: '11.5px', fontWeight: 700, color: '#cbd5e1' }}>
                          Select Show Date &amp; Timing ({currentMovie.title} • {selectedLanguage} • {selectedDimension})
                        </div>
                        <div style={{ display: 'inline-flex', gap: '6px' }}>
                          {MOVIE_EXPERIENCE_FORMATS.map((dim) => (
                            <button
                              key={dim}
                              type="button"
                              className={`filter-chip-btn ${selectedDimension === dim ? 'is-active' : ''}`}
                              onClick={() => setSelectedDimension(dim)}
                            >
                              {dim}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="date-strip-row" role="tablist" aria-label="Select date for cinema">
                        {upcomingDates.map((d) => (
                          <button
                            key={d.iso}
                            type="button"
                            className={`date-pill-btn ${selectedDate === d.iso ? 'is-active' : ''}`}
                            onClick={() => setSelectedDate(d.iso)}
                          >
                            <span className="date-pill-btn__day">{d.weekday}</span>
                            <span className="date-pill-btn__num">{d.dayNum}</span>
                            <span className="date-pill-btn__mon">{d.month}</span>
                          </button>
                        ))}
                      </div>
                      {availableSlotsForDate.length > 0 ? (
                        <div className="showtime-slots-row" style={{ marginTop: '10px' }}>
                          {availableSlotsForDate.map((slot) => {
                            const slotFormatDisplay = getSlotFormatLabel(slot, selectedDimension);
                            return (
                              <button
                                key={slot.id}
                                type="button"
                                className="showtime-slot-pill"
                                onClick={() => openSeatSession(selectedTheater, slot)}
                              >
                                <span className="showtime-slot-pill__time">{slot.time}</span>
                                <span className="showtime-slot-pill__fmt">{slotFormatDisplay}</span>
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '10px', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <span>All shows for today have already started.</span>
                          {upcomingDates[1] && (
                            <button
                              type="button"
                              className="btn-outline"
                              style={{ padding: '4px 10px', fontSize: '11.5px', borderRadius: '6px' }}
                              onClick={() => setSelectedDate(tomorrowIso)}
                            >
                              View Tomorrow&apos;s Shows
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    <div style={{ display: 'flex', gap: '10px', marginTop: '16px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn-primary"
                        onClick={() => {
                          if (cinemaDefaultSlot) {
                            openSeatSession(selectedTheater, cinemaDefaultSlot);
                          } else if (upcomingDates[1]) {
                            setSelectedDate(tomorrowIso);
                          }
                        }}
                        style={{ padding: '10px 16px', fontSize: '0.85rem', borderRadius: '8px' }}
                      >
                        <Ticket size={14} />
                        <span>{cinemaDefaultSlot ? 'Select Seats & Screen View' : "Check Tomorrow's Shows"}</span>
                      </button>
                      <a
                        href={getMapsUrl(selectedTheater)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-outline"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          padding: '10px 16px',
                          fontSize: '0.85rem',
                          textDecoration: 'none',
                          borderRadius: '8px',
                        }}
                        title={`Open ${selectedTheater.name} on Google Maps`}
                      >
                        <MapPin size={13} />
                        <span>Open in Google Maps</span>
                        <ExternalLink size={11} />
                      </a>
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        )}
        {showFormatPickerModal && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Select language and format"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowFormatPickerModal(false);
            }}
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(4, 5, 10, 0.78)',
              zIndex: 40,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '16px',
            }}
          >
            <div
              style={{
                width: '100%',
                maxWidth: '380px',
                background: '#13141c',
                border: '1px solid rgba(255,255,255,0.14)',
                borderRadius: '14px',
                padding: '16px',
                boxShadow: '0 24px 60px rgba(0,0,0,0.65)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
                <div>
                  <div style={{ fontSize: '11px', color: '#94a3b8', fontWeight: 600 }}>{currentMovie.title}</div>
                  <h3 style={{ margin: '2px 0 0', fontSize: '15px', fontWeight: 800, color: '#f3f1ea' }}>
                    Select language and format
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowFormatPickerModal(false)}
                  aria-label="Close language and format selector"
                  style={{
                    background: 'rgba(255,255,255,0.06)',
                    border: '1px solid rgba(255,255,255,0.12)',
                    color: '#f3f1ea',
                    borderRadius: '999px',
                    width: '28px',
                    height: '28px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                >
                  <X size={14} />
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '60vh', overflowY: 'auto' }}>
                {languageFormatOptions.map((langOpt) => (
                  <div
                    key={langOpt.label}
                    style={{
                      background: 'rgba(255,255,255,0.03)',
                      border: '1px solid rgba(255,255,255,0.08)',
                      borderRadius: '10px',
                      padding: '10px 12px',
                    }}
                  >
                    <div style={{ fontSize: '11px', fontWeight: 800, letterSpacing: '0.07em', color: '#cbd5e1', textTransform: 'uppercase', marginBottom: '8px' }}>
                      {langOpt.label}
                    </div>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {langOpt.formats.map((dim) => {
                        const isPicked = selectedLanguage === langOpt.label && selectedDimension === dim;
                        return (
                          <button
                            key={dim}
                            type="button"
                            onClick={() => {
                              setSelectedLanguage(langOpt.label);
                              setSelectedDimension(dim);
                              setShowFormatPickerModal(false);
                            }}
                            style={{
                              padding: '6px 14px',
                              borderRadius: '999px',
                              fontSize: '12px',
                              fontWeight: 800,
                              cursor: 'pointer',
                              border: isPicked ? '1px solid #e8b54d' : '1px solid rgba(255,255,255,0.16)',
                              background: isPicked ? '#e8b54d' : 'rgba(255,255,255,0.04)',
                              color: isPicked ? '#0b0b0f' : '#e2e8f0',
                            }}
                          >
                            {dim}
                            {dim === '3D' ? ` (+₹${GLASS_3D_SURCHARGE_INR} Glass)` : ''}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
