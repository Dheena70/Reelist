import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Ticket,
  Download,
  Copy,
  Check,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  MapPin,
  Armchair,
} from 'lucide-react';
import { getMyReservations, cancelReservation } from '../api/bookings.js';
import { analytics } from '../api/analytics.js';
import { cancelScheduledReminderEmail } from '../api/notifications.js';
import {
  popReminderEmailId,
  removeBookingNotifications,
} from '../utils/ticketNotifications.js';
import { downloadTicketImage, getReservationDisplayInfo } from '../utils/ticketCanvas.js';

export default function MyTicketsModal({ onClose }) {
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'reserved' | 'cancelled'
  const [confirmCancelId, setConfirmCancelId] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const [feedback, setFeedback] = useState(null); // { type: 'success' | 'error', text: string }

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    getMyReservations().then(({ data }) => {
      if (!mounted) return;
      setReservations(Array.isArray(data) ? data : []);
      setLoading(false);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const activeCount = useMemo(
    () => reservations.filter((r) => r.status === 'reserved').length,
    [reservations]
  );
  const cancelledCount = useMemo(
    () => reservations.filter((r) => r.status !== 'reserved').length,
    [reservations]
  );

  const visibleTickets = useMemo(() => {
    if (statusFilter === 'reserved') {
      return reservations.filter((r) => r.status === 'reserved');
    }
    if (statusFilter === 'cancelled') {
      return reservations.filter((r) => r.status !== 'reserved');
    }
    return reservations;
  }, [reservations, statusFilter]);

  const handleCopyCode = async (ticket) => {
    if (!ticket?.booking_code || typeof navigator === 'undefined' || !navigator.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(ticket.booking_code);
      setCopiedId(ticket.id);
      setTimeout(() => setCopiedId((prev) => (prev === ticket.id ? null : prev)), 1800);
    } catch {
      // Ignore clipboard error
    }
  };

  const handleConfirmCancel = async (ticket) => {
    setCancellingId(ticket.id);
    setFeedback(null);
    const { success, error } = await cancelReservation(ticket.id);
    setCancellingId(null);

    if (success) {
      setConfirmCancelId(null);
      setReservations((prev) =>
        prev.map((item) => (item.id === ticket.id ? { ...item, status: 'cancelled' } : item))
      );
      const userId = analytics.getCurrentUser()?.id;
      if (userId && ticket.booking_code) {
        removeBookingNotifications(userId, ticket.booking_code);
        const remId = popReminderEmailId(userId, ticket.booking_code);
        if (remId) cancelScheduledReminderEmail(remId);
      }
      const displayInfo = getReservationDisplayInfo(ticket);
      const seatText = Array.isArray(ticket.seat_ids) ? ticket.seat_ids.join(', ') : '';
      setFeedback({
        type: 'success',
        text: displayInfo.isEventPass
          ? `Event pass ${ticket.booking_code} cancelled — ${displayInfo.valueText} released.`
          : `Ticket ${ticket.booking_code} cancelled — seat(s) ${seatText} released back to auditorium.`,
      });
    } else {
      setFeedback({
        type: 'error',
        text: error || 'Failed to cancel ticket. Please try again.',
      });
    }
  };

  return (
    <div
      className="modal-scrim"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="my-tickets-title"
    >
      <div
        className="legal-modal-card user-profile-card"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="legal-modal-header">
          <div className="legal-modal-title-wrap">
            <div className="legal-icon-box" aria-hidden="true">
              <Ticket size={20} />
            </div>
            <div>
              <h2 id="my-tickets-title" className="legal-modal-title">
                My Tickets
              </h2>
              <p className="legal-modal-subtitle">
                Download M-Ticket passes or cancel seats anytime ({activeCount} active)
              </p>
            </div>
          </div>
          <button
            type="button"
            className="btn-close"
            onClick={onClose}
            aria-label="Close My Tickets modal"
          >
            <X size={18} />
          </button>
        </header>

        <div className="legal-modal-body user-profile-body">
          {/* Status Filter Tabs */}
          <div
            role="tablist"
            aria-label="Filter tickets"
            style={{
              display: 'flex',
              gap: '8px',
              flexWrap: 'wrap',
              marginBottom: '14px',
            }}
          >
            {[
              { id: 'all', label: `All (${reservations.length})` },
              { id: 'reserved', label: `Active (${activeCount})` },
              { id: 'cancelled', label: `Cancelled (${cancelledCount})` },
            ].map((tab) => {
              const isSelected = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setStatusFilter(tab.id)}
                  style={{
                    borderRadius: '999px',
                    padding: '6px 14px',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    border: isSelected ? '1px solid #e8b54d' : '1px solid rgba(255,255,255,0.12)',
                    background: isSelected ? 'rgba(232,181,77,0.18)' : 'rgba(255,255,255,0.03)',
                    color: isSelected ? '#e8b54d' : '#cbd5e1',
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {feedback && (
            <div
              role="status"
              style={{
                marginBottom: '12px',
                padding: '10px 12px',
                borderRadius: '8px',
                fontSize: '12.5px',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                background:
                  feedback.type === 'error'
                    ? 'rgba(224, 90, 79, 0.14)'
                    : 'rgba(16, 185, 129, 0.14)',
                border:
                  feedback.type === 'error'
                    ? '1px solid rgba(224, 90, 79, 0.35)'
                    : '1px solid rgba(16, 185, 129, 0.35)',
                color: feedback.type === 'error' ? '#fca5a5' : '#6ee7b7',
              }}
            >
              {feedback.type === 'error' ? <AlertTriangle size={15} /> : <CheckCircle2 size={15} />}
              <span>{feedback.text}</span>
            </div>
          )}

          {loading ? (
            <div style={{ padding: '2rem 1rem', textAlign: 'center', color: '#94a3b8', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', fontSize: '13px' }}>
              <Loader2 size={16} className="spin" />
              <span>Loading your booked tickets...</span>
            </div>
          ) : visibleTickets.length === 0 ? (
            <div
              style={{
                padding: '2rem 1.25rem',
                textAlign: 'center',
                background: 'rgba(255, 255, 255, 0.02)',
                borderRadius: '10px',
                border: '1px dashed rgba(255, 255, 255, 0.1)',
                color: '#94a3b8',
                fontSize: '13px',
                lineHeight: 1.5,
              }}
            >
              {reservations.length === 0
                ? 'No M-Tickets booked yet. Open any movie and click "Showtimes" or "Book / Seats" to reserve seats.'
                : `No ${statusFilter} tickets found.`}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {visibleTickets.map((resItem) => {
                const isReserved = resItem.status === 'reserved';
                const isConfirming = confirmCancelId === resItem.id;
                const isBusy = cancellingId === resItem.id;
                const ticketDisplay = getReservationDisplayInfo(resItem);

                return (
                  <div
                    key={resItem.id}
                    style={{
                      padding: '14px',
                      background: isReserved ? 'rgba(255, 255, 255, 0.03)' : 'rgba(255, 255, 255, 0.015)',
                      border: isReserved ? '1px solid rgba(232, 181, 77, 0.25)' : '1px solid rgba(255, 255, 255, 0.07)',
                      borderRadius: '10px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <span style={{ fontSize: '14.5px', fontWeight: 800, color: '#f8fafc' }}>
                            {resItem.movie_title}
                          </span>
                          <span
                            style={{
                              fontSize: '10.5px',
                              padding: '2px 7px',
                              borderRadius: '4px',
                              fontWeight: 800,
                              background: isReserved ? 'rgba(16,185,129,0.16)' : 'rgba(148,163,184,0.16)',
                              color: isReserved ? '#34d399' : '#94a3b8',
                            }}
                          >
                            {isReserved ? ticketDisplay.badgeLabel : 'CANCELLED'}
                          </span>
                        </div>

                        <div style={{ fontSize: '12px', color: '#cbd5e1', marginTop: '5px', display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
                          <MapPin size={12} color="#e8b54d" />
                          <span>
                            {resItem.theater_name} ({resItem.city_name}) • {resItem.show_label}
                          </span>
                        </div>

                        <div style={{ fontSize: '12px', color: '#e2e8f0', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
                          <Armchair size={12} color="#e8b54d" />
                          <span>
                            {ticketDisplay.fieldLabel}: <strong style={{ color: '#e8b54d' }}>{ticketDisplay.valueText}</strong> • Total: <strong>₹{resItem.total_inr}</strong>
                            {!isReserved ? ` ${ticketDisplay.releasedSuffix}` : ''}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleCopyCode(resItem)}
                        title="Copy Booking ID"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          background: 'rgba(232,181,77,0.14)',
                          border: '1px solid rgba(232,181,77,0.3)',
                          color: '#e8b54d',
                          borderRadius: '6px',
                          padding: '4px 8px',
                          fontSize: '11px',
                          fontFamily: 'monospace',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        <span>{resItem.booking_code}</span>
                        {copiedId === resItem.id ? <Check size={11} /> : <Copy size={11} />}
                      </button>
                    </div>

                    {isReserved && (
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', paddingTop: '6px', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                        <button
                          type="button"
                          className="btn-outline"
                          onClick={async () => {
                            const ok = await downloadTicketImage(resItem);
                            setFeedback({
                              type: ok ? 'success' : 'error',
                              text: ok
                                ? `M-Ticket PNG saved for ${resItem.booking_code}.`
                                : 'Could not create ticket image on this device.',
                            });
                          }}
                          style={{ padding: '6px 12px', fontSize: '12px', borderRadius: '7px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                        >
                          <Download size={13} />
                          <span>Save M-Ticket (PNG)</span>
                        </button>

                        {!isConfirming ? (
                          <button
                            type="button"
                            className="btn-secondary"
                            onClick={() => {
                              setFeedback(null);
                              setConfirmCancelId(resItem.id);
                            }}
                            style={{ padding: '6px 12px', fontSize: '12px', color: '#fca5a5', borderColor: 'rgba(224, 90, 79, 0.35)' }}
                          >
                            Cancel Ticket
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              className="btn-danger-confirm"
                              disabled={isBusy}
                              onClick={() => handleConfirmCancel(resItem)}
                              style={{ padding: '6px 12px', fontSize: '12px' }}
                            >
                              {isBusy ? 'Cancelling...' : 'Confirm Cancel'}
                            </button>
                            <button
                              type="button"
                              className="btn-secondary"
                              disabled={isBusy}
                              onClick={() => setConfirmCancelId(null)}
                              style={{ padding: '6px 10px', fontSize: '12px' }}
                            >
                              Keep
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
