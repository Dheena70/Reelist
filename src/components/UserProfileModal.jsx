import React, { useState, useEffect } from 'react';
import {
  X,
  User,
  ShieldCheck,
  Download,
  Upload,
  Trash2,
  LogOut,
  Bookmark,
  CheckCircle2,
  AlertTriangle,
  AtSign,
  Edit2,
} from 'lucide-react';
import { analytics } from '../api/analytics.js';
import { getSupabase } from '../lib/supabase.js';
import {
  getWatchlist,
  exportUserDataFromDB,
  importUserDataToDB,
  clearLegacyLocalUserData,
} from '../api/userData.js';
import {
  getMyProfile,
  upsertMyProfile,
  isValidUsername,
  sanitizeUsername,
} from '../api/profiles.js';
import {
  getUserLists,
  createList,
  deleteList,
} from '../api/lists.js';
import {
  ListPlus,
  Lock,
  Globe,
  List as ListIcon,
  ChevronRight,
  Ticket,
} from 'lucide-react';
import { getMyReservations, cancelReservation } from '../api/bookings.js';
import { cancelScheduledReminderEmail } from '../api/notifications.js';
import {
  popReminderEmailId,
  removeBookingNotifications,
} from '../utils/ticketNotifications.js';
import { downloadTicketImage, getReservationDisplayInfo } from '../utils/ticketCanvas.js';
import ListDetailModal from './ListDetailModal.jsx';

export default function UserProfileModal({ currentUser, onClose, onLogout, onSelectMovie }) {
  const [watchlistCount, setWatchlistCount] = useState(0);
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteConfirmationText, setDeleteConfirmationText] = useState('');

  // Profile states
  const [profile, setProfile] = useState(null);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [usernameInput, setUsernameInput] = useState('');
  const [bioInput, setBioInput] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState('');

  // Custom Lists states
  const [userLists, setUserLists] = useState([]);
  const [showCreateList, setShowCreateList] = useState(false);
  const [newListTitle, setNewListTitle] = useState('');
  const [newListDesc, setNewListDesc] = useState('');
  const [newListPrivate, setNewListPrivate] = useState(false);
  const [listCreating, setListCreating] = useState(false);
  const [listError, setListError] = useState('');
  const [activeListId, setActiveListId] = useState(null);
  const [reservations, setReservations] = useState([]);
  const [confirmCancelId, setConfirmCancelId] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);
  const [ticketFeedback, setTicketFeedback] = useState(null); // { type: 'success' | 'error', text: string }

  useEffect(() => {
    let mounted = true;
    getWatchlist().then(({ data }) => {
      if (mounted && Array.isArray(data)) {
        setWatchlistCount(data.length);
      }
    });
    getMyProfile().then(({ data }) => {
      if (mounted && data) {
        setProfile(data);
        setUsernameInput(data.username || '');
        setBioInput(data.bio || '');
      }
    });
    getUserLists().then(({ data }) => {
      if (mounted && Array.isArray(data)) {
        setUserLists(data);
      }
    });
    getMyReservations().then(({ data }) => {
      if (mounted && Array.isArray(data)) {
        setReservations(data);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const handleCreateList = async (e) => {
    e.preventDefault();
    setListError('');
    if (!newListTitle.trim()) {
      setListError('List title is required.');
      return;
    }
    setListCreating(true);
    const { data, error } = await createList({
      title: newListTitle.trim(),
      description: newListDesc.trim(),
      isPrivate: newListPrivate,
    });
    setListCreating(false);
    if (error) {
      setListError(error);
    } else {
      setUserLists((prev) => [data, ...prev]);
      setShowCreateList(false);
      setNewListTitle('');
      setNewListDesc('');
      setNewListPrivate(false);
      setFeedbackMsg('Custom list created successfully!');
      setTimeout(() => setFeedbackMsg(''), 4000);
    }
  };

  const handleDeleteList = async (listId) => {
    if (!window.confirm('Are you sure you want to delete this list?')) return;
    const { success, error } = await deleteList(listId);
    if (success) {
      setUserLists((prev) => prev.filter((l) => l.id !== listId));
      setFeedbackMsg('List deleted.');
      setTimeout(() => setFeedbackMsg(''), 3000);
    } else {
      setFeedbackMsg(error || 'Failed to delete list.');
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileError('');
    setProfileSaving(true);
    const clean = sanitizeUsername(usernameInput);
    if (!isValidUsername(clean)) {
      setProfileError('Username must be 3-20 characters: letters, numbers, and underscores only.');
      setProfileSaving(false);
      return;
    }
    const { data, error } = await upsertMyProfile({
      username: clean,
      bio: bioInput.trim(),
    });
    setProfileSaving(false);
    if (error) {
      setProfileError(error);
    } else {
      setProfile(data);
      setIsEditingProfile(false);
      setFeedbackMsg('Profile updated successfully!');
      setTimeout(() => setFeedbackMsg(''), 4000);
    }
  };

  const handleExportBackup = async () => {
    try {
      const { data, error } = await exportUserDataFromDB();
      if (error || !data) throw new Error(error || 'Could not generate backup data.');

      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `reelist-backup-${currentUser?.email || currentUser?.id || 'user'}-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setFeedbackMsg('Database backup downloaded successfully!');
      setTimeout(() => setFeedbackMsg(''), 4000);
    } catch (err) {
      setFeedbackMsg(`Export failed: ${err.message}`);
    }
  };

  const handleImportBackup = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const parsed = JSON.parse(event.target?.result);
        const res = await importUserDataToDB(parsed);
        if (res.success) {
          const totalImported = (res.counts.watchlist || 0) + (res.counts.ratings || 0) + (res.counts.reactions || 0);
          setWatchlistCount((prev) => prev + (res.counts.watchlist || 0));
          setFeedbackMsg(`Data restored successfully! Imported ${totalImported} records into your account.`);
          setTimeout(() => setFeedbackMsg(''), 4000);
        } else {
          setFeedbackMsg(res.error || 'Failed to restore backup.');
        }
      } catch {
        setFeedbackMsg('Invalid JSON file format. Please upload a valid Reelist backup file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmationText !== 'DELETE') return;
    setIsDeleting(true);
    setFeedbackMsg('');

    try {
      const supabase = await getSupabase();
      if (!supabase) throw new Error('Database connection unavailable.');
      const { error } = await supabase.functions.invoke('delete-account');
      if (error) {
        throw new Error(error.message || 'Failed to delete account');
      }

      clearLegacyLocalUserData();
      await analytics.logout();
      if (onLogout) onLogout();
      if (onClose) onClose();
    } catch (err) {
      setIsDeleting(false);
      setFeedbackMsg(`Account deletion error: ${err.message}`);
    }
  };

  return (
    <div
      className="modal-scrim"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="user-profile-title"
    >
      <div
        className="legal-modal-card user-profile-card"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="legal-modal-header">
          <div className="legal-modal-title-wrap">
            <div className="legal-icon-box" aria-hidden="true">
              <User size={20} />
            </div>
            <div>
              <h2 id="user-profile-title" className="legal-modal-title">
                Account &amp; Security
              </h2>
              <p className="legal-modal-subtitle">Manage your profile, backups, and privacy</p>
            </div>
          </div>
          <button
            type="button"
            className="btn-close"
            onClick={onClose}
            aria-label="Close profile modal"
          >
            <X size={18} />
          </button>
        </header>

        <div className="legal-modal-body user-profile-body">
          {feedbackMsg && (
            <div className="user-profile__alert" role="status">
              <CheckCircle2 size={16} />
              <span>{feedbackMsg}</span>
            </div>
          )}

          {/* User Identity Card */}
          <section className="user-profile__card">
            <div className="user-profile__avatar">
              <span>{(currentUser?.name || currentUser?.email || 'U').charAt(0).toUpperCase()}</span>
            </div>
            <div className="user-profile__info">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                <h3 className="user-profile__name">{currentUser?.name || 'Reelist Member'}</h3>
                {!isEditingProfile && (
                  <button
                    type="button"
                    className="btn-outline"
                    onClick={() => setIsEditingProfile(true)}
                    style={{ padding: '4px 10px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                    title="Edit profile & username"
                  >
                    <Edit2 size={12} />
                    <span>{profile?.username ? 'Edit Username' : 'Set Username'}</span>
                  </button>
                )}
              </div>
              <p className="user-profile__email">{currentUser?.email}</p>
              
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: '4px 0 8px' }}>
                <span style={{ fontSize: '13px', color: '#f5c518', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                  <AtSign size={13} />
                  <span>{profile?.username ? profile.username : 'username_not_set'}</span>
                </span>
                {profile?.bio && (
                  <span style={{ fontSize: '12px', color: 'var(--text-secondary)', fontStyle: 'italic' }}>
                    • &ldquo;{profile.bio}&rdquo;
                  </span>
                )}
              </div>

              <div className="user-profile__badges">
                <span className="badge badge--verified" title="Signed-in account verified">
                  <ShieldCheck size={13} />
                  <span>Verified Member</span>
                </span>
                <span className="badge badge--rls" title="Your saved data is private to your account">
                  <span>Private Account Data</span>
                </span>
              </div>
            </div>
          </section>

          {/* Edit Profile Form */}
          {isEditingProfile && (
            <form onSubmit={handleSaveProfile} className="user-profile__section" style={{ background: 'rgba(245, 197, 24, 0.05)', border: '1px solid rgba(245, 197, 24, 0.25)', borderRadius: '8px', padding: '14px' }}>
              <h4 className="user-profile__section-title" style={{ color: '#f5c518', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <AtSign size={16} />
                <span>Choose Public Username</span>
              </h4>
              <p className="user-profile__section-desc" style={{ marginBottom: '10px' }}>
                Your username is displayed on your movie reviews, helpful votes, and shared custom lists. 3-20 characters (letters, numbers, underscores).
              </p>

              {profileError && (
                <div style={{ background: 'rgba(239, 68, 68, 0.15)', border: '1px solid rgba(239, 68, 68, 0.4)', color: '#f87171', padding: '6px 10px', borderRadius: '6px', fontSize: '12px', marginBottom: '10px' }}>
                  {profileError}
                </div>
              )}

              <div style={{ marginBottom: '10px' }}>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: '600', marginBottom: '4px', color: '#cbd5e1' }}>
                  Username
                </label>
                <div style={{ position: 'relative' }}>
                  <span style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#64748b', fontSize: '13px' }}>@</span>
                  <input
                    type="text"
                    value={usernameInput}
                    onChange={(e) => setUsernameInput(e.target.value)}
                    placeholder="e.g. cinema_lover"
                    maxLength={20}
                    style={{
                      width: '100%',
                      padding: '8px 12px 8px 28px',
                      borderRadius: '6px',
                      border: '1px solid #475569',
                      background: '#0f172a',
                      color: '#f8fafc',
                      fontSize: '13px',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
              </div>

              <div style={{ marginBottom: '12px' }}>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: '600', marginBottom: '4px', color: '#cbd5e1' }}>
                  Bio (Optional)
                </label>
                <input
                  type="text"
                  value={bioInput}
                  onChange={(e) => setBioInput(e.target.value)}
                  placeholder="e.g. Kollywood enthusiast & Nolan admirer"
                  maxLength={160}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    borderRadius: '6px',
                    border: '1px solid #475569',
                    background: '#0f172a',
                    color: '#f8fafc',
                    fontSize: '13px',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    setIsEditingProfile(false);
                    setProfileError('');
                    setUsernameInput(profile?.username || '');
                    setBioInput(profile?.bio || '');
                  }}
                  disabled={profileSaving}
                  style={{ padding: '6px 14px', fontSize: '12px' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={profileSaving}
                  style={{ padding: '6px 14px', fontSize: '12px' }}
                >
                  {profileSaving ? 'Saving...' : 'Save Handle'}
                </button>
              </div>
            </form>
          )}

          {/* Data & Watchlist Metrics */}
          <section className="user-profile__stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
            <div className="user-profile__stat-card">
              <div className="user-profile__stat-icon">
                <Bookmark size={18} />
              </div>
              <div>
                <span className="user-profile__stat-val">{watchlistCount}</span>
                <span className="user-profile__stat-lbl">Titles in Watchlist</span>
              </div>
            </div>

            <div className="user-profile__stat-card">
              <div className="user-profile__stat-icon" style={{ background: 'rgba(59, 130, 246, 0.12)', color: '#60a5fa' }}>
                <ListIcon size={18} />
              </div>
              <div>
                <span className="user-profile__stat-val">{userLists.length}</span>
                <span className="user-profile__stat-lbl">Custom Collections</span>
              </div>
            </div>
          </section>

          {/* Custom Lists Manager */}
          <section className="user-profile__section">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <div>
                <h4 className="user-profile__section-title" style={{ margin: 0 }}>My Custom Lists</h4>
                <p className="user-profile__section-desc" style={{ margin: '2px 0 0' }}>
                  Create themed movie collections (e.g. &ldquo;Best Interval Bangs&rdquo;, &ldquo;Sci-Fi Masterpieces&rdquo;).
                </p>
              </div>
              {!showCreateList && (
                <button
                  type="button"
                  className="btn-outline"
                  onClick={() => setShowCreateList(true)}
                  style={{ padding: '4px 10px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}
                >
                  <ListPlus size={13} />
                  <span>New List</span>
                </button>
              )}
            </div>

            {/* Create List Form */}
            {showCreateList && (
              <form onSubmit={handleCreateList} style={{ background: 'rgba(255, 255, 255, 0.03)', border: '1px solid rgba(255, 255, 255, 0.1)', borderRadius: '8px', padding: '12px', margin: '10px 0 14px' }}>
                <h5 style={{ margin: '0 0 8px', fontSize: '13px', fontWeight: 700, color: '#f5c518' }}>Create New List</h5>

                {listError && (
                  <div style={{ background: 'rgba(239, 68, 68, 0.15)', color: '#f87171', padding: '6px 10px', borderRadius: '6px', fontSize: '12px', marginBottom: '8px' }}>
                    {listError}
                  </div>
                )}

                <div style={{ marginBottom: '8px' }}>
                  <input
                    type="text"
                    value={newListTitle}
                    onChange={(e) => setNewListTitle(e.target.value)}
                    placeholder="List Title (e.g. Kamal Haasan Classics)"
                    maxLength={100}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      borderRadius: '6px',
                      border: '1px solid #475569',
                      background: '#0f172a',
                      color: '#ffffff',
                      fontSize: '13px',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>

                <div style={{ marginBottom: '10px' }}>
                  <input
                    type="text"
                    value={newListDesc}
                    onChange={(e) => setNewListDesc(e.target.value)}
                    placeholder="Description (optional)"
                    maxLength={250}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      borderRadius: '6px',
                      border: '1px solid #475569',
                      background: '#0f172a',
                      color: '#ffffff',
                      fontSize: '13px',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#cbd5e1', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={newListPrivate}
                      onChange={(e) => setNewListPrivate(e.target.checked)}
                      style={{ cursor: 'pointer' }}
                    />
                    {newListPrivate ? <Lock size={12} color="#f87171" /> : <Globe size={12} color="#34d399" />}
                    <span>{newListPrivate ? 'Private list (Only visible to you)' : 'Public list (Discoverable by cinephiles)'}</span>
                  </label>

                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => {
                        setShowCreateList(false);
                        setListError('');
                      }}
                      disabled={listCreating}
                      style={{ padding: '5px 12px', fontSize: '12px' }}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="btn-primary"
                      disabled={listCreating}
                      style={{ padding: '5px 14px', fontSize: '12px', fontWeight: 700 }}
                    >
                      {listCreating ? 'Creating...' : 'Create List'}
                    </button>
                  </div>
                </div>
              </form>
            )}

            {/* Existing Lists */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '10px' }}>
              {userLists.length === 0 ? (
                <div style={{ padding: '12px', textAlign: 'center', background: 'rgba(255, 255, 255, 0.02)', borderRadius: '6px', border: '1px dashed rgba(255, 255, 255, 0.08)', fontSize: '12px', color: '#94a3b8' }}>
                  No custom lists created yet. Click &ldquo;New List&rdquo; to build your first collection.
                </div>
              ) : (
                userLists.map((lst) => (
                  <div
                    key={lst.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '10px 12px',
                      background: 'rgba(255, 255, 255, 0.02)',
                      border: '1px solid rgba(255, 255, 255, 0.06)',
                      borderRadius: '8px',
                    }}
                  >
                    <div
                      onClick={() => setActiveListId(lst.id)}
                      style={{ cursor: 'pointer', flex: 1, paddingRight: '12px' }}
                      title="Open collection details"
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ fontSize: '13px', fontWeight: 700, color: '#f8fafc' }}>{lst.title}</span>
                        {lst.is_private ? (
                          <span style={{ fontSize: '10px', background: 'rgba(239, 68, 68, 0.15)', color: '#f87171', padding: '1px 5px', borderRadius: '4px', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                            <Lock size={10} />
                            <span>Private</span>
                          </span>
                        ) : (
                          <span style={{ fontSize: '10px', background: 'rgba(16, 185, 129, 0.15)', color: '#34d399', padding: '1px 5px', borderRadius: '4px', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                            <Globe size={10} />
                            <span>Public</span>
                          </span>
                        )}
                        <ChevronRight size={13} color="#64748b" />
                      </div>
                      {lst.description && (
                        <p style={{ margin: '2px 0 0', fontSize: '11px', color: '#94a3b8' }}>{lst.description}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteList(lst.id)}
                      title="Delete list"
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: '#64748b',
                        cursor: 'pointer',
                        padding: '4px',
                      }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* My Tickets & Seat Reservations */}
          <section className="user-profile__section">
            <h4 className="user-profile__section-title">
              <Ticket size={15} style={{ display: 'inline', verticalAlign: '-2px', marginRight: '6px', color: '#e8b54d' }} />
              My Tickets &amp; Seat Reservations ({reservations.filter((r) => r.status === 'reserved').length} Active)
            </h4>
            <p className="user-profile__section-desc">
              Retrieve your M-Ticket passes, save PNGs, or cancel anytime to release your reserved seats immediately (₹0 charged online).
            </p>
            {ticketFeedback && (
              <div
                role="status"
                style={{
                  marginTop: '6px',
                  marginBottom: '8px',
                  padding: '8px 10px',
                  borderRadius: '6px',
                  fontSize: '12px',
                  fontWeight: 600,
                  background:
                    ticketFeedback.type === 'error'
                      ? 'rgba(224, 90, 79, 0.14)'
                      : 'rgba(16, 185, 129, 0.14)',
                  border:
                    ticketFeedback.type === 'error'
                      ? '1px solid rgba(224, 90, 79, 0.35)'
                      : '1px solid rgba(16, 185, 129, 0.35)',
                  color: ticketFeedback.type === 'error' ? '#fca5a5' : '#6ee7b7',
                }}
              >
                {ticketFeedback.text}
              </div>
            )}
            {reservations.length === 0 ? (
              <div style={{ padding: '12px', textAlign: 'center', background: 'rgba(255, 255, 255, 0.02)', borderRadius: '6px', border: '1px dashed rgba(255, 255, 255, 0.08)', fontSize: '12px', color: '#94a3b8' }}>
                No tickets or seat holds reserved yet. Open any movie and click &ldquo;Showtimes &amp; Seats&rdquo; to book.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '8px' }}>
                {reservations.map((resItem) => {
                  const isReserved = resItem.status === 'reserved';
                  const isConfirming = confirmCancelId === resItem.id;
                  const isBusy = cancellingId === resItem.id;
                  const ticketDisplay = getReservationDisplayInfo(resItem);
                  return (
                  <div
                    key={resItem.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '10px',
                      padding: '10px 12px',
                      background: 'rgba(255, 255, 255, 0.02)',
                      border: '1px solid rgba(255, 255, 255, 0.08)',
                      borderRadius: '8px',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '13px', fontWeight: 700, color: '#f8fafc' }}>{resItem.movie_title}</span>
                        <span style={{ fontSize: '10px', fontFamily: 'monospace', background: 'rgba(232,181,77,0.16)', color: '#e8b54d', padding: '1px 6px', borderRadius: '4px', fontWeight: 700 }}>
                          {resItem.booking_code}
                        </span>
                        <span style={{ fontSize: '10px', padding: '1px 6px', borderRadius: '4px', fontWeight: 700, background: isReserved ? 'rgba(16,185,129,0.16)' : 'rgba(148,163,184,0.16)', color: isReserved ? '#34d399' : '#94a3b8' }}>
                          {isReserved ? (ticketDisplay.isEventPass ? 'EVENT PASS' : 'ACTIVE') : 'CANCELLED'}
                        </span>
                      </div>
                      <div style={{ fontSize: '11.5px', color: '#94a3b8', marginTop: '3px' }}>
                        {resItem.theater_name} ({resItem.city_name}) • {resItem.show_label}
                      </div>
                      <div style={{ fontSize: '11.5px', color: '#cbd5e1', marginTop: '2px' }}>
                        {ticketDisplay.fieldLabel}: <strong style={{ color: '#e8b54d' }}>{ticketDisplay.valueText}</strong> • Total: ₹{resItem.total_inr} {!isReserved ? ticketDisplay.releasedSuffix : ''}
                      </div>
                    </div>

                    {isReserved && (
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                        <button
                          type="button"
                          className="btn-outline"
                          onClick={() => downloadTicketImage(resItem)}
                          style={{ padding: '4px 10px', fontSize: '11.5px', borderRadius: '6px', cursor: 'pointer' }}
                        >
                          Save PNG
                        </button>
                        {!isConfirming ? (
                          <button
                            type="button"
                            className="btn-secondary"
                            onClick={() => {
                              setTicketFeedback(null);
                              setConfirmCancelId(resItem.id);
                            }}
                            style={{ padding: '4px 10px', fontSize: '11.5px', color: '#fca5a5', borderColor: 'rgba(224, 90, 79, 0.35)' }}
                          >
                            Cancel Ticket
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              className="btn-danger-confirm"
                              disabled={isBusy}
                              onClick={async () => {
                                setCancellingId(resItem.id);
                                setTicketFeedback(null);
                                const { success, error } = await cancelReservation(resItem.id);
                                setCancellingId(null);
                                if (success) {
                                  setConfirmCancelId(null);
                                  setReservations((prev) =>
                                    prev.map((item) => (item.id === resItem.id ? { ...item, status: 'cancelled' } : item))
                                  );
                                  if (currentUser?.id && resItem.booking_code) {
                                    removeBookingNotifications(currentUser.id, resItem.booking_code);
                                    const remId = popReminderEmailId(currentUser.id, resItem.booking_code);
                                    if (remId) cancelScheduledReminderEmail(remId);
                                  }
                                  setTicketFeedback({
                                    type: 'success',
                                    text: ticketDisplay.isEventPass
                                      ? `Event pass ${resItem.booking_code} cancelled — ${ticketDisplay.valueText} released.`
                                      : `Ticket ${resItem.booking_code} cancelled & seat(s) ${(resItem.seat_ids || []).join(', ')} released.`,
                                  });
                                } else {
                                  setTicketFeedback({
                                    type: 'error',
                                    text: error || 'Failed to cancel ticket. Try again.',
                                  });
                                }
                              }}
                              style={{ padding: '4px 10px', fontSize: '11.5px' }}
                            >
                              {isBusy ? 'Cancelling...' : 'Confirm Cancel'}
                            </button>
                            <button
                              type="button"
                              className="btn-secondary"
                              disabled={isBusy}
                              onClick={() => setConfirmCancelId(null)}
                              style={{ padding: '4px 9px', fontSize: '11.5px' }}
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
          </section>

          {/* Data Backup & Restore */}
          <section className="user-profile__section">
            <h4 className="user-profile__section-title">Data Backup & Restore</h4>
            <p className="user-profile__section-desc">
              Your watchlist, reviews, and preferences are synchronized to your account in Supabase with RLS isolation. You can export a JSON backup or restore a previous backup anytime.
            </p>
            <div className="user-profile__btn-row">
              <button
                type="button"
                className="btn-outline user-profile__action-btn"
                onClick={handleExportBackup}
                title="Download JSON backup of your watchlist and reactions"
              >
                <Download size={15} />
                <span>Download Backup (JSON)</span>
              </button>

              <label className="btn-outline user-profile__action-btn user-profile__file-label">
                <Upload size={15} />
                <span>Restore Backup (JSON)</span>
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleImportBackup}
                  style={{ display: 'none' }}
                />
              </label>
            </div>
          </section>

          {/* Delete Account & Danger Zone */}
          <section className="user-profile__section user-profile__section--danger">
            <h4 className="user-profile__section-title">Account Deletion & Data Purge</h4>
            <p className="user-profile__section-desc">
              Under Indian DPDP and GDPR compliance, you have the right to permanently erase your profile credentials, personal watchlist, and session keys from this device.
            </p>

            {!confirmDelete ? (
              <button
                type="button"
                className="btn-danger user-profile__delete-btn"
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 size={15} />
                <span>Delete Account &amp; Purge Data</span>
              </button>
            ) : (
              <div className="user-profile__delete-confirm">
                <div className="user-profile__delete-warning">
                  <AlertTriangle size={16} />
                  <span>This will permanently delete your account, watchlist, ratings, and reactions from Supabase.</span>
                </div>
                <p style={{ fontSize: '12px', color: '#64748b', margin: '8px 0 4px' }}>
                  Please type <strong>DELETE</strong> to confirm permanent deletion:
                </p>
                <input
                  type="text"
                  className="user-profile__delete-input"
                  placeholder="Type DELETE"
                  value={deleteConfirmationText}
                  onChange={(e) => setDeleteConfirmationText(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    marginBottom: '10px',
                    fontSize: '13px',
                    boxSizing: 'border-box',
                    background: '#ffffff',
                    color: '#0f172a',
                  }}
                />
                <div className="user-profile__delete-actions">
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => {
                      setConfirmDelete(false);
                      setDeleteConfirmationText('');
                    }}
                    disabled={isDeleting}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="btn-danger-confirm"
                    onClick={handleDeleteAccount}
                    disabled={isDeleting || deleteConfirmationText !== 'DELETE'}
                  >
                    {isDeleting ? 'Deleting...' : 'Permanently Delete Account'}
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>

        <footer className="legal-modal-footer">
          <button
            type="button"
            className="btn-outline user-profile__logout-btn"
            onClick={() => {
              if (onLogout) onLogout();
              if (onClose) onClose();
            }}
          >
            <LogOut size={15} />
            <span>Sign Out</span>
          </button>
          <button type="button" className="btn-primary" onClick={onClose}>
            Done
          </button>
        </footer>
      </div>

      {activeListId && (
        <ListDetailModal
          listId={activeListId}
          currentUserId={currentUser?.id}
          onClose={() => setActiveListId(null)}
          onSelectMovie={onSelectMovie}
        />
      )}
    </div>
  );
}
