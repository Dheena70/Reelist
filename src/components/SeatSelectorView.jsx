import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Ticket,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  MapPin,
  Loader2,
  Info,
  Sparkles,
  Box,
  Grid,
  Eye,
  Minus,
  Plus,
} from 'lucide-react';
import {
  SEAT_ROWS,
  COLS_PER_ROW,
  MAX_SEATS_PER_BOOKING,
  calculateSeatsTotal,
  buildShowtimeKey,
  isBestViewZoneSeat,
  findBestSeats,
} from '../utils/seatLayout.js';
import { getOccupiedSeats, createReservation } from '../api/bookings.js';
import ScreenSeatPreview from './ScreenSeatPreview.jsx';

function renderBarcodePattern(code = 'RL-PREVIEW') {
  const bars = [];
  for (let i = 0; i < 24; i++) {
    const ch = code.charCodeAt(i % code.length);
    const w = (ch % 3) + 1;
    const x = i * 6;
    bars.push(<rect key={i} x={x} y={0} width={w} height={36} fill="#0b0b0f" />);
  }
  return bars;
}

export default function SeatSelectorView({
  movie,
  theater,
  cityDetails,
  showSlot,
  showDate,
  bmsSearchUrl,
  mapsUrl,
  currentUser,
  onRequireAuth,
  onBack,
  onClose,
}) {
  const [occupiedSeats, setOccupiedSeats] = useState([]);
  const [loadingSeats, setLoadingSeats] = useState(true);
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [previewSeat, setPreviewSeat] = useState('E6');
  const [viewMode, setViewMode] = useState('2d'); // '2d' | 'hall' | 'seat'
  const [ticketCount, setTicketCount] = useState(2);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  const showtimeKey = buildShowtimeKey({
    tmdbId: movie?.id || 0,
    theaterId: theater?.id || 'cinema',
    showDate,
    slotId: showSlot?.id || '1845',
  });

  useEffect(() => {
    let active = true;
    setLoadingSeats(true);
    getOccupiedSeats(showtimeKey).then(({ data }) => {
      if (!active) return;
      setOccupiedSeats(data || []);
      setLoadingSeats(false);
    });
    return () => {
      active = false;
    };
  }, [showtimeKey]);

  const handleToggleSeat = (seatId) => {
    setPreviewSeat(seatId);
    if (occupiedSeats.includes(seatId)) return;
    setErrorMsg('');

    setSelectedSeats((prev) => {
      if (prev.includes(seatId)) {
        return prev.filter((id) => id !== seatId);
      }
      if (prev.length >= MAX_SEATS_PER_BOOKING) {
        setErrorMsg(`Maximum ${MAX_SEATS_PER_BOOKING} seats can be held in one reservation.`);
        return prev;
      }
      return [...prev, seatId];
    });
  };

  const handlePickBestSeats = () => {
    setErrorMsg('');
    const best = findBestSeats(ticketCount, occupiedSeats);
    if (best.length === 0) {
      setErrorMsg(`No ${ticketCount} contiguous seats are currently available together.`);
      return;
    }
    setSelectedSeats(best);
    setPreviewSeat(best[0]);
  };

  const totalInr = calculateSeatsTotal(selectedSeats);

  const handleConfirmHold = async () => {
    setErrorMsg('');
    if (selectedSeats.length === 0) {
      setErrorMsg('Please select at least 1 seat to preview and hold.');
      return;
    }

    if (!currentUser) {
      if (onRequireAuth) {
        onRequireAuth('Sign in to hold seats and generate your Reelist preview pass');
      } else {
        setErrorMsg('Please sign in first to save a seat reservation.');
      }
      return;
    }

    setSubmitting(true);
    const res = await createReservation({
      showtimeKey,
      tmdbId: movie?.id,
      mediaType: movie?.media_type === 'tv' ? 'tv' : 'movie',
      movieTitle: movie?.title || movie?.name || 'Movie',
      theaterName: theater?.name || 'Cinema',
      cityName: cityDetails?.name || 'Tamil Nadu',
      showLabel: `${showDate} • ${showSlot?.time || ''} (${showSlot?.format || '2D'})`,
      seatIds: selectedSeats,
      totalInr,
    });
    setSubmitting(false);

    if (res.error) {
      setErrorMsg(res.error);
      // Refresh occupied seats in case another viewer took the seat
      const fresh = await getOccupiedSeats(showtimeKey);
      if (fresh.data) setOccupiedSeats(fresh.data);
      return;
    }

    setConfirmedBooking(res.data);
    setOccupiedSeats((prev) => Array.from(new Set([...prev, ...selectedSeats])));
  };

  // Render Confirmed Reservation Pass
  if (confirmedBooking) {
    return (
      <div style={{ padding: '0.5rem 0' }}>
        <div
          style={{
            background: '#16161c',
            border: '1px solid rgba(232, 181, 77, 0.4)',
            borderRadius: '16px',
            padding: '1.5rem',
            maxWidth: '520px',
            margin: '0 auto',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '1rem' }}>
            <CheckCircle2 size={24} color="#34d399" />
            <div>
              <h3 style={{ margin: 0, fontSize: '1.1rem', color: '#f3f1ea' }}>
                Seat Hold Pass Confirmed
              </h3>
              <span style={{ fontSize: '12px', color: '#e8b54d', fontWeight: 700 }}>
                Preview Reservation Hold • ₹0 Charged Online
              </span>
            </div>
          </div>

          <div
            style={{
              background: '#0b0b0f',
              borderRadius: '12px',
              padding: '1rem',
              border: '1px solid rgba(255,255,255,0.08)',
              marginBottom: '1rem',
            }}
          >
            <div style={{ fontSize: '15px', fontWeight: 800, color: '#ffffff' }}>
              {confirmedBooking.movie_title}
            </div>
            <div style={{ fontSize: '12.5px', color: '#cbd5e1', marginTop: '4px' }}>
              {confirmedBooking.theater_name} • {confirmedBooking.city_name}
            </div>
            <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '2px' }}>
              {confirmedBooking.show_label}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '12px', paddingTop: '10px', borderTop: '1px dashed rgba(255,255,255,0.12)' }}>
              <div>
                <div style={{ fontSize: '10px', color: '#94a3b8', textTransform: 'uppercase' }}>Seats</div>
                <div style={{ fontSize: '14px', fontWeight: 800, color: '#e8b54d' }}>
                  {(confirmedBooking.seat_ids || selectedSeats).join(', ')}
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '10px', color: '#94a3b8', textTransform: 'uppercase' }}>Est. Box Office</div>
                <div style={{ fontSize: '14px', fontWeight: 800, color: '#f3f1ea' }}>
                  ₹{confirmedBooking.total_inr}
                </div>
              </div>
            </div>
          </div>

          {/* Deterministic Preview Barcode */}
          <div
            style={{
              background: '#f3f1ea',
              borderRadius: '10px',
              padding: '10px 14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '1rem',
            }}
          >
            <div>
              <div style={{ fontSize: '10px', fontWeight: 700, color: '#475569', textTransform: 'uppercase' }}>
                Hold Code
              </div>
              <div style={{ fontSize: '15px', fontWeight: 900, color: '#0b0b0f', fontFamily: 'monospace' }}>
                {confirmedBooking.booking_code}
              </div>
            </div>
            <svg width="144" height="36" viewBox="0 0 144 36" aria-hidden="true">
              {renderBarcodePattern(confirmedBooking.booking_code)}
            </svg>
          </div>

          <p style={{ fontSize: '11.5px', color: '#94a3b8', margin: '0 0 1rem', lineHeight: 1.5 }}>
            Notice: Online payment gateway is not enabled yet. Use this pass in your Profile for reference, or complete official paid ticket checkout via BookMyShow.
          </p>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <a
              href={bmsSearchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="showtimes-bms-btn"
              style={{ flex: '1 1 180px', justifyContent: 'center' }}
            >
              <Ticket size={14} />
              <span>Book Paid Ticket on BookMyShow</span>
              <ExternalLink size={12} />
            </a>
            {mapsUrl && (
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-outline"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 14px', fontSize: '12px', textDecoration: 'none', borderRadius: '8px' }}
              >
                <MapPin size={12} />
                <span>Directions</span>
              </a>
            )}
            <button
              type="button"
              className="btn-secondary"
              onClick={onClose}
              style={{ padding: '8px 16px', fontSize: '12.5px' }}
            >
              Done
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="seat-booking-layout">
      {/* Top Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          flexWrap: 'wrap',
          marginBottom: '1rem',
          paddingBottom: '0.75rem',
          borderBottom: '1px solid rgba(255,255,255,0.08)',
        }}
      >
        <button
          type="button"
          onClick={onBack}
          style={{
            background: 'rgba(255,255,255,0.06)',
            border: '1px solid rgba(255,255,255,0.12)',
            color: '#f3f1ea',
            padding: '6px 12px',
            borderRadius: '8px',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '12.5px',
            fontWeight: 600,
          }}
        >
          <ArrowLeft size={14} />
          <span>Back to Showtimes</span>
        </button>

        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#f3f1ea' }}>
            {theater?.name}
          </div>
          <div style={{ fontSize: '11.5px', color: '#e8b54d', fontWeight: 600 }}>
            {showDate} • {showSlot?.time} ({showSlot?.format})
          </div>
        </div>
      </div>

      {/* Mode Switcher Bar: 2D Map | 3D Hall | Seat View + Best Seats Finder */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
          flexWrap: 'wrap',
          marginBottom: '1rem',
        }}
      >
        <div
          role="tablist"
          aria-label="Seat layout view mode"
          style={{
            display: 'inline-flex',
            background: '#16161f',
            borderRadius: '10px',
            padding: '3px',
            border: '1px solid rgba(255,255,255,0.1)',
          }}
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === '2d'}
            onClick={() => setViewMode('2d')}
            style={{
              border: 'none',
              borderRadius: '7px',
              padding: '6px 12px',
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              background: viewMode === '2d' ? '#e8b54d' : 'transparent',
              color: viewMode === '2d' ? '#0b0b0f' : '#cbd5e1',
            }}
          >
            <Grid size={13} />
            <span>2D Map</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'hall'}
            onClick={() => setViewMode('hall')}
            style={{
              border: 'none',
              borderRadius: '7px',
              padding: '6px 12px',
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              background: viewMode === 'hall' ? '#e8b54d' : 'transparent',
              color: viewMode === 'hall' ? '#0b0b0f' : '#cbd5e1',
            }}
          >
            <Box size={13} />
            <span>3D Hall</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'seat'}
            onClick={() => setViewMode('seat')}
            style={{
              border: 'none',
              borderRadius: '7px',
              padding: '6px 12px',
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              background: viewMode === 'seat' ? '#e8b54d' : 'transparent',
              color: viewMode === 'seat' ? '#0b0b0f' : '#cbd5e1',
            }}
          >
            <Eye size={13} />
            <span>Seat View</span>
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              background: '#16161f',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: '8px',
              padding: '3px 6px',
            }}
          >
            <button
              type="button"
              aria-label="Decrease ticket count"
              onClick={() => setTicketCount((c) => Math.max(1, c - 1))}
              style={{ background: 'transparent', border: 'none', color: '#cbd5e1', cursor: 'pointer', display: 'inline-flex', padding: '3px' }}
            >
              <Minus size={12} />
            </button>
            <span style={{ fontSize: '12px', fontWeight: 800, color: '#f3f1ea', minWidth: '16px', textAlign: 'center' }}>
              {ticketCount}
            </span>
            <button
              type="button"
              aria-label="Increase ticket count"
              onClick={() => setTicketCount((c) => Math.min(MAX_SEATS_PER_BOOKING, c + 1))}
              style={{ background: 'transparent', border: 'none', color: '#cbd5e1', cursor: 'pointer', display: 'inline-flex', padding: '3px' }}
            >
              <Plus size={12} />
            </button>
          </div>

          <button
            type="button"
            onClick={handlePickBestSeats}
            disabled={loadingSeats}
            style={{
              background: 'rgba(16, 185, 129, 0.16)',
              border: '1px solid rgba(16, 185, 129, 0.45)',
              color: '#34d399',
              padding: '6px 12px',
              borderRadius: '8px',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '12px',
              fontWeight: 700,
            }}
          >
            <Sparkles size={13} />
            <span>Best Seats</span>
          </button>
        </div>
      </div>

      {viewMode !== '2d' ? (
        <ScreenSeatPreview
          seatId={previewSeat}
          movie={movie}
          selectedSeats={selectedSeats}
          occupiedSeats={occupiedSeats}
          onSelectSeat={(sid) => setPreviewSeat(sid)}
          onToggleSeat={handleToggleSeat}
          fullStage
          cameraMode={viewMode}
          onRequestSeatView={() => setViewMode('seat')}
        />
      ) : (
        /* Side-by-Side Split: Seat Grid (Left) + Live 3D Screen View from Seat (Right) */
        <div className="seat-booking-split">
        {/* Left: Seat Selection Grid */}
        <div className="seat-grid-panel">
          {/* Screen Bar */}
          <div style={{ textAlign: 'center', marginBottom: '1rem' }}>
            <div
              style={{
                height: '6px',
                width: '78%',
                margin: '0 auto 6px',
                borderRadius: '999px',
                background: 'linear-gradient(90deg, transparent, #e8b54d, transparent)',
                boxShadow: '0 4px 18px rgba(232, 181, 77, 0.45)',
              }}
            />
            <span style={{ fontSize: '10px', letterSpacing: '0.16em', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase' }}>
              All Eyes This Way — Screen
            </span>
          </div>

          {loadingSeats ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: '#94a3b8', fontSize: '12.5px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
              <Loader2 size={16} className="spin" />
              <span>Checking seat availability...</span>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', overflowX: 'auto', paddingBottom: '6px' }}>
              {SEAT_ROWS.map((rowMeta, rIdx) => {
                const showTierHeader = rIdx === 0 || SEAT_ROWS[rIdx - 1].tierId !== rowMeta.tierId;
                return (
                  <React.Fragment key={rowMeta.row}>
                    {showTierHeader && (
                      <div
                        style={{
                          fontSize: '10.5px',
                          fontWeight: 700,
                          color: '#cbd5e1',
                          marginTop: rIdx === 0 ? 0 : '8px',
                          marginBottom: '2px',
                          display: 'flex',
                          justifyContent: 'space-between',
                          borderBottom: '1px solid rgba(255,255,255,0.06)',
                          paddingBottom: '2px',
                        }}
                      >
                        <span>{rowMeta.tier}</span>
                        <span style={{ color: '#e8b54d' }}>₹{rowMeta.priceInr}</span>
                      </div>
                    )}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', justifyContent: 'center' }}>
                      <span style={{ width: '16px', fontSize: '11px', fontWeight: 700, color: '#94a3b8', textAlign: 'center' }}>
                        {rowMeta.row}
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        {Array.from({ length: COLS_PER_ROW }).map((_, cIdx) => {
                          const colNum = cIdx + 1;
                          const seatId = `${rowMeta.row}${colNum}`;
                          const isOccupied = occupiedSeats.includes(seatId);
                          const isSelected = selectedSeats.includes(seatId);
                          const isPreviewing = previewSeat === seatId;
                          const inBestZone = isBestViewZoneSeat(seatId);

                          return (
                            <React.Fragment key={seatId}>
                              {colNum === 7 && <span style={{ width: '14px' }} aria-hidden="true" />}
                              <button
                                type="button"
                                disabled={isOccupied}
                                onClick={() => handleToggleSeat(seatId)}
                                onMouseEnter={() => setPreviewSeat(seatId)}
                                aria-label={`Seat ${seatId} ${rowMeta.tier} ₹${rowMeta.priceInr} ${isOccupied ? 'Reserved' : isSelected ? 'Selected' : 'Available'}`}
                                title={`${seatId} • ${rowMeta.tier} (₹${rowMeta.priceInr})${inBestZone ? ' • Best View Zone' : ''}`}
                                style={{
                                  width: '25px',
                                  height: '25px',
                                  borderRadius: '5px',
                                  fontSize: '10px',
                                  fontWeight: 700,
                                  cursor: isOccupied ? 'not-allowed' : 'pointer',
                                  border: isPreviewing
                                    ? '2px solid #ffffff'
                                    : isSelected
                                    ? '1px solid #4ade80'
                                    : isOccupied
                                    ? '1px solid rgba(255,255,255,0.06)'
                                    : inBestZone
                                    ? '1px dashed rgba(251, 191, 36, 0.8)'
                                    : '1px solid rgba(232, 181, 77, 0.35)',
                                  background: isOccupied
                                    ? 'rgba(255,255,255,0.07)'
                                    : isSelected
                                    ? '#22c55e'
                                    : inBestZone
                                    ? 'rgba(234, 179, 8, 0.14)'
                                    : '#16161c',
                                  color: isOccupied
                                    ? '#475569'
                                    : isSelected
                                    ? '#052e16'
                                    : '#f3f1ea',
                                  padding: 0,
                                  transition: 'transform 0.12s ease, background 0.15s ease',
                                }}
                              >
                                {colNum}
                              </button>
                            </React.Fragment>
                          );
                        })}
                      </div>
                    </div>
                  </React.Fragment>
                );
              })}
            </div>
          )}

          {/* Legend */}
          <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', marginTop: '0.85rem', fontSize: '11px', color: '#94a3b8', flexWrap: 'wrap' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <span style={{ width: '12px', height: '12px', borderRadius: '3px', background: '#16161c', border: '1px solid rgba(232, 181, 77, 0.4)' }} />
              Available
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <span style={{ width: '12px', height: '12px', borderRadius: '3px', background: 'rgba(234, 179, 8, 0.16)', border: '1px dashed rgba(251, 191, 36, 0.8)' }} />
              Best View Zone
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <span style={{ width: '12px', height: '12px', borderRadius: '3px', background: '#22c55e' }} />
              Selected
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <span style={{ width: '12px', height: '12px', borderRadius: '3px', background: 'rgba(255,255,255,0.07)' }} />
              Reserved
            </span>
          </div>
        </div>

        {/* Right: Live 3D Screen View From Seat */}
        <ScreenSeatPreview
          seatId={previewSeat}
          movie={movie}
          selectedSeats={selectedSeats}
          occupiedSeats={occupiedSeats}
          onSelectSeat={(sid) => setPreviewSeat(sid)}
          onToggleSeat={handleToggleSeat}
          cameraMode="seat"
        />
      </div>
      )}

      {/* Inline Info + Error */}
      <div
        style={{
          marginTop: '1rem',
          padding: '8px 12px',
          borderRadius: '8px',
          background: 'rgba(56, 189, 248, 0.08)',
          border: '1px solid rgba(56, 189, 248, 0.22)',
          color: '#cbd5e1',
          fontSize: '11.5px',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
        }}
      >
        <Info size={14} color="#38bdf8" style={{ flexShrink: 0 }} />
        <span>
          <strong>Preview Hold (₹0 Charged):</strong> Reserving saves your seat hold to your Reelist account. For live box-office payment, use BookMyShow below.
        </span>
      </div>

      {errorMsg && (
        <div
          role="alert"
          style={{
            marginTop: '0.75rem',
            padding: '8px 12px',
            borderRadius: '8px',
            background: 'rgba(224, 90, 79, 0.14)',
            border: '1px solid rgba(224, 90, 79, 0.4)',
            color: '#fca5a5',
            fontSize: '12.5px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <AlertCircle size={15} />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Checkout Footer */}
      <div
        style={{
          marginTop: '1rem',
          paddingTop: '0.85rem',
          borderTop: '1px solid rgba(255,255,255,0.1)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          flexWrap: 'wrap',
        }}
      >
        <div>
          <div style={{ fontSize: '11px', color: '#94a3b8' }}>
            {selectedSeats.length > 0
              ? `Selected: ${selectedSeats.join(', ')} (${selectedSeats.length} ${selectedSeats.length === 1 ? 'seat' : 'seats'})`
              : 'Tap seats above to select'}
          </div>
          <div style={{ fontSize: '16px', fontWeight: 800, color: '#f3f1ea' }}>
            Est. ₹{totalInr} <span style={{ fontSize: '11px', fontWeight: 600, color: '#34d399' }}>(₹0 charged now)</span>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <a
            href={bmsSearchUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-outline"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 14px', fontSize: '12px', textDecoration: 'none', borderRadius: '8px' }}
          >
            <span>BookMyShow</span>
            <ExternalLink size={12} />
          </a>
          <button
            type="button"
            className="btn-primary"
            disabled={submitting || selectedSeats.length === 0}
            onClick={handleConfirmHold}
            style={{ padding: '9px 18px', fontSize: '13px', fontWeight: 700, borderRadius: '8px' }}
          >
            <Ticket size={15} />
            <span>{submitting ? 'Reserving...' : 'Reserve Seat Hold'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
