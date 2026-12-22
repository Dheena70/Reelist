import React, { useState, useMemo, useEffect } from 'react';
import {
  Calendar,
  MapPin,
  Ticket,
  Sparkles,
  CheckCircle2,
  X,
  Music,
  Mic,
  Trophy,
  Drama,
  AlertCircle,
  Download,
} from 'lucide-react';
import { EVENT_CATEGORIES, LIVE_EVENTS } from '../data/events.js';
import { getOccupiedSeats, createReservation } from '../api/bookings.js';
import { sendBookingNotifications } from '../api/notifications.js';
import {
  pushBookingConfirmedNotification,
  saveReminderEmailId,
} from '../utils/ticketNotifications.js';
import { downloadTicketImage } from '../utils/ticketCanvas.js';
import { PROMO_OFFERS, evaluatePromoCode } from '../utils/offers.js';
import { COLS_PER_ROW, MAX_SEATS_PER_BOOKING } from '../utils/seatLayout.js';

function pickAvailablePassSeats(tierIndex, count, occupiedList = []) {
  const occupied = new Set(occupiedList);
  const rowPool = tierIndex === 0 ? ['A', 'B', 'C'] : tierIndex === 1 ? ['D', 'E', 'F'] : ['G', 'H'];
  const picked = [];
  for (const row of rowPool) {
    for (let col = 1; col <= COLS_PER_ROW; col++) {
      const id = `${row}${col}`;
      if (!occupied.has(id)) {
        picked.push(id);
        if (picked.length >= count) return picked;
      }
    }
  }
  return picked;
}

function getCategoryIcon(categoryId) {
  if (categoryId === 'concert') return Music;
  if (categoryId === 'comedy') return Mic;
  if (categoryId === 'sports') return Trophy;
  if (categoryId === 'play') return Drama;
  return Sparkles;
}

export default function EventsSection({
  currentUser,
  onRequireAuth,
  initialCategory = 'all',
  initialEventId = null,
}) {
  const [category, setCategory] = useState(initialCategory || 'all');
  const [cityFilter, setCityFilter] = useState('all');
  const [activeEvent, setActiveEvent] = useState(() => {
    if (!initialEventId) return null;
    return LIVE_EVENTS.find((e) => e.id === initialEventId) || null;
  });
  const [selectedTierId, setSelectedTierId] = useState(() => {
    if (!initialEventId) return '';
    return LIVE_EVENTS.find((e) => e.id === initialEventId)?.tiers?.[0]?.id || '';
  });

  useEffect(() => {
    if (initialCategory) {
      setCategory(initialCategory);
    }
  }, [initialCategory]);

  useEffect(() => {
    if (!initialEventId) return;
    const found = LIVE_EVENTS.find((e) => e.id === initialEventId);
    if (found) {
      setActiveEvent(found);
      setSelectedTierId(found.tiers?.[0]?.id || '');
    }
  }, [initialEventId]);
  const [passCount, setPassCount] = useState(1);
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState(null);
  const [promoError, setPromoError] = useState('');
  const [bookingBusy, setBookingBusy] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [confirmedPass, setConfirmedPass] = useState(null);
  const [passNotifStatus, setPassNotifStatus] = useState(null);

  const cityOptions = useMemo(() => {
    const uniq = new Map();
    LIVE_EVENTS.forEach((evt) => {
      if (!uniq.has(evt.cityId)) uniq.set(evt.cityId, evt.cityName);
    });
    return Array.from(uniq.entries()).map(([id, name]) => ({ id, name }));
  }, []);

  const filteredEvents = useMemo(() => {
    return LIVE_EVENTS.filter((evt) => {
      if (category !== 'all' && evt.category !== category) return false;
      if (cityFilter !== 'all' && evt.cityId !== cityFilter) return false;
      return true;
    });
  }, [category, cityFilter]);

  const openBookingModal = (evt) => {
    if (!currentUser) {
      onRequireAuth?.('Sign in to book Concerts, Comedy, Sports & Play M-Tickets', {
        type: 'open_events',
      });
      return;
    }
    setActiveEvent(evt);
    setSelectedTierId(evt.tiers[0]?.id || '');
    setPassCount(1);
    setPromoInput('');
    setAppliedPromo(null);
    setPromoError('');
    setBookingError('');
    setConfirmedPass(null);
    setPassNotifStatus(null);
  };

  const activeTier = useMemo(() => {
    if (!activeEvent) return null;
    return activeEvent.tiers.find((t) => t.id === selectedTierId) || activeEvent.tiers[0];
  }, [activeEvent, selectedTierId]);

  const baseSubtotal = (activeTier?.priceInr || 0) * passCount;
  const discountInr = appliedPromo?.valid ? appliedPromo.discountInr : 0;
  const payableTotal = Math.max(0, baseSubtotal - discountInr);

  const handleApplyPromo = (codeOverride) => {
    const codeToCheck = typeof codeOverride === 'string' ? codeOverride : promoInput;
    const res = evaluatePromoCode(codeToCheck, { seatSubtotal: baseSubtotal, snacksSubtotal: 0 });
    if (res.valid) {
      setAppliedPromo(res);
      setPromoInput(res.code);
      setPromoError('');
    } else {
      setAppliedPromo(null);
      setPromoError(res.reason);
    }
  };

  const handleConfirmEventPass = async () => {
    if (!activeEvent || !activeTier) return;
    setBookingBusy(true);
    setBookingError('');

    const eventKey = `${activeEvent.id}_${activeEvent.isoDate}`;
    const { data: occupiedList } = await getOccupiedSeats(eventKey);
    const tierIndex = Math.max(0, activeEvent.tiers.findIndex((t) => t.id === activeTier.id));
    const seatLabels = pickAvailablePassSeats(tierIndex, passCount, occupiedList || []);

    if (seatLabels.length < passCount) {
      setBookingBusy(false);
      setBookingError('Not enough passes remaining in this category.');
      return;
    }

    const { data, error } = await createReservation({
      showtimeKey: eventKey,
      tmdbId: activeEvent.eventCodeId || (900001 + Math.max(0, LIVE_EVENTS.findIndex((e) => e.id === activeEvent.id))),
      mediaType: 'movie',
      movieTitle: activeEvent.title,
      theaterName: activeEvent.venue,
      cityName: activeEvent.cityName,
      showLabel: `${activeEvent.dateLabel} (${activeTier.name})`,
      seatIds: seatLabels,
      totalInr: Math.round(payableTotal),
    });

    setBookingBusy(false);
    if (error) {
      setBookingError(error);
      return;
    }

    const passPayload = {
      ...data,
      movie_title: data?.movie_title || activeEvent.title,
      theater_name: data?.theater_name || activeEvent.venue,
      city_name: data?.city_name || activeEvent.cityName,
      show_label: data?.show_label || `${activeEvent.dateLabel} (${activeTier.name})`,
      seat_ids: data?.seat_ids || seatLabels,
      total_inr: data?.total_inr ?? payableTotal,
      language: activeEvent.language,
    };
    setConfirmedPass(passPayload);

    if (currentUser?.id && passPayload.booking_code) {
      pushBookingConfirmedNotification(currentUser.id, passPayload);
      setPassNotifStatus('Sending pass copy & scheduling 1-hour reminder email...');
      sendBookingNotifications(passPayload).then((mailRes) => {
        if (mailRes?.reminderEmailId) {
          saveReminderEmailId(currentUser.id, passPayload.booking_code, mailRes.reminderEmailId);
        }
        if (mailRes?.confirmationEmailSent) {
          setPassNotifStatus(
            mailRes.reminderScheduled
              ? `Pass copy sent to ${mailRes.recipientEmail || 'your email'} • 1-hour email reminder scheduled.`
              : `Pass copy sent to ${mailRes.recipientEmail || 'your email'}.`
          );
        } else {
          setPassNotifStatus(mailRes?.reason || 'Saved in-app notification & 1-hour reminder alert.');
        }
      });
    }
  };

  return (
    <div aria-label="Live events catalog" style={{ marginTop: '0.75rem' }}>

      {/* Category Filter Row */}
      <div className="catalog-language-bar" role="tablist" aria-label="Event categories" style={{ marginBottom: '0.75rem' }}>
        {EVENT_CATEGORIES.map((cat) => {
          const Icon = getCategoryIcon(cat.id);
          const isActive = category === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`catalog-lang-chip ${isActive ? 'is-active' : ''}`}
              onClick={() => setCategory(cat.id)}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
            >
              <Icon size={13} />
              <span>{cat.label}</span>
            </button>
          );
        })}
      </div>

      {/* City Chips Row */}
      <div className="catalog-language-bar" role="group" aria-label="Filter events by city" style={{ marginBottom: '1.25rem' }}>
        <button
          type="button"
          className={`catalog-lang-chip ${cityFilter === 'all' ? 'is-active' : ''}`}
          onClick={() => setCityFilter('all')}
        >
          All Cities
        </button>
        {cityOptions.map((c) => (
          <button
            key={c.id}
            type="button"
            className={`catalog-lang-chip ${cityFilter === c.id ? 'is-active' : ''}`}
            onClick={() => setCityFilter(c.id)}
          >
            {c.name}
          </button>
        ))}
      </div>

      {/* Events Cards Grid */}
      {filteredEvents.length === 0 ? (
        <div className="state-panel" style={{ padding: '2rem', textAlign: 'center' }}>
          <p className="state-panel__title">No events matching this city &amp; category filter.</p>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              setCategory('all');
              setCityFilter('all');
            }}
            style={{ marginTop: '0.5rem' }}
          >
            Show All Events
          </button>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(min(260px, 100%), 1fr))',
            gap: '16px',
          }}
        >
          {filteredEvents.map((evt) => {
            const CatIcon = getCategoryIcon(evt.category);
            return (
              <article
                key={evt.id}
                style={{
                  background: '#12131d',
                  border: '1px solid rgba(255,255,255,0.09)',
                  borderRadius: '14px',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                <div
                  style={{
                    background: evt.accentGradient,
                    padding: '16px 14px',
                    minHeight: '112px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '3px 9px',
                        borderRadius: '999px',
                        fontSize: '11px',
                        fontWeight: 700,
                        background: 'rgba(11,11,15,0.65)',
                        color: '#f8fafc',
                      }}
                    >
                      <CatIcon size={11} />
                      <span>{evt.categoryLabel}</span>
                    </span>
                    <span
                      style={{
                        padding: '3px 8px',
                        borderRadius: '999px',
                        fontSize: '10.5px',
                        fontWeight: 800,
                        background: '#e8b54d',
                        color: '#090a0f',
                      }}
                    >
                      {evt.highlight}
                    </span>
                  </div>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: 'rgba(255,255,255,0.9)', marginTop: '14px' }}>
                    {evt.language}
                  </div>
                </div>

                <div style={{ padding: '14px', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '10px' }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: '#f8fafc', lineHeight: 1.35 }}>
                      {evt.title}
                    </h3>
                    <div style={{ fontSize: '12px', color: '#e8b54d', marginTop: '6px', display: 'flex', alignItems: 'center', gap: '5px', fontWeight: 600 }}>
                      <Calendar size={12} />
                      <span>{evt.dateLabel}</span>
                    </div>
                    <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                      <MapPin size={12} />
                      <span>{evt.venue}, {evt.cityName}</span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', paddingTop: '10px', borderTop: '1px solid rgba(255,255,255,0.07)' }}>
                    <div>
                      <span style={{ fontSize: '10.5px', color: '#94a3b8', display: 'block' }}>Starts from</span>
                      <strong style={{ fontSize: '15px', color: '#f8fafc' }}>₹{evt.priceInr}</strong>
                    </div>
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() => openBookingModal(evt)}
                      style={{ padding: '7px 14px', fontSize: '12.5px', fontWeight: 800, borderRadius: '8px' }}
                    >
                      <Ticket size={14} />
                      <span>Book Passes</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Event Pass Checkout Modal */}
      {activeEvent && (
        <div
          className="modal-scrim"
          onClick={() => setActiveEvent(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="event-checkout-title"
        >
          <div
            className="legal-modal-card user-profile-card"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: '520px' }}
          >
            <header className="legal-modal-header">
              <div className="legal-modal-title-wrap">
                <div className="legal-icon-box" aria-hidden="true">
                  <Ticket size={20} />
                </div>
                <div>
                  <h3 id="event-checkout-title" className="legal-modal-title">
                    {confirmedPass ? 'Event M-Ticket Confirmed' : activeEvent.title}
                  </h3>
                  <p className="legal-modal-subtitle">
                    {activeEvent.venue}, {activeEvent.cityName} • {activeEvent.dateLabel}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="btn-close"
                onClick={() => setActiveEvent(null)}
                aria-label="Close event checkout"
              >
                <X size={18} />
              </button>
            </header>

            <div className="legal-modal-body user-profile-body">
              {confirmedPass ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#34d399', fontWeight: 700, fontSize: '14px' }}>
                    <CheckCircle2 size={18} />
                    <span>Event Pass Reserved • Saved in My Tickets</span>
                  </div>
                  <div style={{ padding: '12px', borderRadius: '10px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.1)', fontSize: '13px', color: '#e2e8f0', lineHeight: 1.6 }}>
                    <div><strong>Booking ID:</strong> <span style={{ color: '#e8b54d', fontFamily: 'monospace' }}>{confirmedPass.booking_code}</span></div>
                    <div>
                      <strong>Tier &amp; Passes:</strong>{' '}
                      {`${activeTier?.name || 'Standard Pass'} • ${confirmedPass.seat_ids?.length || passCount} ${(confirmedPass.seat_ids?.length || passCount) === 1 ? 'Pass' : 'Passes'}`}
                    </div>
                    <div><strong>Total Value:</strong> ₹{confirmedPass.total_inr}</div>
                  </div>
                  {passNotifStatus && (
                    <div
                      role="status"
                      style={{
                        padding: '8px 11px',
                        borderRadius: '8px',
                        background: 'rgba(56, 189, 248, 0.12)',
                        border: '1px solid rgba(56, 189, 248, 0.35)',
                        color: '#bae6fd',
                        fontSize: '11.5px',
                        fontWeight: 600,
                      }}
                    >
                      {passNotifStatus}
                    </div>
                  )}
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() => downloadTicketImage(confirmedPass, { languageLabel: activeEvent.language })}
                      style={{ padding: '8px 14px', fontSize: '12.5px', borderRadius: '8px' }}
                    >
                      <Download size={14} />
                      <span>Save M-Ticket (PNG)</span>
                    </button>
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => setActiveEvent(null)}
                      style={{ padding: '8px 14px', fontSize: '12.5px' }}
                    >
                      Done
                    </button>
                  </div>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <div>
                    <div style={{ fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>Select Pass Category</div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      {activeEvent.tiers.map((tier) => {
                        const selected = activeTier?.id === tier.id;
                        return (
                          <button
                            key={tier.id}
                            type="button"
                            onClick={() => {
                              setSelectedTierId(tier.id);
                              setAppliedPromo(null);
                            }}
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              padding: '9px 12px',
                              borderRadius: '8px',
                              border: selected ? '1px solid #e8b54d' : '1px solid rgba(255,255,255,0.1)',
                              background: selected ? 'rgba(232,181,77,0.14)' : 'rgba(255,255,255,0.02)',
                              color: '#f8fafc',
                              fontSize: '13px',
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            <span>{tier.name}</span>
                            <span style={{ color: '#e8b54d' }}>₹{tier.priceInr}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: '13px', fontWeight: 700, color: '#cbd5e1' }}>Number of Passes</span>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '10px' }}>
                      <button type="button" className="btn-secondary" onClick={() => setPassCount((c) => Math.max(1, c - 1))} style={{ padding: '4px 10px' }}>-</button>
                      <strong style={{ color: '#f8fafc' }}>{passCount}</strong>
                      <button type="button" className="btn-secondary" onClick={() => setPassCount((c) => Math.min(MAX_SEATS_PER_BOOKING, c + 1))} style={{ padding: '4px 10px' }}>+</button>
                    </div>
                  </div>

                  {/* Promo Offers */}
                  <div style={{ padding: '10px', borderRadius: '8px', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.08)' }}>
                    <div style={{ fontSize: '11.5px', fontWeight: 700, color: '#e8b54d', marginBottom: '6px' }}>Apply Offer / Bank Code</div>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '8px' }}>
                      {PROMO_OFFERS.filter((o) => o.appliesTo !== 'snacks').map((o) => (
                        <button
                          key={o.code}
                          type="button"
                          onClick={() => handleApplyPromo(o.code)}
                          style={{
                            borderRadius: '999px',
                            padding: '3px 9px',
                            fontSize: '10.5px',
                            fontWeight: 700,
                            border: '1px dashed rgba(232,181,77,0.5)',
                            background: appliedPromo?.code === o.code ? 'rgba(232,181,77,0.22)' : 'transparent',
                            color: '#e8b54d',
                            cursor: 'pointer',
                          }}
                        >
                          {o.code}
                        </button>
                      ))}
                    </div>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <input
                        type="text"
                        value={promoInput}
                        onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                        placeholder="Enter promo code"
                        style={{
                          flex: 1,
                          padding: '6px 10px',
                          borderRadius: '6px',
                          border: '1px solid rgba(255,255,255,0.14)',
                          background: '#0b0b0f',
                          color: '#f8fafc',
                          fontSize: '12px',
                        }}
                      />
                      <button type="button" className="btn-outline" onClick={() => handleApplyPromo()} style={{ padding: '6px 12px', fontSize: '12px' }}>
                        Apply
                      </button>
                    </div>
                    {promoError && <div style={{ color: '#fca5a5', fontSize: '11px', marginTop: '5px' }}>{promoError}</div>}
                    {appliedPromo?.valid && (
                      <div style={{ color: '#34d399', fontSize: '11.5px', marginTop: '5px', fontWeight: 600 }}>
                        {appliedPromo.code} applied (-₹{appliedPromo.discountInr})
                      </div>
                    )}
                  </div>

                  {bookingError && (
                    <div role="alert" style={{ color: '#fca5a5', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <AlertCircle size={14} />
                      <span>{bookingError}</span>
                    </div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '8px', borderTop: '1px solid rgba(255,255,255,0.08)' }}>
                    <div>
                      <span style={{ fontSize: '11px', color: '#94a3b8', display: 'block' }}>Total (₹0 paid online)</span>
                      <strong style={{ fontSize: '17px', color: '#f8fafc' }}>₹{payableTotal}</strong>
                      {discountInr > 0 && <span style={{ fontSize: '11px', color: '#34d399', marginLeft: '6px' }}>Saved ₹{discountInr}</span>}
                    </div>
                    <button
                      type="button"
                      className="btn-primary"
                      disabled={bookingBusy}
                      onClick={handleConfirmEventPass}
                      style={{ padding: '9px 16px', fontSize: '13px', fontWeight: 800, borderRadius: '8px' }}
                    >
                      {bookingBusy ? 'Reserving...' : 'Confirm Event M-Ticket'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
