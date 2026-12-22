import React from 'react';
import {
  Bell,
  BellRing,
  CheckCheck,
  Clock,
  Ticket,
  Trash2,
  X,
} from 'lucide-react';
import {
  formatReminderClockIst,
  getBookingNotificationState,
} from '../utils/ticketNotifications.js';

export default function NotificationsModal({
  notifications = [],
  activeReservations = [],
  browserPermission = 'default',
  onEnableBrowserAlerts,
  onMarkAllRead,
  onDismissNotification,
  onOpenMyTickets,
  onClose,
}) {
  const upcomingSchedules = (activeReservations || [])
    .filter((b) => b && b.status === 'reserved')
    .map((b) => ({
      booking: b,
      timing: getBookingNotificationState(b),
    }))
    .filter(({ timing }) => timing.isUpcoming && Number.isFinite(timing.reminderAtMs))
    .sort((a, b) => a.timing.showStartMs - b.timing.showStartMs);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div
      className="modal-scrim"
      role="dialog"
      aria-modal="true"
      aria-label="Alerts and showtime reminders"
      onClick={onClose}
    >
      <div
        className="legal-modal-card user-profile-card notifications-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="legal-modal-header">
          <div className="legal-modal-title-wrap">
            <div className="legal-icon-box" aria-hidden="true">
              <Bell size={20} />
            </div>
            <div>
              <h2 className="legal-modal-title">
                Notifications &amp; Show Reminders
              </h2>
              <p className="legal-modal-subtitle">
                Instant ticket confirmations &amp; 1-hour-before alerts (App + Email)
              </p>
            </div>
          </div>
          <button
            type="button"
            className="btn-close"
            onClick={onClose}
            aria-label="Close notifications"
          >
            <X size={18} />
          </button>
        </header>

        <div className="legal-modal-body user-profile-body">

        {browserPermission === 'default' && onEnableBrowserAlerts && (
          <div className="notifications-permission-banner">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <BellRing size={16} color="#e8b54d" />
              <span style={{ fontSize: '12px', color: '#e2e8f0' }}>
                Turn on device alerts so your 1-hour showtime reminder pops up on screen even in another tab.
              </span>
            </div>
            <button
              type="button"
              className="btn-primary"
              onClick={onEnableBrowserAlerts}
              style={{ padding: '6px 12px', fontSize: '11.5px', borderRadius: '8px', flexShrink: 0 }}
            >
              Enable Alerts
            </button>
          </div>
        )}

        {upcomingSchedules.length > 0 && (
          <div className="notifications-upcoming-box">
            <div className="notifications-section-label">
              <Clock size={12} />
              <span>Scheduled 1-Hour Reminders ({upcomingSchedules.length})</span>
            </div>
            <div className="notifications-upcoming-list">
              {upcomingSchedules.slice(0, 4).map(({ booking, timing }) => (
                <div key={booking.booking_code} className="notifications-upcoming-row">
                  <div>
                    <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#f8fafc' }}>
                      {booking.movie_title}
                    </div>
                    <div style={{ fontSize: '11px', color: '#94a3b8' }}>
                      {booking.show_label} • {booking.theater_name}
                    </div>
                  </div>
                  <span className="notifications-reminder-chip">
                    {timing.isWithinOneHour
                      ? 'Starting soon!'
                      : `Alert at ${formatReminderClockIst(timing.reminderAtMs)}`}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="notifications-list-bar">
          <span className="notifications-section-label" style={{ margin: 0 }}>
            Recent Updates ({notifications.length})
          </span>
          {unreadCount > 0 && onMarkAllRead && (
            <button
              type="button"
              className="bms-filter-clear-btn"
              onClick={onMarkAllRead}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
            >
              <CheckCheck size={13} />
              <span>Mark all read</span>
            </button>
          )}
        </div>

        <div className="notifications-list">
          {notifications.length === 0 ? (
            <div className="notifications-empty">
              <Bell size={26} color="#64748b" />
              <p style={{ margin: '6px 0 0', fontSize: '13px', color: '#94a3b8' }}>
                No notifications yet. Book a movie ticket or event pass to get instant confirmations and a 1-hour-before show reminder here and in your email.
              </p>
            </div>
          ) : (
            notifications.map((item) => (
              <div
                key={item.id}
                className={`notification-item ${item.read ? 'is-read' : 'is-unread'} ${item.type === 'showtime_reminder' ? 'is-reminder' : ''}`}
              >
                <div className="notification-item__main">
                  <div className="notification-item__title-row">
                    <span className="notification-item__title">{item.title}</span>
                    {!item.read && <span className="notification-unread-dot" aria-label="Unread" />}
                  </div>
                  <p className="notification-item__msg">{item.message}</p>
                  <div className="notification-item__actions">
                    {onOpenMyTickets && (
                      <button
                        type="button"
                        className="btn-outline"
                        onClick={() => {
                          onClose?.();
                          onOpenMyTickets();
                        }}
                        style={{ padding: '4px 10px', fontSize: '11px', borderRadius: '6px' }}
                      >
                        <Ticket size={12} />
                        <span>View Ticket</span>
                      </button>
                    )}
                    {onDismissNotification && (
                      <button
                        type="button"
                        className="btn-outline"
                        onClick={() => onDismissNotification(item.id)}
                        style={{ padding: '4px 8px', fontSize: '11px', borderRadius: '6px', color: '#94a3b8' }}
                        aria-label={`Dismiss ${item.title}`}
                      >
                        <Trash2 size={11} />
                        <span>Dismiss</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
        </div>
      </div>
    </div>
  );
}
