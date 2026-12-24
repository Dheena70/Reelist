import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ArrowLeft,
  Ticket,
  CheckCircle2,
  AlertCircle,
  MapPin,
  Loader2,
  Info,
  Sparkles,
  Box,
  Grid,
  Eye,
  Minus,
  Plus,
  Popcorn,
  Copy,
  Check,
  Download,
  ShieldCheck,
  Smartphone,
  Share2,
} from 'lucide-react';
import {
  MAX_SEATS_PER_BOOKING,
  GLASS_3D_SURCHARGE_INR,
  MOVIE_EXPERIENCE_FORMATS,
  SNACK_COMBOS,
  getTheaterScreens,
  getSeatTierPrice,
  getSlotFormatLabel,
  calculateSeatsTotal,
  buildShowtimeKey,
  isBestViewZoneSeat,
  findBestSeats,
  getSeatTierSummary,
  sortSeatIds,
} from '../utils/seatLayout.js';
import { getOccupiedSeats, createReservation, cancelReservation } from '../api/bookings.js';
import {
  sendBookingNotifications,
  cancelScheduledReminderEmail,
} from '../api/notifications.js';
import {
  pushBookingConfirmedNotification,
  saveReminderEmailId,
  popReminderEmailId,
  removeBookingNotifications,
} from '../utils/ticketNotifications.js';
import { PROMO_OFFERS, evaluatePromoCode } from '../utils/offers.js';
import { posterUrl, getLanguageLabel } from '../api/tmdb.js';
import {
  buildQrMatrix,
  formatTicketShowtime,
  downloadTicketImage,
} from '../utils/ticketCanvas.js';
import ScreenSeatPreview from './ScreenSeatPreview.jsx';

export default function SeatSelectorView({
  movie,
  theater,
  cityDetails,
  showSlot,
  availableSlots = [],
  onSelectSlot,
  showDate,
  mapsUrl,
  currentUser,
  onRequireAuth,
  onBack,
  onClose,
}) {
  const screens = useMemo(() => getTheaterScreens(theater), [theater]);
  const [selectedScreenIdx, setSelectedScreenIdx] = useState(0);
  useEffect(() => {
    setSelectedScreenIdx(0);
  }, [theater?.id]);

  const seatLayout = screens[selectedScreenIdx] || screens[0];

  const [occupiedSeats, setOccupiedSeats] = useState([]);
  const [loadingSeats, setLoadingSeats] = useState(true);
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [previewSeat, setPreviewSeat] = useState(() => {
    if (seatLayout?.seatById?.has('E6')) return 'E6';
    const bestDefault = findBestSeats(1, [], seatLayout);
    return bestDefault[0] || seatLayout?.seats?.[0]?.seatId || 'E6';
  });

  useEffect(() => {
    if (!seatLayout?.seatById?.has(previewSeat)) {
      const bestDefault = findBestSeats(1, [], seatLayout);
      setPreviewSeat(
        seatLayout?.seatById?.has('E6')
          ? 'E6'
          : bestDefault[0] || seatLayout?.seats?.[0]?.seatId || 'E6'
      );
    }
  }, [seatLayout, previewSeat]);

  const [viewMode, setViewMode] = useState('2d'); // '2d' | 'hall' | 'seat'
  const [seatViewDim, setSeatViewDim] = useState('3d'); // '2d' | '3d' inside Seat View
  const [movieDimension, setMovieDimension] = useState(() =>
    showSlot?.dimension || (/3d/i.test(showSlot?.format || '') ? '3D' : '2D')
  );
  const [showSeatCountModal, setShowSeatCountModal] = useState(false);
  const [checkoutStep, setCheckoutStep] = useState('seats'); // 'seats' | 'summary'
  const [ticketCount, setTicketCount] = useState(2);
  const [snackQty, setSnackQty] = useState({}); // { [comboId]: number }
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmedBooking, setConfirmedBooking] = useState(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [downloadingPass, setDownloadingPass] = useState(false);
  const [cancellingBooking, setCancellingBooking] = useState(false);
  const [confirmCancelPass, setConfirmCancelPass] = useState(false);
  const [bookingCancelled, setBookingCancelled] = useState(false);
  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [appliedOffer, setAppliedOffer] = useState(null);
  const [promoMsg, setPromoMsg] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('counter'); // 'counter' | 'upi_preview'
  const [upiHandle, setUpiHandle] = useState('');
  const [passFeedback, setPassFeedback] = useState('');
  const [notifStatus, setNotifStatus] = useState(null);
  const rootRef = useRef(null);

  useEffect(() => {
    const container = rootRef.current?.closest('.showtimes-modal, .showtimes-modal-container');
    if (container && typeof container.scrollTo === 'function') {
      container.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [checkoutStep, confirmedBooking]);

  const selectedLanguage = showSlot?.language || getLanguageLabel(movie?.original_language || 'ta');
  const activeFormatLabel = getSlotFormatLabel(showSlot, movieDimension);

  const showtimeKey = buildShowtimeKey({
    tmdbId: movie?.id || 0,
    theaterId: theater?.id || 'cinema',
    showDate,
    slotId: showSlot?.id || '1845',
    dimension: movieDimension,
    language: showSlot?.language || '',
    screenId: selectedScreenIdx > 0 ? seatLayout?.id || '' : '',
  });

  const handleSwitchMovieDimension = (nextDim) => {
    if (nextDim === movieDimension) return;
    setMovieDimension(nextDim);
    setSelectedSeats([]);
    setErrorMsg('');
  };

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
        setErrorMsg(`You can book up to ${MAX_SEATS_PER_BOOKING} seats at one time.`);
        return prev;
      }
      return sortSeatIds([...prev, seatId]);
    });
  };

  const handlePickBestSeats = () => {
    setErrorMsg('');
    const best = sortSeatIds(findBestSeats(ticketCount, occupiedSeats, seatLayout));
    if (best.length === 0) {
      setErrorMsg(`No ${ticketCount} seats together are free right now. Please pick seats one by one.`);
      return;
    }
    setSelectedSeats(best);
    setPreviewSeat(best[0]);
  };

  const adjustSnack = (comboId, delta) => {
    setSnackQty((prev) => {
      const next = Math.max(0, Math.min(6, (prev[comboId] || 0) + delta));
      const copy = { ...prev };
      if (next === 0) {
        delete copy[comboId];
      } else {
        copy[comboId] = next;
      }
      return copy;
    });
  };

  const selectedSnacks = useMemo(
    () =>
      SNACK_COMBOS.filter((c) => (snackQty[c.id] || 0) > 0).map((c) => ({
        ...c,
        qty: snackQty[c.id],
        subtotal: c.priceInr * snackQty[c.id],
      })),
    [snackQty]
  );

  const seatsTotal = calculateSeatsTotal(selectedSeats, movieDimension, seatLayout);
  const snacksTotal = selectedSnacks.reduce((sum, s) => sum + s.subtotal, 0);
  const grossTotal = seatsTotal + snacksTotal;
  const promoResult = useMemo(() => {
    if (!appliedOffer) return null;
    return evaluatePromoCode(appliedOffer, { seatSubtotal: seatsTotal, snacksSubtotal: snacksTotal });
  }, [appliedOffer, seatsTotal, snacksTotal]);
  const discountInr = promoResult?.valid ? promoResult.discountInr : 0;
  const grandTotal = Math.max(0, grossTotal - discountInr);
  const tierGroups = useMemo(
    () => getSeatTierSummary(selectedSeats, movieDimension, seatLayout),
    [selectedSeats, movieDimension, seatLayout]
  );
  const moviePoster = posterUrl(movie?.poster_path, 'w185');

  const handleApplyPromo = (codeOverride) => {
    const code = typeof codeOverride === 'string' ? codeOverride : promoCodeInput;
    const check = evaluatePromoCode(code, { seatSubtotal: seatsTotal, snacksSubtotal: snacksTotal });
    if (check.valid) {
      setAppliedOffer(check.code);
      setPromoCodeInput(check.code);
      setPromoMsg(`${check.code} applied: -₹${check.discountInr}`);
    } else {
      setAppliedOffer(null);
      setPromoMsg(check.reason);
    }
  };

  const handleProceedToSummary = () => {
    setErrorMsg('');
    if (selectedSeats.length === 0) {
      setErrorMsg('Please select at least 1 seat to continue.');
      return;
    }
    setCheckoutStep('summary');
  };

  const handleConfirmHold = async () => {
    setErrorMsg('');
    if (selectedSeats.length === 0) {
      setErrorMsg('Please select at least 1 seat to reserve.');
      return;
    }

    if (!currentUser) {
      if (onRequireAuth) {
        onRequireAuth('Sign in to lock your seats and generate your Reelist M-Ticket pass');
      } else {
        setErrorMsg('Please sign in first to save your Reelist M-Ticket pass.');
      }
      return;
    }

    setSubmitting(true);
    const showLabel = `${showDate} • ${showSlot?.time || ''} (${activeFormatLabel})`.slice(0, 80);
    const res = await createReservation({
      showtimeKey,
      tmdbId: movie?.id,
      mediaType: movie?.media_type === 'tv' ? 'tv' : 'movie',
      movieTitle: movie?.title || movie?.name || 'Movie',
      theaterName: theater?.name || 'Cinema',
      cityName: cityDetails?.name || 'Tamil Nadu',
      showLabel,
      seatIds: selectedSeats,
      totalInr: Math.min(50000, grandTotal),
    });
    setSubmitting(false);

    if (res.error) {
      setErrorMsg(res.error);
      const fresh = await getOccupiedSeats(showtimeKey);
      if (fresh.data) setOccupiedSeats(fresh.data);
      return;
    }

    const confirmedPayload = {
      ...res.data,
      snacks: selectedSnacks,
      seatsSubtotal: seatsTotal,
      snacksSubtotal: snacksTotal,
      dimension: movieDimension,
      language: selectedLanguage,
    };
    setConfirmedBooking(confirmedPayload);
    setOccupiedSeats((prev) => Array.from(new Set([...prev, ...selectedSeats])));

    // Save instant in-app confirmation + reminder schedule, then trigger email confirmation + 1-hour email reminder
    pushBookingConfirmedNotification(currentUser.id, confirmedPayload);
    setNotifStatus({ sending: true, text: 'Sending ticket copy & scheduling 1-hour reminder email...' });
    sendBookingNotifications(confirmedPayload).then((mailRes) => {
      if (mailRes?.reminderEmailId) {
        saveReminderEmailId(currentUser.id, confirmedPayload.booking_code, mailRes.reminderEmailId);
      }
      if (mailRes?.confirmationEmailSent) {
        setNotifStatus({
          ok: true,
          text: mailRes.reminderScheduled
            ? `Ticket copy sent to ${mailRes.recipientEmail || 'your email'} • 1-hour email reminder scheduled.`
            : `Ticket copy sent to ${mailRes.recipientEmail || 'your email'}${mailRes.reminderNote ? ` • ${mailRes.reminderNote}` : '.'}`,
        });
      } else {
        setNotifStatus({
          ok: false,
          text: mailRes?.reason || 'Saved in-app notification & 1-hour reminder alert.',
        });
      }
    });
  };

  const handleCopyCode = async () => {
    if (!confirmedBooking?.booking_code) return;
    try {
      await navigator.clipboard.writeText(confirmedBooking.booking_code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleDownloadPass = async () => {
    if (!confirmedBooking) return;
    setDownloadingPass(true);
    const saved = await downloadTicketImage(confirmedBooking, {
      posterUrl: moviePoster,
      languageLabel: selectedLanguage,
    });
    setDownloadingPass(false);
    if (saved) {
      setPassFeedback('M-Ticket PNG saved to your downloads.');
      setTimeout(() => setPassFeedback(''), 3500);
      return;
    }

    // Fallback text export only if Canvas 2D is unavailable
    const snackLines = (confirmedBooking.snacks || [])
      .map((s) => `  - ${s.qty}x ${s.name} (Rs.${s.subtotal})`)
      .join('\n');
    const content = [
      'REELIST DIGITAL M-TICKET',
      `Booking ID : ${confirmedBooking.booking_code}`,
      `Movie      : ${confirmedBooking.movie_title}`,
      `Cinema     : ${confirmedBooking.theater_name}, ${confirmedBooking.city_name}`,
      `Showtime   : ${confirmedBooking.show_label}`,
      `Seats      : ${(confirmedBooking.seat_ids || selectedSeats).join(', ')}`,
      ...(snackLines ? ['Snacks:\n' + snackLines] : []),
      `Total      : Rs.${confirmedBooking.total_inr}`,
    ].join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${confirmedBooking.booking_code || 'reelist-pass'}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSharePass = async () => {
    if (!confirmedBooking) return;
    const seatsText = (confirmedBooking.seat_ids || selectedSeats).join(', ');
    const summary = `Reelist M-Ticket (${confirmedBooking.booking_code}): ${confirmedBooking.movie_title} at ${confirmedBooking.theater_name}, ${confirmedBooking.city_name} • ${confirmedBooking.show_label} • Seats: ${seatsText}`;
    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({ title: `${confirmedBooking.movie_title} M-Ticket`, text: summary });
        return;
      }
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(summary);
        setCopiedCode(true);
        setTimeout(() => setCopiedCode(false), 2000);
      }
    } catch {
      // Share cancelled
    }
  };

  // ============================================================================
  // STEP 3: CONFIRMED REELIST DIGITAL M-TICKET PASS (CINEMA PASS CARD + PNG)
  // ============================================================================
  if (confirmedBooking) {
    const seatsList = confirmedBooking.seat_ids || selectedSeats;
    const bookedTiers = getSeatTierSummary(seatsList, movieDimension);
    const bookedTierLine =
      bookedTiers.length > 0
        ? bookedTiers.map((t) => `${t.tier.toUpperCase()} - ${t.seats.join(', ')}`).join(' • ')
        : seatsList.join(', ');
    const { dateTimeLine, formatLine } = formatTicketShowtime(confirmedBooking.show_label);
    const langLabel = selectedLanguage;
    const qrMatrix = buildQrMatrix(confirmedBooking.booking_code, 21);

    return (
      <div ref={rootRef} style={{ padding: '0.25rem 0' }}>
        <div className="reelist-booking-steps" aria-label="Booking progress">
          <span className="booking-step-pill">1. Showtimes</span>
          <span className="booking-step-sep">→</span>
          <span className="booking-step-pill">2. Seats &amp; 2D/3D View</span>
          <span className="booking-step-sep">→</span>
          <span className="booking-step-pill">3. Snacks &amp; Summary</span>
          <span className="booking-step-sep">→</span>
          <span className="booking-step-pill is-active">4. Digital Ticket</span>
        </div>
        <div className="mticket-card">
          {/* Top Header */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.9rem', gap: '10px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: '1 1 auto' }}>
              <CheckCircle2 size={22} color="#34d399" style={{ flexShrink: 0 }} />
              <div style={{ minWidth: 0 }}>
                <h3 style={{ margin: 0, fontSize: '1.05rem', color: '#f3f1ea' }}>
                  Your Ticket
                </h3>
                <span style={{ fontSize: '11.5px', color: '#e8b54d', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
                  <Smartphone size={11} style={{ flexShrink: 0 }} />
                  <span>Reelist M-Ticket • ₹0 Charged Online</span>
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={handleSharePass}
              aria-label="Share M-Ticket"
              title="Share or copy M-Ticket details"
              style={{
                background: 'rgba(255,255,255,0.08)',
                border: '1px solid rgba(255,255,255,0.14)',
                color: '#f3f1ea',
                borderRadius: '8px',
                padding: '6px 10px',
                fontSize: '11.5px',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                cursor: 'pointer',
              }}
            >
              <Share2 size={13} />
              <span>Share</span>
            </button>
          </div>

          {/* Perforated Cinema Paper Pass */}
          <div className="mticket-paper">
            <div className="mticket-paper__banner">
              Ticket saved in your Reelist Profile. Show this QR pass at the venue gate.
            </div>

            <div className="mticket-paper__top">
              {moviePoster && (
                <img
                  src={moviePoster}
                  alt={confirmedBooking.movie_title}
                  width="74"
                  height="110"
                  className="mticket-paper__poster"
                />
              )}
              <div className="mticket-paper__meta">
                <div className="mticket-paper__title">{confirmedBooking.movie_title}</div>
                <div className="mticket-paper__lang">{langLabel}, {formatLine}</div>
                <div className="mticket-paper__datetime">{dateTimeLine}</div>
                <div className="mticket-paper__venue">
                  {confirmedBooking.theater_name}, {confirmedBooking.city_name}
                </div>
              </div>
              <span className="mticket-paper__side-label" aria-hidden="true">M-Ticket</span>
            </div>

            {/* Perforated Cutout Seam */}
            <div className="mticket-paper__seam" aria-hidden="true">
              <span className="mticket-paper__notch mticket-paper__notch--left" />
              <span className="mticket-paper__dash" />
              <span className="mticket-paper__notch mticket-paper__notch--right" />
            </div>

            {/* Gate Scan Section */}
            <div className="mticket-paper__center">
              <div className="mticket-paper__count">
                {seatsList.length} Ticket(s)
              </div>
              <div className="mticket-paper__screen">SCREEN 1</div>
              <div className="mticket-paper__seats">{bookedTierLine}</div>

              <div className="mticket-paper__qr-wrap">
                <svg
                  width="112"
                  height="112"
                  viewBox={`0 0 ${qrMatrix.length} ${qrMatrix.length}`}
                  role="img"
                  aria-label={`QR code for ${confirmedBooking.booking_code}`}
                  style={{ display: 'block' }}
                >
                  <rect width={qrMatrix.length} height={qrMatrix.length} fill="#ffffff" />
                  {qrMatrix.map((row, r) =>
                    row.map((on, c) =>
                      on ? <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="#0f172a" /> : null
                    )
                  )}
                </svg>
              </div>

              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', marginTop: '8px' }}>
                <span className="mticket-paper__booking-id">
                  BOOKING ID: {confirmedBooking.booking_code}
                </span>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  aria-label="Copy M-Ticket Code"
                  style={{
                    background: '#e2e8f0',
                    border: 'none',
                    borderRadius: '5px',
                    padding: '3px 7px',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '3px',
                    fontSize: '10.5px',
                    fontWeight: 700,
                    color: '#0f172a',
                  }}
                >
                  {copiedCode ? <Check size={11} /> : <Copy size={11} />}
                  <span>{copiedCode ? 'Copied' : 'Copy'}</span>
                </button>
              </div>

              {confirmedBooking.snacks?.length > 0 && (
                <div className="mticket-paper__snacks">
                  <strong>Snacks Pre-order:</strong>{' '}
                  {confirmedBooking.snacks.map((s) => `${s.qty}× ${s.name}`).join(', ')}
                </div>
              )}
            </div>

            <div className="mticket-paper__total-row">
              <span>Total Amount (Counter Pay)</span>
              <strong>₹{Number(confirmedBooking.total_inr || 0).toFixed(2)}</strong>
            </div>
          </div>

          {notifStatus && !bookingCancelled && (
            <div
              role="status"
              style={{
                marginTop: '0.75rem',
                padding: '8px 11px',
                borderRadius: '8px',
                background: notifStatus.ok === false ? 'rgba(232, 181, 77, 0.12)' : 'rgba(56, 189, 248, 0.12)',
                border: notifStatus.ok === false ? '1px solid rgba(232, 181, 77, 0.35)' : '1px solid rgba(56, 189, 248, 0.35)',
                color: notifStatus.ok === false ? '#fde68a' : '#bae6fd',
                fontSize: '11.5px',
                fontWeight: 600,
              }}
            >
              {notifStatus.text}
            </div>
          )}

          {passFeedback && (
            <div
              role="status"
              style={{
                marginTop: '0.75rem',
                padding: '7px 11px',
                borderRadius: '8px',
                background: 'rgba(16, 185, 129, 0.14)',
                border: '1px solid rgba(16, 185, 129, 0.38)',
                color: '#6ee7b7',
                fontSize: '12px',
                fontWeight: 700,
              }}
            >
              {passFeedback}
            </div>
          )}

      {/* Footer Actions */}
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '1rem' }}>
            {!bookingCancelled && (
              <button
                type="button"
                className="btn-primary"
                disabled={downloadingPass}
                onClick={handleDownloadPass}
                style={{ flex: '1 1 180px', justifyContent: 'center', padding: '10px 14px', fontSize: '12.5px', borderRadius: '9px' }}
              >
                <Download size={14} />
                <span>{downloadingPass ? 'Rendering Pass...' : 'Save M-Ticket (PNG)'}</span>
              </button>
            )}
            {mapsUrl && !bookingCancelled && (
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-outline"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 14px', fontSize: '12px', textDecoration: 'none', borderRadius: '9px' }}
              >
                <MapPin size={12} />
                <span>Directions</span>
              </a>
            )}
            {!bookingCancelled && confirmedBooking.id && (
              !confirmCancelPass ? (
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setConfirmCancelPass(true)}
                  style={{ padding: '8px 14px', fontSize: '12px', color: '#fca5a5', borderColor: 'rgba(224, 90, 79, 0.35)' }}
                >
                  Cancel Ticket
                </button>
              ) : (
                <button
                  type="button"
                  className="btn-danger-confirm"
                  disabled={cancellingBooking}
                  onClick={async () => {
                    setCancellingBooking(true);
                    setErrorMsg('');
                    const { success, error } = await cancelReservation(confirmedBooking.id);
                    setCancellingBooking(false);
                    if (success) {
                      setBookingCancelled(true);
                      setConfirmCancelPass(false);
                      const released = new Set(confirmedBooking.seat_ids || selectedSeats);
                      setOccupiedSeats((prev) => prev.filter((id) => !released.has(id)));
                      if (currentUser?.id && confirmedBooking.booking_code) {
                        removeBookingNotifications(currentUser.id, confirmedBooking.booking_code);
                        const remId = popReminderEmailId(currentUser.id, confirmedBooking.booking_code);
                        if (remId) cancelScheduledReminderEmail(remId);
                      }
                    } else {
                      setErrorMsg(error || 'Failed to cancel booking.');
                    }
                  }}
                  style={{ padding: '8px 14px', fontSize: '12px' }}
                >
                  {cancellingBooking ? 'Cancelling...' : 'Confirm Cancel'}
                </button>
              )
            )}
            {bookingCancelled && (
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  setConfirmedBooking(null);
                  setBookingCancelled(false);
                  setConfirmCancelPass(false);
                  setCheckoutStep('seats');
                  setSelectedSeats([]);
                }}
                style={{ padding: '8px 14px', fontSize: '12.5px', borderRadius: '9px' }}
              >
                Book Different Seats
              </button>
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
          {bookingCancelled ? (
            <div
              role="status"
              style={{
                marginTop: '0.75rem',
                padding: '9px 12px',
                borderRadius: '8px',
                background: 'rgba(16, 185, 129, 0.14)',
                border: '1px solid rgba(16, 185, 129, 0.35)',
                color: '#6ee7b7',
                fontSize: '12px',
                fontWeight: 600,
              }}
            >
              Booking {confirmedBooking.booking_code} cancelled — seats {(confirmedBooking.seat_ids || selectedSeats).join(', ')} are now released.
            </div>
          ) : (
            <p style={{ margin: '0.65rem 0 0', fontSize: '11.5px', color: '#94a3b8' }}>
              Saved automatically under <strong style={{ color: '#e8b54d' }}>My Tickets</strong> in the top bar — open anytime to view, save PNG, or cancel seats.
            </p>
          )}
        </div>
      </div>
    );
  }

  // ============================================================================
  // STEP 2: ORDER SUMMARY + GRAB A BITE (SNACKS) + CHECKOUT BREAKDOWN
  // ============================================================================
  if (checkoutStep === 'summary') {
    return (
      <div className="seat-booking-layout">
        <div className="reelist-booking-steps" aria-label="Booking progress">
          <span className="booking-step-pill">1. Showtimes</span>
          <span className="booking-step-sep">→</span>
          <span className="booking-step-pill">2. Seats &amp; 2D/3D View</span>
          <span className="booking-step-sep">→</span>
          <span className="booking-step-pill is-active">3. Snacks &amp; Summary</span>
          <span className="booking-step-sep">→</span>
          <span className="booking-step-pill">4. Digital Ticket</span>
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            flexWrap: 'wrap',
            marginBottom: '1rem',
            paddingBottom: '0.75rem',
            paddingRight: '44px',
            borderBottom: '1px solid rgba(255,255,255,0.08)',
          }}
        >
          <button
            type="button"
            onClick={() => setCheckoutStep('seats')}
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
            <span>Edit Seats ({selectedSeats.join(', ')})</span>
          </button>

          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#f3f1ea' }}>
              Booking Summary
            </div>
            <div style={{ fontSize: '11.5px', color: '#e8b54d', fontWeight: 600 }}>
              {theater?.name} • {showSlot?.time} ({activeFormatLabel} • {selectedLanguage})
            </div>
          </div>
        </div>

        <div className="checkout-summary-grid">
          {/* Left: Snacks Pre-order ("Grab a Bite!") */}
          <div className="checkout-snacks-panel">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                <Popcorn size={16} color="#e8b54d" />
                <div>
                  <h4 style={{ margin: 0, fontSize: '14px', color: '#f3f1ea' }}>Grab a Bite! (Optional)</h4>
                  <span style={{ fontSize: '11px', color: '#94a3b8' }}>Pre-order theater combos for interval delivery</span>
                </div>
              </div>
              {selectedSnacks.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSnackQty({})}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: '#e8b54d',
                    fontSize: '11.5px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Clear Snacks
                </button>
              )}
            </div>

            <div className="snack-combo-list">
              {SNACK_COMBOS.map((combo) => {
                const qty = snackQty[combo.id] || 0;
                return (
                  <div key={combo.id} className="snack-combo-card">
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '13px', fontWeight: 700, color: '#f3f1ea' }}>{combo.name}</span>
                        <span style={{ fontSize: '10px', fontWeight: 700, padding: '1px 6px', borderRadius: '999px', background: 'rgba(232,181,77,0.14)', color: '#e8b54d' }}>
                          {combo.tag}
                        </span>
                      </div>
                      <div style={{ fontSize: '11.5px', color: '#94a3b8', marginTop: '2px' }}>{combo.desc}</div>
                      <div style={{ fontSize: '12.5px', fontWeight: 800, color: '#f3f1ea', marginTop: '4px' }}>
                        ₹{combo.priceInr}
                      </div>
                    </div>

                    {qty === 0 ? (
                      <button
                        type="button"
                        onClick={() => adjustSnack(combo.id, 1)}
                        className="snack-add-btn"
                      >
                        + Add
                      </button>
                    ) : (
                      <div className="snack-qty-stepper">
                        <button type="button" aria-label={`Remove ${combo.name}`} onClick={() => adjustSnack(combo.id, -1)}>
                          <Minus size={12} />
                        </button>
                        <span>{qty}</span>
                        <button type="button" aria-label={`Add ${combo.name}`} onClick={() => adjustSnack(combo.id, 1)}>
                          <Plus size={12} />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Order Breakdown & M-Ticket Confirmation */}
          <div className="checkout-receipt-panel">
            <h4 style={{ margin: '0 0 0.75rem', fontSize: '14px', color: '#f3f1ea' }}>
              Order &amp; M-Ticket Breakdown
            </h4>

            <div style={{ fontSize: '12.5px', color: '#cbd5e1', marginBottom: '0.75rem', paddingBottom: '0.75rem', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
              <div style={{ fontWeight: 800, color: '#ffffff', fontSize: '14px' }}>
                {movie?.title || movie?.name} ({movieDimension}) • {selectedLanguage}
              </div>
              <div style={{ marginTop: '3px' }}>{theater?.name} • {cityDetails?.name}</div>
              <div style={{ color: '#e8b54d', fontSize: '12px', marginTop: '2px' }}>
                {showDate} • {showSlot?.time} ({activeFormatLabel})
              </div>
            </div>

            <div className="receipt-lines">
              {tierGroups.map((g) => (
                <div key={g.tierId} className="receipt-line">
                  <span>
                    {g.seats.length}× {g.tier} ({g.seats.join(', ')})
                    {g.glassFee > 0 ? ` incl. ₹${g.glassFee} 3D Glass/seat` : ''}
                  </span>
                  <strong>₹{g.subtotal}</strong>
                </div>
              ))}
              {selectedSnacks.map((s) => (
                <div key={s.id} className="receipt-line">
                  <span>{s.qty}× {s.name}</span>
                  <strong>₹{s.subtotal}</strong>
                </div>
              ))}
              {discountInr > 0 && (
                <div className="receipt-line" style={{ color: '#34d399' }}>
                  <span>Promo ({appliedOffer})</span>
                  <strong>-₹{discountInr}</strong>
                </div>
              )}
              <div className="receipt-line">
                <span>Convenience Fee</span>
                <span>
                  <s style={{ color: '#64748b', marginRight: '5px' }}>₹35</s>
                  <strong style={{ color: '#34d399' }}>₹0 (Free)</strong>
                </span>
              </div>
              <div className="receipt-line receipt-line--total">
                <span>Total Booking Value</span>
                <span>₹{grandTotal}</span>
              </div>
            </div>

            {/* Promo & Bank Offers Box */}
            <div
              style={{
                marginTop: '0.75rem',
                padding: '10px',
                borderRadius: '8px',
                background: 'rgba(255,255,255,0.025)',
                border: '1px solid rgba(255,255,255,0.08)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#e8b54d' }}>
                  Promo &amp; Bank Offers
                </span>
                {appliedOffer && (
                  <button
                    type="button"
                    onClick={() => {
                      setAppliedOffer(null);
                      setPromoCodeInput('');
                      setPromoMsg('');
                    }}
                    style={{ background: 'transparent', border: 'none', color: '#94a3b8', fontSize: '11px', cursor: 'pointer', fontWeight: 700 }}
                  >
                    Remove
                  </button>
                )}
              </div>
              <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', marginBottom: '7px' }}>
                {PROMO_OFFERS.map((offer) => (
                  <button
                    key={offer.code}
                    type="button"
                    onClick={() => handleApplyPromo(offer.code)}
                    title={offer.desc}
                    style={{
                      borderRadius: '999px',
                      padding: '2px 8px',
                      fontSize: '10.5px',
                      fontWeight: 700,
                      border: appliedOffer === offer.code ? '1px solid #4ade80' : '1px dashed rgba(232,181,77,0.45)',
                      background: appliedOffer === offer.code ? 'rgba(34,197,94,0.16)' : 'transparent',
                      color: appliedOffer === offer.code ? '#86efac' : '#e8b54d',
                      cursor: 'pointer',
                    }}
                  >
                    {offer.code}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: '6px' }}>
                <input
                  type="text"
                  value={promoCodeInput}
                  onChange={(e) => setPromoCodeInput(e.target.value.toUpperCase())}
                  placeholder="Enter code (e.g. REELIST50)"
                  style={{
                    flex: 1,
                    padding: '6px 9px',
                    borderRadius: '6px',
                    border: '1px solid rgba(255,255,255,0.12)',
                    background: '#0b0b0f',
                    color: '#f3f1ea',
                    fontSize: '12px',
                  }}
                />
                <button
                  type="button"
                  className="btn-outline"
                  onClick={() => handleApplyPromo()}
                  style={{ padding: '5px 12px', fontSize: '11.5px', borderRadius: '6px' }}
                >
                  Apply
                </button>
              </div>
              {promoMsg && (
                <div style={{ fontSize: '11px', marginTop: '5px', fontWeight: 600, color: promoResult?.valid ? '#34d399' : '#fca5a5' }}>
                  {promoMsg}
                </div>
              )}
            </div>

            {/* Payment Option Preview Selector */}
            <div className="checkout-method-box" style={{ marginTop: '0.75rem' }}>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '6px' }}>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('counter')}
                  style={{
                    flex: 1,
                    padding: '6px 8px',
                    borderRadius: '6px',
                    fontSize: '11px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    border: paymentMethod === 'counter' ? '1px solid #34d399' : '1px solid rgba(255,255,255,0.12)',
                    background: paymentMethod === 'counter' ? 'rgba(16,185,129,0.14)' : 'transparent',
                    color: paymentMethod === 'counter' ? '#6ee7b7' : '#cbd5e1',
                  }}
                >
                  Pay at Venue (₹0 Now)
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('upi_preview')}
                  style={{
                    flex: 1,
                    padding: '6px 8px',
                    borderRadius: '6px',
                    fontSize: '11px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    border: paymentMethod === 'upi_preview' ? '1px solid #e8b54d' : '1px solid rgba(255,255,255,0.12)',
                    background: paymentMethod === 'upi_preview' ? 'rgba(232,181,77,0.14)' : 'transparent',
                    color: paymentMethod === 'upi_preview' ? '#e8b54d' : '#cbd5e1',
                  }}
                >
                  UPI / Card Preview
                </button>
              </div>

              {paymentMethod === 'upi_preview' ? (
                <div style={{ fontSize: '11px', color: '#cbd5e1', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', background: 'rgba(255,255,255,0.03)', padding: '8px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.08)' }}>
                    <div style={{ background: '#ffffff', padding: '4px', borderRadius: '6px', flexShrink: 0 }}>
                      <svg
                        width="54"
                        height="54"
                        viewBox="0 0 21 21"
                        role="img"
                        aria-label="UPI QR Preview"
                        style={{ display: 'block' }}
                      >
                        <rect width="21" height="21" fill="#ffffff" />
                        {buildQrMatrix(`upi-preview-${showtimeKey}-${grandTotal}`, 21).map((row, r) =>
                          row.map((on, c) =>
                            on ? <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="#0f172a" /> : null
                          )
                        )}
                      </svg>
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 700, color: '#e8b54d', fontSize: '11.5px', marginBottom: '4px' }}>
                        UPI / Card Preview (₹{grandTotal})
                      </div>
                      <input
                        type="text"
                        value={upiHandle}
                        onChange={(e) => setUpiHandle(e.target.value)}
                        placeholder="Optional UPI ID (e.g. name@okaxis)"
                        style={{
                          width: '100%',
                          padding: '5px 8px',
                          borderRadius: '6px',
                          border: '1px solid rgba(255,255,255,0.12)',
                          background: '#0b0b0f',
                          color: '#f3f1ea',
                          fontSize: '11.5px',
                          boxSizing: 'border-box',
                        }}
                      />
                    </div>
                  </div>
                  <span style={{ color: '#94a3b8', lineHeight: 1.35 }}>
                    Partner gateway test UI — locks seats in Supabase at ₹0 until Razorpay/Cashfree merchant keys are connected.
                  </span>
                </div>
              ) : (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#34d399', fontSize: '12px', fontWeight: 700 }}>
                    <ShieldCheck size={14} />
                    <span>Reelist Instant M-Ticket Pass</span>
                  </div>
                  <p style={{ margin: '4px 0 0', fontSize: '11px', color: '#94a3b8', lineHeight: 1.4 }}>
                    Locks your seats immediately in our database (₹0 paid online — pay at venue counter).
                  </p>
                </>
              )}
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
                  fontSize: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <AlertCircle size={14} />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="button"
              className="btn-primary"
              disabled={submitting}
              onClick={handleConfirmHold}
              style={{ width: '100%', justifyContent: 'center', padding: '11px 16px', fontSize: '13.5px', fontWeight: 800, borderRadius: '10px', marginTop: '0.9rem' }}
            >
              <Ticket size={15} />
              <span>{submitting ? 'Generating M-Ticket...' : `Confirm & Generate M-Ticket (₹${grandTotal})`}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // STEP 1: INTERACTIVE SEAT SELECTION (2D MAP | 3D HALL | SEAT VIEW)
  // ============================================================================
  return (
    <div className="seat-booking-layout">
      <div className="reelist-booking-steps" aria-label="Booking progress">
        <button type="button" className="booking-step-pill" onClick={onBack} style={{ cursor: 'pointer' }}>
          1. Showtimes
        </button>
        <span className="booking-step-sep">→</span>
        <span className="booking-step-pill is-active">2. Seats &amp; 2D/3D View</span>
        <span className="booking-step-sep">→</span>
        <span className="booking-step-pill">3. Snacks &amp; Summary</span>
        <span className="booking-step-sep">→</span>
        <span className="booking-step-pill">4. Digital Ticket</span>
      </div>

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
          paddingRight: '44px',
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

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginLeft: 'auto' }}>
          <div
            role="group"
            aria-label="Movie viewing format"
            style={{
              display: 'inline-flex',
              background: '#16161f',
              borderRadius: '999px',
              padding: '2px',
              border: '1px solid rgba(255,255,255,0.12)',
            }}
          >
            {MOVIE_EXPERIENCE_FORMATS.map((dim) => (
              <button
                key={dim}
                type="button"
                aria-pressed={movieDimension === dim}
                onClick={() => handleSwitchMovieDimension(dim)}
                style={{
                  border: 'none',
                  borderRadius: '999px',
                  padding: '3px 10px',
                  fontSize: '11px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  background: movieDimension === dim ? (dim === '3D' ? '#38bdf8' : '#e8b54d') : 'transparent',
                  color: movieDimension === dim ? '#0b0b0f' : '#cbd5e1',
                }}
              >
                {dim}
              </button>
            ))}
          </div>

          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#f3f1ea' }}>
              {movie?.title || movie?.name} ({movieDimension} • {selectedLanguage})
            </div>
            <div style={{ fontSize: '11.5px', color: '#e8b54d', fontWeight: 600 }}>
              {theater?.name}
              {cityDetails?.name ? ` • ${cityDetails.name.replace(/\s*\([^)]*\)/, '')}` : ''} • {showDate} • {showSlot?.time} ({activeFormatLabel})
            </div>
          </div>
        </div>
      </div>

      {availableSlots.length > 0 && onSelectSlot && (
        <div className="seat-slot-switcher" role="group" aria-label="Switch showtime">
          <span style={{ fontSize: '11px', fontWeight: 700, color: '#94a3b8', marginRight: '4px' }}>
            Showtime:
          </span>
          {availableSlots.map((slotItem) => {
            const isActiveSlot = slotItem.id === showSlot?.id;
            return (
              <button
                key={slotItem.id}
                type="button"
                aria-pressed={isActiveSlot}
                className={`seat-slot-pill-btn ${isActiveSlot ? 'is-active' : ''}`}
                onClick={() => {
                  if (isActiveSlot) return;
                  setSelectedSeats([]);
                  setErrorMsg('');
                  onSelectSlot(slotItem);
                }}
              >
                <span>{slotItem.time}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Auditorium Screen & Verified Capacity Info + Multi-Screen Selector */}
      {seatLayout && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            flexWrap: 'wrap',
            marginBottom: '0.85rem',
            padding: '7px 10px',
            borderRadius: '9px',
            background: 'rgba(255,255,255,0.03)',
            border: '1px solid rgba(255,255,255,0.08)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', fontSize: '11.5px' }}>
            <span
              style={{
                padding: '2px 8px',
                borderRadius: '999px',
                fontWeight: 800,
                fontSize: '10.5px',
                background: seatLayout.isVerifiedVenueSpec ? 'rgba(16,185,129,0.16)' : 'rgba(232,181,77,0.14)',
                border: seatLayout.isVerifiedVenueSpec ? '1px solid rgba(16,185,129,0.4)' : '1px solid rgba(232,181,77,0.35)',
                color: seatLayout.isVerifiedVenueSpec ? '#34d399' : '#e8b54d',
              }}
            >
              {seatLayout.isVerifiedVenueSpec ? 'Verified Auditorium' : 'Auditorium'}
            </span>
            <strong style={{ color: '#f3f1ea' }}>{seatLayout.name}</strong>
            <span style={{ color: '#cbd5e1' }}>
              • {seatLayout.totalSeats} Seats ({seatLayout.rowCount} rows)
            </span>
          </div>

          {screens.length > 1 && (
            <div role="group" aria-label="Select auditorium screen" style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
              {screens.map((scr, idx) => {
                const isAct = idx === selectedScreenIdx;
                return (
                  <button
                    key={scr.id}
                    type="button"
                    aria-pressed={isAct}
                    onClick={() => {
                      if (isAct) return;
                      setSelectedScreenIdx(idx);
                      setSelectedSeats([]);
                      setErrorMsg('');
                    }}
                    style={{
                      padding: '3px 9px',
                      borderRadius: '999px',
                      fontSize: '10.5px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      border: isAct ? '1px solid #e8b54d' : '1px solid rgba(255,255,255,0.14)',
                      background: isAct ? 'rgba(232,181,77,0.18)' : 'transparent',
                      color: isAct ? '#e8b54d' : '#cbd5e1',
                    }}
                  >
                    {scr.name} ({scr.totalSeats})
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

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
            <button
              type="button"
              onClick={() => setShowSeatCountModal(true)}
              style={{
                background: 'rgba(232,181,77,0.12)',
                border: '1px solid rgba(232,181,77,0.35)',
                color: '#e8b54d',
                borderRadius: '6px',
                padding: '2px 7px',
                fontSize: '11.5px',
                fontWeight: 800,
                cursor: 'pointer',
              }}
              title="Choose 1 to 12 tickets quickly"
            >
              {ticketCount} {ticketCount === 1 ? 'Ticket' : 'Tickets'} ▾
            </button>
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
          seatLayout={seatLayout}
          selectedSeats={selectedSeats}
          occupiedSeats={occupiedSeats}
          onSelectSeat={(sid) => setPreviewSeat(sid)}
          onToggleSeat={handleToggleSeat}
          fullStage
          cameraMode={viewMode}
          movieDimension={movieDimension}
          seatViewDimension={seatViewDim}
          onSeatViewDimensionChange={setSeatViewDim}
          onRequestSeatView={() => setViewMode('seat')}
          onRequestHallView={() => setViewMode('hall')}
        />
      ) : (
        <div className="seat-booking-split">
          <div className="seat-grid-panel">
            <div style={{ textAlign: 'center', marginBottom: '1rem' }}>
              <div
                style={{
                  height: '6px',
                  width: '78%',
                  margin: '0 auto 6px',
                  borderRadius: '999px',
                  background: movieDimension === '3D'
                    ? 'linear-gradient(90deg, transparent, #38bdf8, transparent)'
                    : 'linear-gradient(90deg, transparent, #e8b54d, transparent)',
                  boxShadow: movieDimension === '3D'
                    ? '0 4px 18px rgba(56, 189, 248, 0.45)'
                    : '0 4px 18px rgba(232, 181, 77, 0.45)',
                }}
              />
              <span style={{ fontSize: '10px', letterSpacing: '0.16em', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase' }}>
                All Eyes This Way — {movieDimension} Screen ({seatLayout.totalSeats} Seats)
              </span>
            </div>

            {loadingSeats ? (
              <div style={{ padding: '2rem', textAlign: 'center', color: '#94a3b8', fontSize: '12.5px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                <Loader2 size={16} className="spin" />
                <span>Checking seat availability...</span>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: seatLayout.rowCount > 14 ? '4px' : '6px', overflowX: 'auto', paddingBottom: '6px' }}>
                {seatLayout.rows.map((rowMeta, rIdx) => {
                  const showTierHeader = rIdx === 0 || seatLayout.rows[rIdx - 1].tierId !== rowMeta.tierId;
                  const effectiveTierPrice = getSeatTierPrice(rowMeta.priceInr, movieDimension);
                  const compactCols = seatLayout.maxCols > 18;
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
                          <span>
                            {rowMeta.tier}
                            {movieDimension === '3D' ? ` (+₹${GLASS_3D_SURCHARGE_INR} 3D Glass)` : ''}
                          </span>
                          <span style={{ color: '#e8b54d' }}>₹{effectiveTierPrice}</span>
                        </div>
                      )}
                      <div className="seat-map-row">
                        <span className="seat-map-row-label">
                          {rowMeta.row}
                        </span>
                        <div className="seat-map-seats" style={compactCols ? { gap: '3px' } : undefined}>
                          {rowMeta.segments.map((seg, segIdx) => {
                            if (seg === null) {
                              return <span key={`aisle-${segIdx}`} className="seat-map-aisle" aria-hidden="true" style={compactCols ? { width: '10px' } : undefined} />;
                            }
                            return seg.map((colNum) => {
                              const seatId = `${rowMeta.row}${colNum}`;
                              const isOccupied = occupiedSeats.includes(seatId);
                              const isSelected = selectedSeats.includes(seatId);
                              const isPreviewing = previewSeat === seatId;
                              const inBestZone = isBestViewZoneSeat(seatId, seatLayout);

                              return (
                                <button
                                  key={seatId}
                                  type="button"
                                  className="seat-map-btn"
                                  disabled={isOccupied}
                                  onClick={() => handleToggleSeat(seatId)}
                                  onMouseEnter={() => setPreviewSeat(seatId)}
                                  aria-label={`Seat ${seatId} ${rowMeta.tier} ₹${effectiveTierPrice} ${isOccupied ? 'Reserved' : isSelected ? 'Selected' : 'Available'}`}
                                  title={`${seatId} • ${rowMeta.tier} (₹${effectiveTierPrice}${movieDimension === '3D' ? ' incl. 3D Glass' : ''})${inBestZone ? ' • Best View Zone' : ''}`}
                                  style={{
                                    ...(compactCols ? { width: '21px', height: '21px', fontSize: '9px' } : {}),
                                    cursor: isOccupied ? 'not-allowed' : 'pointer',
                                    border: isPreviewing
                                      ? '2px solid #ffffff'
                                      : isSelected
                                      ? '1px solid #34d399'
                                      : inBestZone
                                      ? '1px solid rgba(251, 191, 36, 0.72)'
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
                                      : inBestZone
                                      ? '#fde68a'
                                      : '#e2e8f0',
                                  }}
                                >
                                  {colNum}
                                </button>
                              );
                            });
                          })}
                        </div>
                      </div>
                    </React.Fragment>
                  );
                })}
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, max-content))', justifyContent: 'center', gap: '8px 14px', marginTop: '0.85rem', fontSize: '11px', color: '#cbd5e1' }}>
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

          <ScreenSeatPreview
            seatId={previewSeat}
            movie={movie}
            seatLayout={seatLayout}
            selectedSeats={selectedSeats}
            occupiedSeats={occupiedSeats}
            onSelectSeat={(sid) => setPreviewSeat(sid)}
            onToggleSeat={handleToggleSeat}
            cameraMode="seat"
            movieDimension={movieDimension}
            seatViewDimension={seatViewDim}
            onSeatViewDimensionChange={setSeatViewDim}
            onRequestSeatView={() => setViewMode('seat')}
            onRequestHallView={() => setViewMode('hall')}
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
          <strong>Reelist Digital Ticket (Pay at Theatre):</strong> Pick your seats, add snacks on the next step if you want, and save your ticket inside your Reelist account.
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
            Est. ₹{seatsTotal}{' '}
            <span style={{ fontSize: '11px', fontWeight: 600, color: '#34d399' }}>
              (₹0 charged online{movieDimension === '3D' ? ' • incl. 3D Glasses' : ''})
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          <button
            type="button"
            className="btn-outline"
            onClick={() => setViewMode((prev) => (prev === '2d' ? 'seat' : '2d'))}
            aria-label={viewMode === '2d' ? 'Quick switch to 3D Seat View' : 'Quick switch to 2D Seat Map'}
            title={viewMode === '2d' ? 'Jump to 3D Seat View' : 'Return to 2D Seat Map'}
            style={{ padding: '10px 14px', fontSize: '13px', fontWeight: 800, borderRadius: '9px' }}
          >
            <Eye size={15} />
            <span>{viewMode === '2d' ? '3D' : '2D Map'}</span>
          </button>
          <button
            type="button"
            className="btn-primary"
            disabled={selectedSeats.length === 0}
            onClick={handleProceedToSummary}
            style={{ padding: '10px 20px', fontSize: '13.5px', fontWeight: 800, borderRadius: '9px' }}
          >
            <Ticket size={15} />
            <span>{selectedSeats.length > 0 ? `Proceed • ₹${seatsTotal}` : 'Select Seats to Proceed'}</span>
          </button>
        </div>
      </div>

      {showSeatCountModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="How many seats"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowSeatCountModal(false);
          }}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(4, 5, 10, 0.78)',
            zIndex: 45,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '400px',
              background: '#13141c',
              border: '1px solid rgba(255,255,255,0.14)',
              borderRadius: '14px',
              padding: '18px',
              textAlign: 'center',
            }}
          >
            <h3 style={{ margin: '0 0 12px', fontSize: '15px', fontWeight: 800, color: '#f3f1ea' }}>
              How many seats?
            </h3>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '6px', marginBottom: '14px' }}>
              {Array.from({ length: MAX_SEATS_PER_BOOKING }, (_, i) => i + 1).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setTicketCount(n)}
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '999px',
                    border: ticketCount === n ? '1px solid #e8b54d' : '1px solid rgba(255,255,255,0.14)',
                    background: ticketCount === n ? '#e8b54d' : 'transparent',
                    color: ticketCount === n ? '#0b0b0f' : '#e2e8f0',
                    fontSize: '12.5px',
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}
                >
                  {n}
                </button>
              ))}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(90px, 1fr))', gap: '8px', marginBottom: '14px', fontSize: '11px' }}>
              {Array.from(
                (seatLayout?.rows || []).reduce((acc, r) => {
                  if (!acc.has(r.tierId)) acc.set(r.tierId, { label: r.tier, base: r.priceInr });
                  return acc;
                }, new Map()).values()
              ).map((t) => (
                <div key={t.label} style={{ background: 'rgba(255,255,255,0.03)', padding: '7px 6px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.08)' }}>
                  <div style={{ color: '#94a3b8', fontWeight: 700, fontSize: '10px', textTransform: 'uppercase' }}>
                    {t.label}{movieDimension === '3D' ? ' +3D' : ''}
                  </div>
                  <div style={{ color: '#f3f1ea', fontWeight: 800, fontSize: '13px', marginTop: '2px' }}>
                    ₹{getSeatTierPrice(t.base, movieDimension)}
                  </div>
                </div>
              ))}
            </div>
            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                setShowSeatCountModal(false);
                const best = findBestSeats(ticketCount, occupiedSeats, seatLayout);
                if (best.length > 0) {
                  setSelectedSeats(best);
                  setPreviewSeat(best[0]);
                }
              }}
              style={{ width: '100%', justifyContent: 'center', padding: '10px', borderRadius: '9px', fontWeight: 800 }}
            >
              Select {ticketCount} {ticketCount === 1 ? 'Seat' : 'Seats'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
