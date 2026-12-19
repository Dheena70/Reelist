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
} from 'lucide-react';
import { posterUrl } from '../api/tmdb.js';
import {
  INDIAN_STATES,
  TAMIL_NADU_CITIES,
  METRO_CITIES,
  ALL_CITIES,
  getTheatersForCity,
  getCityDetails,
  getStateForCity,
  getCitiesForState,
  getSavedCity,
  saveCity,
} from '../data/theaters.js';
import {
  DEFAULT_SHOW_SLOTS,
  getPriceRangeLabel,
  getUpcomingShowDates,
  getAvailableShowSlots,
  isShowSlotAvailable,
} from '../utils/seatLayout.js';
import SeatSelectorView from './SeatSelectorView.jsx';

const FORMAT_FILTERS = [
  { id: 'all', label: 'All Formats' },
  { id: 'laser', label: '4K / Laser' },
  { id: 'atmos', label: 'Dolby Atmos' },
  { id: '3d', label: '3D' },
];

const TIME_WINDOWS = ['All Shows', 'Morning', 'Matinee', 'Evening', 'Night'];

export default function ShowtimesModal({
  movie,
  onClose,
  onWatchTrailer,
  _onSelectMovie,
  initialCityId,
  onCityChange,
  initialTheaterId,
  initialSlot,
  currentUser,
  onRequireAuth,
}) {
  const [viewMode, setViewMode] = useState(() => (initialTheaterId && !initialSlot ? 'by_theater' : 'by_movie')); // 'by_movie' | 'by_theater'
  const [selectedCityId, setSelectedCityId] = useState(() => initialCityId || getSavedCity());
  const [selectedStateId, setSelectedStateId] = useState(() => {
    const initCity = initialCityId || getSavedCity();
    return initCity ? (getStateForCity(initCity)?.id || '') : '';
  });
  const [districtSearch, setDistrictSearch] = useState('');
  const [cinemaSearch, setCinemaSearch] = useState('');
  const [formatFilter, setFormatFilter] = useState('all');
  const [timeFilter, setTimeFilter] = useState('All Shows');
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
  const priceRangeLabel = useMemo(() => getPriceRangeLabel(), []);

  const [selectedTheaterId, setSelectedTheaterId] = useState(() => initialTheaterId || theaters[0]?.id || '');
  const [currentMovie, setCurrentMovie] = useState(movie || null);
  const modalRef = useRef(null);

  const filteredDistricts = useMemo(() => {
    if (districtSearch.trim()) {
      const q = districtSearch.toLowerCase().trim();
      return ALL_CITIES.filter(
        (c) => c.name.toLowerCase().includes(q) || c.tamilName.includes(q)
      );
    }
    if (selectedStateId) {
      return getCitiesForState(selectedStateId);
    }
    return ALL_CITIES;
  }, [districtSearch, selectedStateId]);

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
      if (formatFilter === '3d' && !fmt.includes('3d')) return false;
      return true;
    });
  }, [theaters, cinemaSearch, formatFilter]);

  const availableSlotsForDate = useMemo(
    () => getAvailableShowSlots(DEFAULT_SHOW_SLOTS, selectedDate, nowTick),
    [selectedDate, nowTick]
  );

  const visibleSlots = useMemo(() => {
    if (timeFilter === 'All Shows') return availableSlotsForDate;
    return availableSlotsForDate.filter((s) => s.label === timeFilter);
  }, [availableSlotsForDate, timeFilter]);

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
      setSelectedStateId(getStateForCity(initialCityId)?.id || '');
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
    if (movie) setCurrentMovie(movie);
  }, [movie]);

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
      setSelectedStateId(getStateForCity(cityId)?.id || '');
      saveCity(cityId);
      if (onCityChange) onCityChange(cityId);
    }
    setDistrictSearch('');
    setCinemaSearch('');
  };

  const getMapsUrl = (theater) => {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      `${theater.name} ${theater.location} ${cityDetails?.name || ''}`
    )}`;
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
            showDate={selectedDate}
            mapsUrl={getMapsUrl(activeSeatSession.theater)}
            currentUser={currentUser}
            onRequireAuth={onRequireAuth}
            onBack={() => setActiveSeatSession(null)}
            onClose={onClose}
          />
        ) : (
          <>
            {/* City / District Selector Bar */}
            <div className="showtimes-city-selector-section">
              <div className="city-selector-header">
                <span className="city-selector-title">
                  <MapPin size={13} className="city-pin-icon" />
                  <span>Select State &amp; District ({INDIAN_STATES.length} States/UTs • {TAMIL_NADU_CITIES.length} TN + {METRO_CITIES.length} India Cities):</span>
                </span>
                <span className="city-current-badge">
                  {cityDetails ? (
                    <>📍 <strong>{cityDetails.tamilName}</strong> ({cityDetails.name}) • {theaters.length} Theaters</>
                  ) : (
                    <>📍 <strong>Select District</strong></>
                  )}
                </span>
              </div>

              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '8px' }}>
                <select
                  aria-label="Filter showtime states"
                  value={selectedStateId}
                  onChange={(e) => {
                    const nextState = e.target.value;
                    setSelectedStateId(nextState);
                    setSelectedCityId('');
                  }}
                  style={{
                    flex: '1 1 160px',
                    padding: '6px 10px',
                    borderRadius: '8px',
                    background: '#0b0b0f',
                    border: '1px solid rgba(255,255,255,0.14)',
                    color: '#f3f1ea',
                    fontSize: '12px',
                  }}
                >
                  <option value="">Select State (All India)</option>
                  <optgroup label="28 Indian States">
                    {INDIAN_STATES.filter((st) => st.type !== 'ut').map((st) => (
                      <option key={st.id} value={st.id}>{st.name}</option>
                    ))}
                  </optgroup>
                  <optgroup label="8 Union Territories">
                    {INDIAN_STATES.filter((st) => st.type === 'ut').map((st) => (
                      <option key={st.id} value={st.id}>{st.name}</option>
                    ))}
                  </optgroup>
                </select>
                <div className="city-search-input-wrap" style={{ flex: '2 1 180px' }}>
                  <Search size={13} className="city-search-icon" />
                  <input
                    type="text"
                    className="city-search-input"
                    aria-label="Search district or city"
                    placeholder="Search district or city..."
                    value={districtSearch}
                    onChange={(e) => setDistrictSearch(e.target.value)}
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
              </div>

              <div className="city-chips-carousel" role="radiogroup" aria-label="Select City or District">
                {filteredDistricts.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className={`city-select-chip ${selectedCityId === c.id ? 'is-selected' : ''}`}
                    onClick={() => handleCityChange(c.id)}
                    title={`View theaters in ${c.name} (${c.tamilName})`}
                  >
                    <span className="city-chip-tamil">{c.tamilName}</span>
                    <span className="city-chip-en">{c.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Modal Mode Selector: By Movie vs Browse by Cinema */}
            <div className="showtimes-view-toggle">
              <button
                type="button"
                className={`view-toggle-btn ${viewMode === 'by_movie' ? 'is-active' : ''}`}
                onClick={() => setViewMode('by_movie')}
              >
                <Film size={14} />
                <span>By Movie ({currentMovie.title})</span>
              </button>
              <button
                type="button"
                className={`view-toggle-btn ${viewMode === 'by_theater' ? 'is-active' : ''}`}
                onClick={() => setViewMode('by_theater')}
              >
                <Building2 size={14} />
                <span>
                  Browse {cityDetails?.name || 'District'} Theaters ({theaters.length})
                </span>
              </button>
            </div>

            {/* Reelist Direct Ticketing Notice */}
            <div className="showtimes-disclosure-notice reelist-ticketing-banner">
              <Ticket size={15} color="#e8b54d" style={{ flexShrink: 0 }} />
              <span>
                <strong>Reelist Direct Ticketing &amp; 3D Seat Preview:</strong> Choose a date and showtime below to explore our <strong>3D Hall &amp; Seat View</strong>, add snacks, and generate your barcode <strong>Reelist M-Ticket Pass</strong> (₹0 charged online).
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
                        REELIST BOX OFFICE • {(cityDetails?.name || 'Select District').toUpperCase()}{cityDetails?.tamilName ? ` (${cityDetails.tamilName})` : ''}
                      </span>
                    </span>
                    <h2 id="showtimes-modal-title" className="showtimes-modal__title">
                      {currentMovie.title}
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
                      {currentMovie.original_language && (
                        <span className="showtimes-modal__badge showtimes-modal__badge--rating">
                          <span>Lang: {currentMovie.original_language.toUpperCase()}</span>
                        </span>
                      )}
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
                          onClick={() => setActiveSeatSession({ theater: theaters[0], slot: defaultSlot })}
                        >
                          <Ticket size={13} />
                          <span>Quick Book Seats ({theaters[0].shortName})</span>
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
                          <span>▶ Watch Official Trailer</span>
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

                  <div className="showtime-filter-bar">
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
                </div>

                {/* Theaters List */}
                <div className="showtimes-theaters-list">
                  <div className="theaters-list-heading">
                    <h3>
                      {cityDetails
                        ? `Cinemas in ${cityDetails.name} (${filteredTheaters.length}${filteredTheaters.length !== theaters.length ? ` of ${theaters.length}` : ''})`
                        : 'Choose Your District Above'}
                    </h3>
                    <span className="theaters-price-note">Tickets {priceRangeLabel}</span>
                  </div>

                  {!cityDetails ? (
                    <div className="theaters-empty-filter">
                      <p>Please select your State &amp; District from the bar above to view active local cinemas and showtimes.</p>
                    </div>
                  ) : filteredTheaters.length === 0 ? (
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
                            <span className="theater-amenity-tag">{priceRangeLabel}</span>
                          </div>
                        </div>

                        {/* Interactive Showtime Slots -> Opens Reelist Seat Selector + 3D Hall + Seat View */}
                        {visibleSlots.length > 0 ? (
                          <div className="showtime-slots-row" role="group" aria-label={`Showtimes at ${theater.name}`}>
                            {visibleSlots.map((slot) => (
                              <button
                                key={slot.id}
                                type="button"
                                className="showtime-slot-pill"
                                onClick={() => setActiveSeatSession({ theater, slot })}
                                title={`Select seats & preview screen view for ${slot.time} at ${theater.name}`}
                              >
                                <span className="showtime-slot-pill__time">{slot.time}</span>
                                <span className="showtime-slot-pill__fmt">{slot.format}</span>
                              </button>
                            ))}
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
                              onClick={() => setActiveSeatSession({ theater, slot: defaultSlot })}
                            >
                              <Ticket size={13} />
                              <span>Select Seats &amp; 3D View</span>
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
                      <span className="theater-amenity-tag">{priceRangeLabel}</span>
                    </div>

                    <div style={{ marginTop: '14px' }}>
                      <div style={{ fontSize: '11.5px', fontWeight: 700, color: '#cbd5e1', marginBottom: '8px' }}>
                        Select Show Date &amp; Timing ({currentMovie.title})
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
                          {availableSlotsForDate.map((slot) => (
                            <button
                              key={slot.id}
                              type="button"
                              className="showtime-slot-pill"
                              onClick={() => setActiveSeatSession({ theater: selectedTheater, slot })}
                            >
                              <span className="showtime-slot-pill__time">{slot.time}</span>
                              <span className="showtime-slot-pill__fmt">{slot.format}</span>
                            </button>
                          ))}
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
                            setActiveSeatSession({ theater: selectedTheater, slot: cinemaDefaultSlot });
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
      </div>
    </div>
  );
}
