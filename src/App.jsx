import { useEffect, useMemo, useState, useRef, useCallback, Suspense } from 'react';
import {
  DoorOpen,
  Film,
  Tv,
  Globe,
  Ticket,
  Sparkles,
  Search,
  Mail,
  Calendar,
  Star,
  Smartphone,
  MapPin,
  ChevronDown,
  SlidersHorizontal,
  Bell,
  X,
} from 'lucide-react';
import { tmdb, getLanguageLabel } from './api/tmdb.js';
import {
  MOVIE_LANGUAGE_CHIPS,
  filterMoviesBySelections,
  getSelectedFormatDimension,
  getLanguageChipLabel,
} from './data/movieFilters.js';
import { analytics } from './api/analytics.js';
import { hasPersistedSession, getSupabase } from './lib/supabase.js';
import { updatePageMeta } from './utils/meta.js';
import { lazyWithRetry } from './utils/lazyWithRetry.js';
import { parseAppRoute } from './utils/cityRoutes.js';
import { consumeLoginIntro, clearLoginIntroPlayed } from './utils/introPlayback.js';
import {
  INDIAN_STATES,
  getStateForCity,
  getSavedCity,
  saveCity,
  clearSavedCity,
  getCityDetails,
} from './data/theaters.js';
import SearchBar from './components/SearchBar.jsx';
import MovieGrid from './components/MovieGrid.jsx';
import MonsterAuth from './components/MonsterAuth.jsx';
import SearchSpotlight from './components/SearchSpotlight.jsx';
import ArtistSpotlight from './components/ArtistSpotlight.jsx';
import Footer from './components/Footer.jsx';
import CookieBanner from './components/CookieBanner.jsx';
import SpotlightCarousel from './components/SpotlightCarousel.jsx';
import MovieFiltersSidebar from './components/MovieFiltersSidebar.jsx';
import HomeShowcaseSections from './components/HomeShowcaseSections.jsx';
import {
  clearLegacyLocalUserData,
  addToWatchlist,
  setRating,
  toggleReaction,
  getReelistTopRated,
} from './api/userData.js';
import { getMyReservations } from './api/bookings.js';
import {
  dispatchBrowserNotification,
  getBrowserNotificationPermission,
  requestBrowserNotificationPermission,
} from './api/notifications.js';
import {
  loadUserNotifications,
  syncDueShowtimeReminders,
  markAllNotificationsRead,
  dismissUserNotification,
} from './utils/ticketNotifications.js';

const MovieModal = lazyWithRetry(() => import('./components/MovieModal.jsx'));
const ShowtimesModal = lazyWithRetry(() => import('./components/ShowtimesModal.jsx'));
const TheaterScreen = lazyWithRetry(() => import('./components/TheaterScreen.jsx'));
const NotFound = lazyWithRetry(() => import('./components/NotFound.jsx'));
const PrivacyPolicyModal = lazyWithRetry(() => import('./components/PrivacyPolicyModal.jsx'));
const TermsModal = lazyWithRetry(() => import('./components/TermsModal.jsx'));
const ContactModal = lazyWithRetry(() => import('./components/ContactModal.jsx'));
const ThankYouModal = lazyWithRetry(() => import('./components/ThankYouModal.jsx'));
const UserProfileModal = lazyWithRetry(() => import('./components/UserProfileModal.jsx'));
const MyTicketsModal = lazyWithRetry(() => import('./components/MyTicketsModal.jsx'));
const EventsSection = lazyWithRetry(() => import('./components/EventsSection.jsx'));
const DistrictTheatersBoard = lazyWithRetry(() => import('./components/DistrictTheatersBoard.jsx'));
const PublicProfileModal = lazyWithRetry(() => import('./components/PublicProfileModal.jsx'));
const CityPickerModal = lazyWithRetry(() => import('./components/CityPickerModal.jsx'));
const NotificationsModal = lazyWithRetry(() => import('./components/NotificationsModal.jsx'));

function getUserInitials(user) {
  if (!user) return 'U';
  const name = (user.name || '').trim();
  const email = (user.email || '').trim();

  // If user has a customized name, use it; else parse email username
  const raw =
    name && name !== 'Administrator' && name !== 'Viewer' && name !== 'Guest Viewer'
      ? name
      : (email.includes('@') ? email.split('@')[0] : email);

  const parts = raw.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }

  // Single letter initial
  return (raw.charAt(0) || 'U').toUpperCase();
}

export default function App() {
  const [currentUser, setCurrentUser] = useState(() => analytics.getCurrentUser());
  const [authHydrating, setAuthHydrating] = useState(() => {
    if (analytics.getCurrentUser()) return false;
    if (typeof window !== 'undefined') {
      const h = window.location.hash || '';
      const s = window.location.search || '';
      if (h.includes('access_token=') || s.includes('code=')) return true;
    }
    return hasPersistedSession();
  });
  const [showCurtain, setShowCurtain] = useState(false);
  const introPlayedRef = useRef(false);
  const triggerIntroOnce = useCallback((userId) => {
    if (!userId || introPlayedRef.current) return;
    if (consumeLoginIntro(userId)) {
      introPlayedRef.current = true;
      setShowCurtain(true);
    }
  }, []);
  const [query, setQuery] = useState('');
  const [activeQuery, setActiveQuery] = useState('');
  const [matchedArtist, setMatchedArtist] = useState(null);
  const [similarArtists, setSimilarArtists] = useState([]);
  const [reloadTrigger, setReloadTrigger] = useState(0);
  const [activeSection, setActiveSection] = useState('trending'); // 'trending' | 'now_playing' | 'upcoming' | 'top_rated' | 'events'
  const [selectedCityId, setSelectedCityId] = useState(() => getSavedCity());
  const [selectedStateId, setSelectedStateId] = useState(() => {
    const initialCity = getSavedCity();
    return initialCity ? (getStateForCity(initialCity)?.id || '') : '';
  });
  const activeState = useMemo(
    () => INDIAN_STATES.find((s) => s.id === selectedStateId) || null,
    [selectedStateId]
  );
  const selectedCityDetails = useMemo(() => getCityDetails(selectedCityId), [selectedCityId]);
  const selectedCityShort = selectedCityDetails
    ? selectedCityDetails.name.replace(/\s*\([^)]*\)/, '')
    : '';
  const [topRatedSource, setTopRatedSource] = useState('tmdb'); // 'tmdb' | 'reelist'
  const [mediaType, setMediaType] = useState('movie'); // 'movie' | 'tv'
  const [catalogLanguage, setCatalogLanguage] = useState('all');
  const [catalogGenreIds, setCatalogGenreIds] = useState([]);
  const [catalogFormats, setCatalogFormats] = useState([]);
  const [mobileHomeFiltersOpen, setMobileHomeFiltersOpen] = useState(false);
  const [boardInitialMode, setBoardInitialMode] = useState('movies_grid');
  const [eventsFilterCategory, setEventsFilterCategory] = useState('all');
  const [eventsPreselectId, setEventsPreselectId] = useState(null);
  const [movies, setMovies] = useState([]);
  const [spotlightTrending, setSpotlightTrending] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [selectedMediaType, setSelectedMediaType] = useState('movie');
  const [showtimesMovie, setShowtimesMovie] = useState(null);
  const [showtimesPreselection, setShowtimesPreselection] = useState(null);
  const [show404Page, setShow404Page] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.location.pathname.includes('404') || window.location.hash.includes('404');
  });
  const [activeLegalModal, setActiveLegalModal] = useState(null); // 'privacy' | 'terms' | 'contact' | 'thank-you'
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showMyTicketsModal, setShowMyTicketsModal] = useState(false);
  const [showNotificationsModal, setShowNotificationsModal] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [activeReservations, setActiveReservations] = useState([]);
  const [reminderToast, setReminderToast] = useState(null);
  const [browserNotifPerm, setBrowserNotifPerm] = useState(() => getBrowserNotificationPermission());
  const [showCityPickerModal, setShowCityPickerModal] = useState(false);
  const [publicProfileUsername, setPublicProfileUsername] = useState(null);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [lastInquiry, setLastInquiry] = useState(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authModalReason, setAuthModalReason] = useState('');
  const [authModalError, setAuthModalError] = useState('');
  const [authInitialMode, setAuthInitialMode] = useState('login');
  const [pendingAction, setPendingAction] = useState(null);

  // Synchronize clean URL routes (/movies/:city, /events, /in-theatres, etc.) and hash navigation
  useEffect(() => {
    const syncRoute = () => {
      const parsed = parseAppRoute(window.location.pathname, window.location.hash);
      if (parsed.type === '404') {
        setShow404Page(true);
        return;
      }
      if (parsed.type === 'legal') {
        setActiveLegalModal(parsed.modal);
        return;
      }
      if (parsed.type === 'user') {
        setPublicProfileUsername(parsed.username);
        return;
      }
      setPublicProfileUsername(null);
      if (parsed.type === 'section') {
        setActiveSection(parsed.section);
        setMediaType('movie');
      } else if (parsed.type === 'city_movies') {
        setSelectedCityId(parsed.cityId);
        setSelectedStateId(getStateForCity(parsed.cityId)?.id || '');
        saveCity(parsed.cityId);
        setActiveSection('now_playing');
        setMediaType('movie');
      }
    };
    syncRoute();
    window.addEventListener('hashchange', syncRoute);
    window.addEventListener('popstate', syncRoute);
    return () => {
      window.removeEventListener('hashchange', syncRoute);
      window.removeEventListener('popstate', syncRoute);
    };
  }, []);

  const pushPathRoute = useCallback((nextPath) => {
    if (typeof window === 'undefined' || !window.history?.pushState) return;
    if (window.location.pathname !== nextPath || window.location.hash) {
      window.history.pushState(null, '', nextPath);
    }
  }, []);

  const handleSelectCityRoute = useCallback((cityId) => {
    setSelectedCityId(cityId);
    setBoardInitialMode('movies_grid');
    if (cityId) {
      setSelectedStateId(getStateForCity(cityId)?.id || '');
      saveCity(cityId);
      setActiveSection('now_playing');
      setMediaType('movie');
      pushPathRoute(`/movies/${cityId}`);
    } else {
      clearSavedCity();
      pushPathRoute('/in-theatres');
    }
    setShow404Page(false);
  }, [pushPathRoute]);

  // Capture PWA "Install App" prompt so Android & Desktop users can install Reelist in 1 tap
  useEffect(() => {
    const handleBeforeInstall = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    const handleInstalled = () => {
      setInstallPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  const handleInstallApp = useCallback(async () => {
    if (!installPrompt) return;
    try {
      await installPrompt.prompt();
      await installPrompt.userChoice;
    } catch {
      // Prompt dismissed
    } finally {
      setInstallPrompt(null);
    }
  }, [installPrompt]);

  const handleClosePublicProfile = useCallback(() => {
    setPublicProfileUsername(null);
    if (window.location.hash.startsWith('#/user/') || window.location.hash.startsWith('#user/')) {
      window.history.pushState(null, '', window.location.pathname + window.location.search);
    }
  }, []);

  // Synchronize dynamic meta tags and titles per view / modal
  useEffect(() => {
    if (show404Page) {
      updatePageMeta({
        title: '404 — Scene Not Found',
        description: 'The requested scene or page was cut from the marquee. Return to trending movies and now playing blockbusters.',
        path: '404',
      });
    } else if (publicProfileUsername) {
      updatePageMeta({
        title: `@${publicProfileUsername} — Reelist Cinephile Profile`,
        description: `Explore @${publicProfileUsername}'s cinema reviews, ratings, and curated movie lists on Reelist.`,
        path: `#/user/${publicProfileUsername}`,
      });
    } else if (activeLegalModal === 'privacy') {
      updatePageMeta({
        title: 'Privacy Policy',
        description: 'Learn how Reelist Entertainment protects your privacy, watchlist storage, and personal credentials.',
        path: 'privacy',
      });
    } else if (activeLegalModal === 'terms') {
      updatePageMeta({
        title: 'Terms and Conditions',
        description: 'Review Reelist service terms, intellectual property standards, ticketing notices, and TMDB attributions.',
        path: 'terms',
      });
    } else if (activeLegalModal === 'contact') {
      updatePageMeta({
        title: 'Contact Reelist Support',
        description: 'Get in touch with Reelist Support in Kallakurichi, Tamil Nadu for feedback, bug reports, title requests, or ticket assistance.',
        path: 'contact',
      });
    } else if (activeLegalModal === 'thank-you') {
      updatePageMeta({
        title: 'Thank You — Message Received',
        description: 'Thank you for reaching out to Reelist. Your message has been received for review.',
        path: 'thank-you',
      });
    } else if (selectedId) {
      const activeMovie = movies.find((m) => m.id === selectedId);
      const title = activeMovie?.title || 'Movie Details';
      const yearSuffix = activeMovie?.release_date ? ` (${activeMovie.release_date.slice(0, 4)})` : '';
      updatePageMeta({
        title: `${title}${yearSuffix} — Official 4K Trailer & Ratings`,
        description: `Watch the official trailer for ${title}${yearSuffix}, view cast, streaming OTT platforms, and cinema showtimes on Reelist.`,
        path: `movie/${selectedId}`,
      });
    } else if (activeQuery) {
      updatePageMeta({
        title: `Search: "${activeQuery}"`,
        description: `Explore search results for "${activeQuery}" across theatrical releases, cast, and artists on Reelist.`,
        path: `search?q=${encodeURIComponent(activeQuery)}`,
      });
    } else if (activeSection === 'events') {
      updatePageMeta({
        title: 'Live Events, Concerts, Comedy & Sports Tickets',
        description: 'Book passes for concerts, stand-up comedy, live sports & stage plays across Chennai, Bengaluru, Mumbai, Coimbatore, Madurai, Trichy & Salem.',
        path: '/events',
      });
    } else if (activeSection === 'stream') {
      updatePageMeta({
        title: 'Reelist Stream — Rent, Buy & Watch Movies Online',
        description: 'Discover digital OTT releases across Prime Video, Apple TV, Netflix, JioHotstar & YouTube with instant 4K trailers.',
        path: '/stream',
      });
    } else if (activeSection === 'now_playing') {
      const cityInfo = getCityDetails(selectedCityId);
      const cityShort = cityInfo ? cityInfo.name.replace(/\s*\([^)]*\)/, '') : 'India';
      updatePageMeta({
        title: cityInfo ? `Movies & Showtimes in ${cityShort}` : 'Movies & Showtimes Across India',
        description: `Browse Now Showing movies, 3D cinema seat views & ticket booking in ${cityShort} on Reelist.`,
        path: selectedCityId ? `/movies/${selectedCityId}` : '/in-theatres',
      });
    } else {
      updatePageMeta({
        title: 'Reelist — Movies, Series, OTT & Live Events in India',
        description: 'Discover trending movies, TV series, OTT streaming, live events, and book cinema tickets with 3D seat previews across India.',
        path: '/',
      });
    }
  }, [show404Page, activeLegalModal, selectedId, activeQuery, movies, publicProfileUsername, activeSection, selectedCityId]);

  const selectedLanguagesList = useMemo(() => {
    if (!catalogLanguage || catalogLanguage === 'all') return [];
    return String(catalogLanguage)
      .split('|')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
  }, [catalogLanguage]);

  const displayedCatalogMovies = useMemo(() => {
    if (mediaType !== 'movie') return movies;
    return filterMoviesBySelections(movies, {
      languages: selectedLanguagesList,
      genreIds: catalogGenreIds,
    });
  }, [movies, mediaType, selectedLanguagesList, catalogGenreIds]);

  const toggleCatalogLangChip = useCallback((code) => {
    const clean = String(code).toLowerCase();
    const next = selectedLanguagesList.includes(clean)
      ? selectedLanguagesList.filter((c) => c !== clean)
      : [...selectedLanguagesList, clean];
    setCatalogLanguage(next.length > 0 ? next.join('|') : 'all');
  }, [selectedLanguagesList]);

  const toggleCatalogGenreChip = useCallback((gid) => {
    setCatalogGenreIds((prev) =>
      prev.includes(gid) ? prev.filter((id) => id !== gid) : [...prev, gid]
    );
  }, []);

  const toggleCatalogFormatChip = useCallback((fid) => {
    setCatalogFormats((prev) =>
      prev.includes(fid) ? prev.filter((id) => id !== fid) : [...prev, fid]
    );
  }, []);

  const resetCatalogFilters = useCallback(() => {
    setCatalogLanguage('all');
    setCatalogGenreIds([]);
    setCatalogFormats([]);
  }, []);

  const homeBookingPrefs = useMemo(() => {
    const dim = getSelectedFormatDimension(catalogFormats);
    const lang = selectedLanguagesList.length === 1 ? getLanguageChipLabel(selectedLanguagesList[0]) : undefined;
    return { dimension: dim || undefined, language: lang };
  }, [catalogFormats, selectedLanguagesList]);

  const syncUserState = () => {
    const user = analytics.getCurrentUser();
    setCurrentUser(user);
  };

  const handleLogout = useCallback(() => {
    // Clear UI auth & protected views immediately so private grids never linger while sign-out completes
    setCurrentUser(null);
    setMovies([]);
    setShowProfileModal(false);
    setShowMyTicketsModal(false);
    setShowNotificationsModal(false);
    setNotifications([]);
    setActiveReservations([]);
    setReminderToast(null);
    setShowCityPickerModal(false);
    setSelectedId(null);
    setShowtimesMovie(null);
    setPublicProfileUsername(null);
    setQuery('');
    setActiveQuery('');
    setMatchedArtist(null);
    setSimilarArtists([]);
    setSelectedStateId('');
    setSelectedCityId('');
    clearSavedCity();
    setActiveSection('trending');
    setCatalogLanguage('all');
    setMediaType('movie');
    setShowCurtain(false);
    introPlayedRef.current = false;
    clearLoginIntroPlayed();
    pushPathRoute('/');
    analytics.logout().catch(() => {});
  }, [pushPathRoute]);

  // Listen for Supabase session changes and password recovery events
  useEffect(() => {
    let unsubscribe = () => {};

    // Only initialize / subscribe on mount if a persisted session, OAuth code, or recovery token might exist
    let safetyTimer = null;
    const hasOAuthCallback =
      typeof window !== 'undefined' &&
      ((window.location.hash || '').includes('access_token=') ||
        (window.location.search || '').includes('code='));

    if (typeof window !== 'undefined') {
      const searchParams = new URLSearchParams(window.location.search || '');
      const hashParams = new URLSearchParams((window.location.hash || '').replace(/^#/, ''));
      const oauthError = searchParams.get('error') || hashParams.get('error');
      const oauthErrorDesc = searchParams.get('error_description') || hashParams.get('error_description');
      if (oauthError || oauthErrorDesc) {
        setAuthHydrating(false);
        setAuthModalReason('Google sign-in verification did not complete');
        setAuthModalError(
          oauthError === 'access_denied'
            ? 'Google sign-in was cancelled before verification completed. Please try again.'
            : String(oauthErrorDesc || 'Could not complete Google sign-in. Please try again.')
        );
        setShowAuthModal(true);
        window.history.replaceState(null, '', window.location.pathname || '/');
      }
    }

    if (hasOAuthCallback || hasPersistedSession()) {
      let oauthPending = hasOAuthCallback;
      safetyTimer = setTimeout(() => setAuthHydrating(false), 2500);
      getSupabase().then((client) => {
        if (client) {
          client.auth.getSession().then(({ data }) => {
            if (data?.session?.user) {
              setCurrentUser(analytics.getCurrentUser() || {
                id: data.session.user.id,
                email: data.session.user.email,
                name: data.session.user.user_metadata?.name || data.session.user.user_metadata?.full_name || data.session.user.email?.split('@')[0] || 'Viewer',
                role: 'user',
              });
              if (oauthPending) {
                oauthPending = false;
                triggerIntroOnce(data.session.user.id);
                if (typeof window !== 'undefined' && window.history?.replaceState) {
                  window.history.replaceState(null, '', window.location.pathname || '/');
                }
              }
            }
          }).catch(() => {}).finally(() => {
            setAuthHydrating(false);
          });
        } else {
          setAuthHydrating(false);
        }
        unsubscribe = analytics.onAuthStateChange((event, _session, user) => {
          setCurrentUser(user);
          setAuthHydrating(false);
          if (oauthPending && event === 'SIGNED_IN' && user) {
            oauthPending = false;
            triggerIntroOnce(user.id);
            if (typeof window !== 'undefined' && window.history?.replaceState) {
              window.history.replaceState(null, '', window.location.pathname || '/');
            }
          }
          if (event === 'PASSWORD_RECOVERY') {
            setAuthInitialMode('recovery');
            setAuthModalReason('Password Recovery');
            setShowAuthModal(true);
          }
        });
      });
    }

    const user = analytics.getCurrentUser();
    if (user) {
      analytics.recordVisit();
      setAuthHydrating(false);
    }
    syncUserState();

      return () => {
      if (safetyTimer) clearTimeout(safetyTimer);
      if (unsubscribe) unsubscribe();
    };
  }, [triggerIntroOnce]);

  // When auth modal opens for guest, ensure Supabase client and auth listener are active
  useEffect(() => {
    if (showAuthModal) {
      getSupabase();
      const unsubscribe = analytics.onAuthStateChange((event, _session, user) => {
        if (user) {
          setCurrentUser(user);
        }
        if (event === 'PASSWORD_RECOVERY') {
          setAuthInitialMode('recovery');
          setAuthModalReason('Password Recovery');
        }
      });
      return () => {
        if (unsubscribe) unsubscribe();
      };
    }
  }, [showAuthModal]);

  // Smart auto-hiding navbar on scroll ("vanthu pora maari")
  const [navVisible, setNavVisible] = useState(true);
  const [isScrolled, setIsScrolled] = useState(false);
  const lastScrollY = useRef(0);

  useEffect(() => {
    let ticking = false;

    const handleScroll = () => {
      const currentScrollY = window.scrollY;

      if (!ticking) {
        window.requestAnimationFrame(() => {
          setIsScrolled(currentScrollY > 20);

          if (currentScrollY <= 60) {
            // Near top: always visible
            setNavVisible(true);
          } else if (currentScrollY > lastScrollY.current + 8) {
            // Scrolling down: hide header
            setNavVisible(false);
          } else if (currentScrollY < lastScrollY.current - 8) {
            // Scrolling up: show header
            setNavVisible(true);
          }

          lastScrollY.current = currentScrollY;
          ticking = false;
        });
        ticking = true;
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Live 1-hour-before showtime notification watcher + sync across app
  useEffect(() => {
    const userId = currentUser?.id;
    if (!userId) {
      setNotifications([]);
      setActiveReservations([]);
      return undefined;
    }

    let cancelled = false;
    const refreshNotifications = async () => {
      const localList = loadUserNotifications(userId);
      if (!cancelled) setNotifications(localList);

      const { data } = await getMyReservations();
      if (cancelled) return;
      const rows = Array.isArray(data) ? data : [];
      setActiveReservations(rows);

      const { newlyTriggered, notifications: synced } = syncDueShowtimeReminders(
        userId,
        rows,
        new Date()
      );
      if (!cancelled) {
        setNotifications(synced);
        if (newlyTriggered.length > 0) {
          const latest = newlyTriggered[0];
          setReminderToast(latest);
          dispatchBrowserNotification(latest.title, latest.message, latest.id);
        }
      }
    };

    refreshNotifications();
    const intervalId = setInterval(refreshNotifications, 30_000);
    const onUpdated = () => {
      refreshNotifications();
    };
    window.addEventListener('reelist:notifications-updated', onUpdated);
    return () => {
      cancelled = true;
      clearInterval(intervalId);
      window.removeEventListener('reelist:notifications-updated', onUpdated);
    };
  }, [currentUser?.id]);

  const unreadNotifCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const mode = activeQuery ? 'search' : 'trending';

  const heading = useMemo(() => {
    if (mode === 'search') return `Results for "${activeQuery}"`;
    return mediaType === 'tv' ? 'Trending TV Shows & Web Series' : 'Trending Movies This Week';
  }, [mode, activeQuery, mediaType]);

  const handleRetry = useCallback(() => {
    setReloadTrigger((prev) => prev + 1);
  }, []);

  const requireAuth = useCallback((reason, action = null) => {
    setAuthModalReason(reason || 'Sign in to your Reelist account');
    setAuthModalError('');
    setPendingAction(action);
    setShowAuthModal(true);
  }, []);

  const handleAuthSuccess = useCallback(async (user) => {
    await getSupabase();
    setCurrentUser(user);
    setShowAuthModal(false);
    triggerIntroOnce(user?.id);
    clearLegacyLocalUserData();

    if (pendingAction) {
      if (pendingAction.type === 'search' && pendingAction.query) {
        setQuery(pendingAction.query);
        setActiveQuery(pendingAction.query);
        analytics.recordSearch(pendingAction.query);
      } else if (pendingAction.type === 'open_movie' && pendingAction.movie) {
        const m = pendingAction.movie;
        const resolvedType = m?.media_type === 'tv' || (!m?.release_date && Boolean(m?.first_air_date)) ? 'tv' : 'movie';
        setSelectedMediaType(resolvedType);
        setSelectedId(m.id);
      } else if (pendingAction.type === 'open_showtimes' && pendingAction.movie) {
        setShowtimesMovie(pendingAction.movie);
      } else if (pendingAction.type === 'rate' && pendingAction.movieId && pendingAction.score) {
        setRating(pendingAction.mediaType || 'movie', pendingAction.movieId, pendingAction.score);
      } else if (pendingAction.type === 'reaction' && pendingAction.movieId && pendingAction.key) {
        toggleReaction(pendingAction.mediaType || 'movie', pendingAction.movieId, pendingAction.key);
      } else if (pendingAction.type === 'watchlist' && pendingAction.movieId) {
        addToWatchlist(pendingAction.mediaType || 'movie', pendingAction.movieId);
      }
      setPendingAction(null);
    }
  }, [pendingAction, triggerIntroOnce]);

  const handleSearchSubmit = useCallback((val) => {
    const trimmed = val.trim();
    if (!currentUser) {
      requireAuth('Sign in to search for movies, web series, and artists', {
        type: 'search',
        query: trimmed,
      });
      return;
    }
    if (trimmed) {
      analytics.recordSearch(trimmed);
    }
    setMatchedArtist(null);
    setSimilarArtists([]);
    if (trimmed === activeQuery) {
      // Force refetch if submitting same query
      setReloadTrigger((prev) => prev + 1);
    } else {
      setActiveQuery(trimmed);
    }
  }, [currentUser, activeQuery, requireAuth]);

  const handleSelectMovie = useCallback((movie) => {
    if (!currentUser) {
      requireAuth('Sign in or continue with Google to watch trailers, book seats & explore reviews', {
        type: 'open_movie',
        movie,
      });
      return;
    }
    analytics.recordMovieView();
    const resolvedType = movie?.media_type === 'tv' || (!movie?.release_date && Boolean(movie?.first_air_date)) ? 'tv' : 'movie';
    setSelectedMediaType(resolvedType);
    setSelectedId(movie.id);
  }, [currentUser, requireAuth]);

  const handleOpenShowtimes = useCallback((movie, prefs = null) => {
    if (!currentUser) {
      requireAuth('Sign in or continue with Google to check showtimes, pick seats & preview screen view', {
        type: 'open_showtimes',
        movie,
      });
      return;
    }
    if (prefs?.dimension || prefs?.language || prefs?.theaterId || prefs?.slot) {
      setShowtimesPreselection((prev) => ({
        ...(prev || {}),
        ...(prefs || {}),
      }));
    }
    setShowtimesMovie(movie);
  }, [currentUser, requireAuth]);

  const handleBrowseShowtimes = useCallback(() => {
    if (!currentUser) {
      requireAuth('Sign in or continue with Google to browse movies & showtimes');
      return;
    }
    setActiveQuery('');
    setQuery('');
    setMatchedArtist(null);
    setSimilarArtists([]);
    setBoardInitialMode('movies_grid');
    setActiveSection('now_playing');
    setMediaType('movie');
    pushPathRoute(selectedCityId ? `/movies/${selectedCityId}` : '/in-theatres');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [currentUser, requireAuth, selectedCityId, pushPathRoute]);

  const handleSelectArtist = useCallback(async (artistSummary) => {
    if (!artistSummary) return;
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    setLoading(true);
    try {
      const personId = artistSummary.id || artistSummary.tmdb_id;
      const full = personId ? await tmdb.personDetails(personId) : null;
      if (full) {
        setMatchedArtist(full);
      } else {
        setMatchedArtist({
          id: personId || artistSummary.name,
          tmdb_id: personId || null,
          name: artistSummary.name || 'Artist',
          profile_path: artistSummary.profile_path || null,
          known_for_department: artistSummary.known_for_department || 'Acting',
          biography: '',
          birthday: null,
          deathday: null,
          place_of_birth: null,
          filmography: Array.isArray(artistSummary.known_for) ? artistSummary.known_for : [],
          languages: [{ code: 'all', name: 'All Languages', count: (artistSummary.known_for || []).length }],
        });
      }
    } catch (err) {
      console.error('Failed to load artist details:', err);
      setMatchedArtist({
        id: artistSummary.id || artistSummary.name,
        tmdb_id: artistSummary.id || null,
        name: artistSummary.name || 'Artist',
        profile_path: artistSummary.profile_path || null,
        known_for_department: artistSummary.known_for_department || 'Acting',
        biography: '',
        filmography: Array.isArray(artistSummary.known_for) ? artistSummary.known_for : [],
        languages: [{ code: 'all', name: 'All Languages', count: (artistSummary.known_for || []).length }],
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    setLoading(true);
    setError(null);

    async function fetchCatalog() {
      try {
        if (activeQuery) {
          const data = await tmdb.search(activeQuery, 1, signal);
          setMovies(data?.results || []);
          setMatchedArtist(data?.artist || null);
          setSimilarArtists(data?.similarArtists || []);
          return;
        }

        if (!activeQuery && activeSection === 'events') {
          setLoading(false);
          return;
        }

        let data;
        if (activeSection === 'now_playing') {
          data = await tmdb.catalogInTheaters(catalogLanguage, signal);
        } else if (activeSection === 'upcoming') {
          data = await tmdb.catalogUpcoming(catalogLanguage, signal);
        } else if (activeSection === 'stream') {
          data = await tmdb.catalogStream(catalogLanguage, signal);
        } else if (activeSection === 'top_rated') {
          if (topRatedSource === 'reelist') {
            const { data: ratedItems } = await getReelistTopRated(20, 25);
            if (!ratedItems || ratedItems.length === 0) {
              setMovies([]);
              setMatchedArtist(null);
              setSimilarArtists([]);
              return;
            }
            const hydrated = await Promise.all(
              ratedItems.map(async (item) => {
                try {
                  const detail = await tmdb.details(item.tmdb_id, item.media_type, signal);
                  return {
                    ...detail,
                    id: item.tmdb_id,
                    media_type: item.media_type,
                    community_avg_score: item.avg_score,
                    community_votes: item.votes,
                  };
                } catch {
                  return {
                    id: item.tmdb_id,
                    media_type: item.media_type,
                    title: `Title #${item.tmdb_id}`,
                    community_avg_score: item.avg_score,
                    community_votes: item.votes,
                  };
                }
              })
            );
            setMovies(hydrated);
            setMatchedArtist(null);
            setSimilarArtists([]);
            return;
          } else {
            data = await tmdb.catalogTopRated({ mediaType }, signal);
          }
        } else {
          data = await tmdb.catalogTrending({ lang: catalogLanguage, mediaType }, signal);
        }

        setMovies(data?.results || []);
        if (!activeQuery && activeSection === 'trending' && mediaType === 'movie' && catalogLanguage === 'all') {
          setSpotlightTrending(data?.results || []);
        }
        setMatchedArtist(null);
        setSimilarArtists([]);
      } catch (err) {
        if (signal.aborted) return;
        setError(err.message || 'Something went wrong reaching TMDB. Check your connection and try again.');
      } finally {
        if (!signal.aborted) {
          setLoading(false);
        }
      }
    }

    fetchCatalog();

    return () => {
      controller.abort();
    };
  }, [activeQuery, activeSection, topRatedSource, mediaType, catalogLanguage, reloadTrigger]);

  return (
    <div className="app">
      {showCurtain && (
        <Suspense fallback={null}>
          <TheaterScreen onEnter={() => setShowCurtain(false)} />
        </Suspense>
      )}
      <nav
        aria-label="Primary navigation"
        className={`top-nav ${navVisible ? 'top-nav--visible' : 'top-nav--hidden'} ${
          isScrolled ? 'top-nav--scrolled' : ''
        } ${selectedId || showtimesMovie ? 'top-nav--modal-open' : ''}`}
      >
        <div className="top-nav__brand">
          <button
            type="button"
            className="top-nav__logo"
            onClick={() => {
              setShow404Page(false);
              setQuery('');
              setActiveQuery('');
              setMatchedArtist(null);
              setSimilarArtists([]);
              setActiveSection('trending');
              setMediaType('movie');
              pushPathRoute('/');
            }}
            style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}
            title="Reelist Home"
          >
            REELIST
          </button>

          {currentUser && (
            <div className="top-nav__location-group" role="group" aria-label="City and District Selector">
              <button
                type="button"
                className={`top-nav__city-trigger ${selectedCityDetails ? 'is-selected' : ''}`}
                onClick={() => setShowCityPickerModal(true)}
                aria-label={selectedCityShort ? `Selected city: ${selectedCityShort}. Change city` : 'Select your city or district'}
                title={selectedCityDetails ? `${selectedCityShort} (${activeState?.name || ''}) — Change city` : 'Select your city or district'}
              >
                <MapPin size={13} aria-hidden="true" />
                <span className="top-nav__city-trigger-text">
                  {selectedCityShort || 'Select City'}
                </span>
                <ChevronDown size={14} aria-hidden="true" className="top-nav__city-trigger-chevron" />
              </button>
            </div>
          )}
        </div>

        <div className="top-nav__actions">
          {installPrompt && (
            <button
              type="button"
              className="top-nav__btn top-nav__btn--login"
              onClick={handleInstallApp}
              title="Install Reelist App on your phone or desktop"
              style={{ background: 'rgba(16, 185, 129, 0.14)', border: '1px solid rgba(16, 185, 129, 0.4)', color: '#6ee7b7' }}
            >
              <Smartphone size={15} />
              <span>Install App</span>
            </button>
          )}
          {currentUser && (
            <button
              type="button"
              className="top-nav__btn top-nav__btn--login"
              onClick={handleBrowseShowtimes}
              title="Browse movies in theatres & book seats"
              style={{ background: 'rgba(232, 181, 77, 0.14)', border: '1px solid rgba(232, 181, 77, 0.4)', color: '#e8b54d' }}
            >
              <Ticket size={15} />
              <span>Book / Seats</span>
            </button>
          )}
          {currentUser ? (
            <>
              <button
                type="button"
                className="top-nav__btn top-nav__btn--login"
                onClick={() => setShowMyTicketsModal(true)}
                title="View booked M-Tickets, download PNG pass, or cancel seats"
              >
                <Ticket size={15} />
                <span>My Tickets</span>
              </button>
              <button
                type="button"
                className="top-nav__notif-btn"
                onClick={() => {
                  setShowNotificationsModal(true);
                  if (currentUser?.id && unreadNotifCount > 0) {
                    setNotifications(markAllNotificationsRead(currentUser.id));
                  }
                }}
                title="Notifications & 1-hour showtime reminders"
                aria-label={unreadNotifCount > 0 ? `Notifications (${unreadNotifCount} unread)` : 'Notifications & showtime reminders'}
              >
                <Bell size={16} />
                {unreadNotifCount > 0 && (
                  <span className="top-nav__notif-badge" aria-hidden="true">
                    {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                className="top-nav__user-avatar-btn"
                onClick={() => setShowProfileModal(true)}
                title={currentUser.email ? `User: ${currentUser.email} (Manage Profile & Data Backups)` : 'User Profile'}
                aria-label="Open User Profile and Data Backups"
              >
                <div className="top-nav__user-avatar">
                  <span className="top-nav__avatar-text">{getUserInitials(currentUser)}</span>
                </div>
              </button>
              <button
                type="button"
                className="top-nav__btn top-nav__btn--logout"
                onClick={handleLogout}
                title="Log out and return to guest mode"
                aria-label="Log out"
              >
                <DoorOpen size={15} />
                <span>Log Out</span>
              </button>
            </>
          ) : authHydrating ? (
            <span style={{ fontSize: '0.72rem', color: '#e8b54d', fontWeight: 700, padding: '0 6px' }}>
              Signing in...
            </span>
          ) : (
            <button
              type="button"
              className="top-nav__btn top-nav__btn--login"
              onClick={() => requireAuth('Sign in to your Reelist account')}
              title="Sign in to your Reelist account"
            >
              <Sparkles size={15} />
              <span>Sign In</span>
            </button>
          )}
        </div>
      </nav>

      {show404Page ? (
        <Suspense fallback={<div className="container"><p className="state-panel__title">Loading Page…</p></div>}>
          <NotFound
            onReturnHome={() => {
              setShow404Page(false);
              window.location.hash = '';
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onSearchClick={() => {
              setShow404Page(false);
              window.location.hash = '';
              window.scrollTo({ top: 0, behavior: 'smooth' });
              setTimeout(() => {
                const inp = document.querySelector('.marquee-search input');
                if (inp) inp.focus();
              }, 150);
            }}
          />
        </Suspense>
      ) : (
        <>
          {currentUser ? (
            <header className="hero hero--compact">
              <p className="hero__eyebrow">Now screening &amp; live</p>
              <h1 className="hero__title">Explore Entertainment</h1>
              <p className="hero__subtitle">
                Movies, theatre tickets, OTT streaming &amp; live events with 2D/3D seat view.
              </p>
              <SearchBar
                value={query}
                onChange={setQuery}
                onSubmit={handleSearchSubmit}
                onSelectMovie={handleSelectMovie}
                onSelectArtist={handleSelectArtist}
                onSelectEvent={(evt) => {
                  setQuery('');
                  setActiveQuery('');
                  setMatchedArtist(null);
                  setSimilarArtists([]);
                  setEventsFilterCategory(evt?.category || 'all');
                  setEventsPreselectId(evt?.id || null);
                  setActiveSection('events');
                  setMediaType('movie');
                  pushPathRoute('/events');
                }}
                currentUser={currentUser}
                onRequireAuth={requireAuth}
              />
              {activeQuery && (
                <div className="hero__actions">
                  <button
                    type="button"
                    className="hero__action-btn"
                    onClick={() => {
                      setQuery('');
                      setActiveQuery('');
                      setMatchedArtist(null);
                      setSimilarArtists([]);
                    }}
                  >
                    ← Back to trending
                  </button>
                </div>
              )}
            </header>
          ) : (
            <>
              <h1 className="sr-only">Explore Entertainment — Reelist Movies, Showtimes &amp; Tickets</h1>
              {authHydrating && (
                <div style={{ padding: '0.65rem 1rem', display: 'flex', justifyContent: 'center', color: '#e8b54d', fontSize: '0.88rem', fontWeight: 600 }}>
                  <span>Signing you in to Reelist...</span>
                </div>
              )}
            </>
          )}

          <main className="container">
            {matchedArtist ? (
              <section className="search-results-section" aria-label="Artist Profile and Filmography">
                <div className="hero__actions" style={{ marginBottom: '0.85rem', justifyContent: 'flex-start' }}>
                  <button
                    type="button"
                    className="hero__action-btn"
                    onClick={() => setMatchedArtist(null)}
                  >
                    ← Back to {activeQuery ? `"${activeQuery}" results` : 'Explore Entertainment'}
                  </button>
                </div>
                <ArtistSpotlight
                  artist={matchedArtist}
                  similarArtists={similarArtists}
                  onSelectArtist={handleSelectArtist}
                  onSelectMovie={handleSelectMovie}
                />
              </section>
            ) : mode === 'search' ? (
              /* Search Results View */
              <section className="search-results-section" aria-label="Search results">
                <>
                  <h2 className="section-heading">{heading}</h2>

                  {!loading && similarArtists.length > 0 && (
                    <div className="artist-similar-bar" style={{ marginBottom: '1rem' }} aria-label="Matching Artists and Cast">
                      <div className="artist-similar-bar__header">
                        <span className="artist-similar-bar__title">Artists &amp; Cast Matching Search (Tap to view full filmography):</span>
                      </div>
                      <div className="artist-similar-bar__list">
                        {similarArtists.map((sim) => (
                          <button
                            key={sim.id || sim.name}
                            type="button"
                            className="artist-similar-card"
                            onClick={() => handleSelectArtist(sim)}
                            title={`View ${sim.name} filmography`}
                          >
                            <div className="artist-similar-card__meta">
                              <span className="artist-similar-card__name">{sim.name}</span>
                              <span style={{ fontSize: '10.5px', color: '#94a3b8' }}>
                                {sim.known_for_department || 'Actor'}
                              </span>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Google Search Spotlight Knowledge Card for top match */}
                  {!loading && movies.length > 0 && (
                    <SearchSpotlight
                      movie={movies[0]}
                      onSelectMovie={handleSelectMovie}
                      onOpenShowtimes={handleOpenShowtimes}
                    />
                  )}

                  <MovieGrid
                    movies={movies}
                    loading={loading}
                    error={error}
                    emptyLabel="Try another title, series, or artist name, or check the spelling."
                    onSelect={handleSelectMovie}
                    onOpenShowtimes={handleOpenShowtimes}
                    showShowtimes={Boolean(currentUser)}
                    isGuestPreview={!currentUser}
                    onRetry={handleRetry}
                  />
                </>
              </section>
            ) : (
              /* Home / Explore View */
              <>
                {mediaType === 'movie' && (
                  <SpotlightCarousel
                    trendingMovies={spotlightTrending}
                    onSelectMovie={handleSelectMovie}
                    onOpenShowtimes={handleOpenShowtimes}
                    isGuestPreview={!currentUser}
                  />
                )}

                {/* Global Trending & Theatrical Catalog Section */}
                <section className="trending-catalog-section" aria-labelledby="trending-heading">
                  <div className="section-header-wrap section-header-wrap--with-toggle">
                    <div className="section-header-left">
                      <h2 id="trending-heading" className="section-heading">
                        {activeSection === 'events'
                          ? 'Live Events, Concerts, Comedy & Sports'
                          : activeSection === 'stream'
                          ? `Reelist Stream • OTT & Digital${catalogLanguage !== 'all' ? ` (${getLanguageLabel(catalogLanguage)})` : ''}`
                          : !currentUser && !authHydrating
                          ? 'Featured Entertainment'
                          : activeSection === 'now_playing'
                          ? `In Theatres Now${selectedCityId ? ` • ${getCityDetails(selectedCityId)?.name?.replace(/\s*\([^)]*\)/, '')}` : ''}${catalogLanguage !== 'all' ? ` (${getLanguageLabel(catalogLanguage)})` : ''}`
                          : activeSection === 'upcoming'
                          ? `Coming Soon to Theatres${catalogLanguage !== 'all' ? ` • ${getLanguageLabel(catalogLanguage)}` : ''}`
                          : activeSection === 'top_rated'
                          ? (topRatedSource === 'reelist' ? 'Reelist Community Top Rated (≥25 votes)' : (mediaType === 'tv' ? 'Top Rated TV Shows & Series' : 'Top Rated Movies'))
                          : catalogLanguage !== 'all'
                          ? `Trending ${getLanguageLabel(catalogLanguage)} ${mediaType === 'tv' ? 'Series' : 'Movies'}`
                          : mediaType === 'tv'
                          ? 'Trending TV Shows & Series'
                          : 'Trending Movies Now'}
                      </h2>
                      <p className="section-subheading">
                        {activeSection === 'events'
                          ? 'Book Concerts, Stand-Up Comedy, Sports & Stage Plays across Chennai, Bengaluru, Mumbai, Coimbatore, Madurai, Trichy & Salem'
                          : activeSection === 'stream'
                          ? 'Stream, Rent & Buy Digital Releases (tap any title to see Prime Video, Apple TV, Netflix & JioHotstar links + 4K trailers)'
                          : !currentUser && !authHydrating
                          ? 'Sign in to watch official trailers, reserve cinema seats & event passes, rate & review'
                          : activeSection === 'now_playing'
                          ? selectedCityId
                            ? `Now Showing in ${getCityDetails(selectedCityId)?.name}`
                            : 'Use Select City above to inspect active local cinemas and running movies'
                          : activeSection === 'upcoming'
                          ? 'Upcoming Theatrical Releases & Advance Premieres'
                          : activeSection === 'top_rated'
                          ? (topRatedSource === 'reelist' ? 'Titles with highest community acclaim (strictly requiring 25+ verified cinephile ratings)' : 'Critically acclaimed Indian & global cinema rated highest by audiences')
                          : mediaType === 'tv'
                          ? 'Currently trending web series & acclaimed dramas (released & rated)'
                          : 'Currently trending released movies across Global, Tamil, Hindi, Telugu, Malayalam & Kannada cinema'}
                      </p>
                    </div>

                    {currentUser && (
                    <div className="media-format-switcher" role="tablist" aria-label="Catalog section switcher">
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeSection === 'trending'}
                        className={`format-switch-btn ${activeSection === 'trending' ? 'is-active' : ''}`}
                        onClick={() => {
                          setActiveSection('trending');
                          setCatalogLanguage('all');
                          pushPathRoute('/');
                        }}
                      >
                        <Sparkles size={14} />
                        <span>Trending</span>
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeSection === 'now_playing'}
                        className={`format-switch-btn ${activeSection === 'now_playing' ? 'is-active' : ''}`}
                        onClick={() => {
                          setActiveSection('now_playing');
                          setMediaType('movie');
                          pushPathRoute(selectedCityId ? `/movies/${selectedCityId}` : '/in-theatres');
                        }}
                      >
                        <Ticket size={14} />
                        <span>In Theatres</span>
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeSection === 'upcoming'}
                        className={`format-switch-btn ${activeSection === 'upcoming' ? 'is-active' : ''}`}
                        onClick={() => {
                          setActiveSection('upcoming');
                          setMediaType('movie');
                          pushPathRoute('/coming-soon');
                        }}
                      >
                        <Calendar size={14} />
                        <span>Coming Soon</span>
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeSection === 'events'}
                        className={`format-switch-btn ${activeSection === 'events' ? 'is-active' : ''}`}
                        onClick={() => {
                          setActiveSection('events');
                          setEventsFilterCategory('all');
                          setEventsPreselectId(null);
                          setMediaType('movie');
                          pushPathRoute('/events');
                        }}
                      >
                        <Sparkles size={14} />
                        <span>Events</span>
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeSection === 'stream'}
                        className={`format-switch-btn ${activeSection === 'stream' ? 'is-active' : ''}`}
                        onClick={() => {
                          setActiveSection('stream');
                          setMediaType('movie');
                          pushPathRoute('/stream');
                        }}
                      >
                        <Film size={14} />
                        <span>Stream</span>
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeSection === 'top_rated'}
                        className={`format-switch-btn ${activeSection === 'top_rated' ? 'is-active' : ''}`}
                        onClick={() => {
                          setActiveSection('top_rated');
                          setCatalogLanguage('all');
                          pushPathRoute('/top-rated');
                        }}
                      >
                        <Star size={14} />
                        <span>Top Rated</span>
                      </button>
                      {(activeSection === 'trending' || (activeSection === 'top_rated' && topRatedSource === 'tmdb')) && (
                        <div className="media-type-toggle" role="group" aria-label="Switch between Movies and TV Shows">
                          <button
                            type="button"
                            aria-pressed={mediaType === 'movie'}
                            className={`media-type-toggle__opt ${mediaType === 'movie' ? 'is-active' : ''}`}
                            onClick={() => setMediaType('movie')}
                          >
                            <Film size={13} />
                            <span>Movies</span>
                          </button>
                          <button
                            type="button"
                            aria-pressed={mediaType === 'tv'}
                            className={`media-type-toggle__opt ${mediaType === 'tv' ? 'is-active' : ''}`}
                            onClick={() => setMediaType('tv')}
                          >
                            <Tv size={13} />
                            <span>TV Shows</span>
                          </button>
                        </div>
                      )}
                      {activeSection !== 'top_rated' && activeSection !== 'events' && (
                        <label className="catalog-inline-lang" title="Filter by language">
                          <Globe size={13} aria-hidden="true" />
                          <select
                            aria-label="Filter by language"
                            className="catalog-inline-select"
                            value={catalogLanguage}
                            onChange={(e) => setCatalogLanguage(e.target.value)}
                          >
                            <option value="all">All Languages</option>
                            <option value="ta">Tamil</option>
                            <option value="te">Telugu</option>
                            <option value="hi">Hindi</option>
                            <option value="ml">Malayalam</option>
                            <option value="kn">Kannada</option>
                            <option value="en">English</option>
                            <option value="gu">Gujarati</option>
                            <option value="mr">Marathi</option>
                            <option value="bn">Bengali</option>
                            <option value="pa">Punjabi</option>
                            <option value="or">Odia</option>
                            <option value="ko">Korean</option>
                            <option value="ja">Japanese</option>
                            <option value="bho">Bhojpuri</option>
                            <option value="as">Assamese</option>
                            <option value="ur">Urdu</option>
                          </select>
                        </label>
                      )}
                    </div>
                    )}
                  </div>

                  {currentUser && activeSection === 'top_rated' && (
                    <div style={{ display: 'flex', gap: '8px', padding: '0 0 0.75rem', flexWrap: 'wrap' }} role="tablist" aria-label="Top rated source">
                      <button
                        type="button"
                        role="tab"
                        aria-selected={topRatedSource === 'tmdb'}
                        className={`format-switch-btn ${topRatedSource === 'tmdb' ? 'is-active' : ''}`}
                        onClick={() => setTopRatedSource('tmdb')}
                        style={{ fontSize: '12px', padding: '5px 12px' }}
                      >
                        <span>TMDB Top Rated</span>
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={topRatedSource === 'reelist'}
                        className={`format-switch-btn ${topRatedSource === 'reelist' ? 'is-active' : ''}`}
                        onClick={() => setTopRatedSource('reelist')}
                        style={{ fontSize: '12px', padding: '5px 12px' }}
                      >
                        <Star size={12} fill="currentColor" />
                        <span>Reelist Community (≥25 votes)</span>
                      </button>
                    </div>
                  )}

                  {activeSection === 'events' ? (
                    <Suspense fallback={<div className="container"><p className="state-panel__title">Loading Events...</p></div>}>
                      <EventsSection
                        currentUser={currentUser}
                        onRequireAuth={requireAuth}
                        selectedCityId={selectedCityId}
                        initialCategory={eventsFilterCategory}
                        initialEventId={eventsPreselectId}
                      />
                    </Suspense>
                  ) : activeSection === 'now_playing' && currentUser ? (
                    <Suspense fallback={<div className="container"><p className="state-panel__title">Loading District Theaters...</p></div>}>
                      <DistrictTheatersBoard
                        cityDetails={getCityDetails(selectedCityId)}
                        stateDetails={activeState}
                        movies={displayedCatalogMovies}
                        loading={loading}
                        error={error}
                        currentUser={currentUser}
                        catalogLanguage={catalogLanguage}
                        initialBoardMode={boardInitialMode}
                        onCatalogLanguageChange={(nextLang) => setCatalogLanguage(nextLang || 'all')}
                        onOpenComingSoon={() => {
                          setActiveSection('upcoming');
                          setMediaType('movie');
                          pushPathRoute('/coming-soon');
                        }}
                        onSelectMovie={handleSelectMovie}
                        onOpenShowtimes={handleOpenShowtimes}
                        onOpenTheaterSlot={({ movie, theater, slot }) => {
                          setShowtimesPreselection({ theaterId: theater.id, slot });
                          handleOpenShowtimes(movie);
                        }}
                        onRetry={handleRetry}
                      />
                    </Suspense>
                  ) : activeSection === 'trending' && currentUser && mediaType === 'movie' ? (
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '0.75rem', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className={`bms-mobile-filter-toggle ${mobileHomeFiltersOpen ? 'is-open' : ''}`}
                          onClick={() => setMobileHomeFiltersOpen((v) => !v)}
                          aria-expanded={mobileHomeFiltersOpen}
                        >
                          <SlidersHorizontal size={13} />
                          <span>
                            Filters{selectedLanguagesList.length + catalogGenreIds.length + catalogFormats.length > 0
                              ? ` (${selectedLanguagesList.length + catalogGenreIds.length + catalogFormats.length})`
                              : ''}
                          </span>
                          <ChevronDown
                            size={13}
                            style={{
                              transform: mobileHomeFiltersOpen ? 'rotate(180deg)' : 'none',
                              transition: 'transform 0.15s ease',
                            }}
                          />
                        </button>
                        <div className="bms-lang-strip" role="group" aria-label="Quick language filter" style={{ flex: '1 1 auto' }}>
                          {MOVIE_LANGUAGE_CHIPS.map((lang) => {
                            const isActive = selectedLanguagesList.includes(lang.code);
                            return (
                              <button
                                key={lang.code}
                                type="button"
                                aria-pressed={isActive}
                                className={`bms-lang-pill ${isActive ? 'is-active' : ''}`}
                                onClick={() => toggleCatalogLangChip(lang.code)}
                              >
                                {lang.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className={`bms-catalog-layout ${mobileHomeFiltersOpen ? 'is-filters-open' : ''}`}>
                        {mobileHomeFiltersOpen && (
                          <MovieFiltersSidebar
                            selectedLanguages={selectedLanguagesList}
                            onToggleLanguage={toggleCatalogLangChip}
                            onClearLanguages={() => setCatalogLanguage('all')}
                            selectedGenreIds={catalogGenreIds}
                            onToggleGenre={toggleCatalogGenreChip}
                            onClearGenres={() => setCatalogGenreIds([])}
                            selectedFormats={catalogFormats}
                            onToggleFormat={toggleCatalogFormatChip}
                            onClearFormats={() => setCatalogFormats([])}
                            onClearAll={resetCatalogFilters}
                            mobileOpen={mobileHomeFiltersOpen}
                            browseCinemasLabel={selectedCityShort ? `Browse Cinemas (${selectedCityShort})` : 'Browse by Cinemas'}
                            onBrowseByCinemas={() => {
                              if (!selectedCityId) {
                                setShowCityPickerModal(true);
                                return;
                              }
                              setBoardInitialMode('by_theaters');
                              setActiveSection('now_playing');
                              setMediaType('movie');
                              pushPathRoute(`/movies/${selectedCityId}`);
                            }}
                          />
                        )}

                        <div className="bms-movies-main">
                          <HomeShowcaseSections
                            trendingMovies={displayedCatalogMovies}
                            loadingTrending={loading}
                            cityDetails={selectedCityDetails}
                            stateDetails={activeState}
                            selectedLanguages={selectedLanguagesList}
                            selectedGenreIds={catalogGenreIds}
                            onClearFilters={resetCatalogFilters}
                            currentUser={currentUser}
                            onSelectMovie={handleSelectMovie}
                            onOpenShowtimes={handleOpenShowtimes}
                            onSeeAllMovies={() => {
                              setBoardInitialMode('movies_grid');
                              setActiveSection('now_playing');
                              setMediaType('movie');
                              pushPathRoute(selectedCityId ? `/movies/${selectedCityId}` : '/in-theatres');
                              window.scrollTo({ top: 0, behavior: 'smooth' });
                            }}
                            onOpenStream={() => {
                              setActiveSection('stream');
                              setMediaType('movie');
                              pushPathRoute('/stream');
                              window.scrollTo({ top: 0, behavior: 'smooth' });
                            }}
                            onOpenEventsCategory={(catId) => {
                              setEventsFilterCategory(catId || 'all');
                              setEventsPreselectId(null);
                              setActiveSection('events');
                              setMediaType('movie');
                              pushPathRoute('/events');
                              window.scrollTo({ top: 0, behavior: 'smooth' });
                            }}
                            onOpenEventBooking={(evt) => {
                              setEventsFilterCategory(evt?.category || 'all');
                              setEventsPreselectId(evt?.id || null);
                              setActiveSection('events');
                              setMediaType('movie');
                              pushPathRoute('/events');
                              window.scrollTo({ top: 0, behavior: 'smooth' });
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  ) : currentUser && mediaType === 'movie' ? (
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '0.65rem', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className={`bms-mobile-filter-toggle ${mobileHomeFiltersOpen ? 'is-open' : ''}`}
                          onClick={() => setMobileHomeFiltersOpen((v) => !v)}
                          aria-expanded={mobileHomeFiltersOpen}
                        >
                          <SlidersHorizontal size={13} />
                          <span>
                            Filters{selectedLanguagesList.length + catalogGenreIds.length + catalogFormats.length > 0
                              ? ` (${selectedLanguagesList.length + catalogGenreIds.length + catalogFormats.length})`
                              : ''}
                          </span>
                          <ChevronDown
                            size={13}
                            style={{
                              transform: mobileHomeFiltersOpen ? 'rotate(180deg)' : 'none',
                              transition: 'transform 0.15s ease',
                            }}
                          />
                        </button>
                        <div className="bms-lang-strip" role="group" aria-label="Quick language filter" style={{ flex: '1 1 auto' }}>
                          {MOVIE_LANGUAGE_CHIPS.map((lang) => {
                            const isActive = selectedLanguagesList.includes(lang.code);
                            return (
                              <button
                                key={lang.code}
                                type="button"
                                aria-pressed={isActive}
                                className={`bms-lang-pill ${isActive ? 'is-active' : ''}`}
                                onClick={() => toggleCatalogLangChip(lang.code)}
                              >
                                {lang.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className={`bms-catalog-layout ${mobileHomeFiltersOpen ? 'is-filters-open' : ''}`}>
                        {mobileHomeFiltersOpen && (
                          <MovieFiltersSidebar
                            selectedLanguages={selectedLanguagesList}
                            onToggleLanguage={toggleCatalogLangChip}
                            onClearLanguages={() => setCatalogLanguage('all')}
                            selectedGenreIds={catalogGenreIds}
                            onToggleGenre={toggleCatalogGenreChip}
                            onClearGenres={() => setCatalogGenreIds([])}
                            selectedFormats={catalogFormats}
                            onToggleFormat={toggleCatalogFormatChip}
                            onClearFormats={() => setCatalogFormats([])}
                            onClearAll={resetCatalogFilters}
                            mobileOpen={mobileHomeFiltersOpen}
                            browseCinemasLabel={selectedCityShort ? `Browse Cinemas (${selectedCityShort})` : 'Browse by Cinemas'}
                            onBrowseByCinemas={() => {
                              if (!selectedCityId) {
                                setShowCityPickerModal(true);
                                return;
                              }
                              setBoardInitialMode('by_theaters');
                              setActiveSection('now_playing');
                              setMediaType('movie');
                              pushPathRoute(`/movies/${selectedCityId}`);
                            }}
                          />
                        )}

                        <div className="bms-movies-main">
                          <MovieGrid
                            movies={displayedCatalogMovies}
                            loading={loading}
                            error={error}
                            emptyLabel={
                              activeSection === 'top_rated' && topRatedSource === 'reelist'
                                ? 'Not enough votes yet. Reelist Community Top Rated requires a minimum of 25 ratings per title to ensure fair scoring.'
                                : 'No titles match those filters. Try clearing a filter.'
                            }
                            onSelect={handleSelectMovie}
                            onOpenShowtimes={(movie) => handleOpenShowtimes(movie, homeBookingPrefs)}
                            showShowtimes={Boolean(currentUser) && mediaType !== 'tv' && activeSection !== 'stream'}
                            isGuestPreview={!currentUser}
                            onRetry={handleRetry}
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <MovieGrid
                      movies={displayedCatalogMovies}
                      loading={loading}
                      error={error}
                      emptyLabel={
                        activeSection === 'top_rated' && topRatedSource === 'reelist'
                          ? 'Not enough votes yet. Reelist Community Top Rated requires a minimum of 25 ratings per title to ensure fair scoring.'
                          : 'No titles found in this language. Try another filter.'
                      }
                      onSelect={handleSelectMovie}
                      onOpenShowtimes={handleOpenShowtimes}
                      showShowtimes={Boolean(currentUser) && mediaType !== 'tv' && activeSection !== 'stream'}
                      isGuestPreview={!currentUser}
                      onRetry={handleRetry}
                    />
                  )}
                </section>
              </>
            )}
          </main>
          <Footer
            onOpenPrivacy={() => setActiveLegalModal('privacy')}
            onOpenTerms={() => setActiveLegalModal('terms')}
            onOpenContact={() => setActiveLegalModal('contact')}
            onSelectCity={(cityId) => {
              if (!currentUser) {
                requireAuth('Sign in or continue with Google to browse cinemas and showtimes');
                return;
              }
              handleSelectCityRoute(cityId);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onSelectEvents={() => {
              if (!currentUser) {
                requireAuth('Sign in or continue with Google to explore and book Live Events');
                return;
              }
              setEventsFilterCategory('all');
              setEventsPreselectId(null);
              setActiveSection('events');
              setMediaType('movie');
              pushPathRoute('/events');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenMyTickets={() => {
              if (!currentUser) {
                requireAuth('Sign in to view and download your M-Tickets');
                return;
              }
              setShowMyTicketsModal(true);
            }}
            onSelectGenre={(gid) => {
              if (!currentUser) {
                requireAuth('Sign in to filter movies by genre');
                return;
              }
              setCatalogGenreIds([gid]);
              setActiveSection('upcoming');
              setMediaType('movie');
              pushPathRoute('/coming-soon');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onSelectLanguage={(code) => {
              if (!currentUser) {
                requireAuth('Sign in to filter movies by language');
                return;
              }
              setCatalogLanguage(code);
              setActiveSection('now_playing');
              setMediaType('movie');
              pushPathRoute(selectedCityId ? `/movies/${selectedCityId}` : '/in-theatres');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onSelectSection={(sec) => {
              if (!currentUser) {
                requireAuth('Sign in to explore Reelist sections');
                return;
              }
              setActiveSection(sec);
              setMediaType('movie');
              pushPathRoute(sec === 'now_playing' ? (selectedCityId ? `/movies/${selectedCityId}` : '/in-theatres') : `/${sec.replace('_', '-')}`);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        </>
      )}

      {/* Sticky Mobile CTA Navigation Bar */}
      <nav className="sticky-mobile-cta" aria-label="Mobile quick actions">
        <button
          type="button"
          className="sticky-mobile-cta__item"
          onClick={() => {
            if (!currentUser) {
              requireAuth('Sign in to search for movies, web series, and artists');
              return;
            }
            window.scrollTo({ top: 0, behavior: 'smooth' });
            const inp = document.querySelector('.marquee-search input');
            if (inp) inp.focus();
          }}
          title="Search marquee"
        >
          <Search size={18} />
          <span>Search</span>
        </button>
        <button
          type="button"
          className="sticky-mobile-cta__item"
          onClick={() => {
            if (show404Page) setShow404Page(false);
            setMediaType('movie');
            setActiveSection('trending');
            setCatalogLanguage('all');
            if (activeQuery) {
              setQuery('');
              setActiveQuery('');
              setMatchedArtist(null);
              setSimilarArtists([]);
            }
            const el = document.querySelector('.trending-catalog-section');
            if (el) el.scrollIntoView({ behavior: 'smooth' });
          }}
          title="Trending Entertainment"
        >
          <Film size={18} />
          <span>Trending</span>
        </button>
        {currentUser && (
          <button
            type="button"
            className="sticky-mobile-cta__item"
            onClick={handleBrowseShowtimes}
            title="Browse movies & showtimes"
          >
            <Ticket size={18} />
            <span>Showtimes</span>
          </button>
        )}
        <button
          type="button"
          className="sticky-mobile-cta__item"
          onClick={() => setActiveLegalModal('contact')}
          title="Contact support"
        >
          <Mail size={18} />
          <span>Support</span>
        </button>
      </nav>

      {/* Legal & Support Modals */}
      {activeLegalModal === 'privacy' && (
        <Suspense fallback={null}>
          <PrivacyPolicyModal onClose={() => setActiveLegalModal(null)} />
        </Suspense>
      )}

      {activeLegalModal === 'terms' && (
        <Suspense fallback={null}>
          <TermsModal onClose={() => setActiveLegalModal(null)} />
        </Suspense>
      )}

      {activeLegalModal === 'contact' && (
        <Suspense fallback={null}>
          <ContactModal
            onClose={() => setActiveLegalModal(null)}
            onSuccess={(data) => {
              setLastInquiry(data);
              setActiveLegalModal('thank-you');
            }}
          />
        </Suspense>
      )}

      {activeLegalModal === 'thank-you' && (
        <Suspense fallback={null}>
          <ThankYouModal
            submissionData={lastInquiry}
            onClose={() => setActiveLegalModal(null)}
            onReturnHome={() => {
              setActiveLegalModal(null);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        </Suspense>
      )}

      {/* Dedicated My Tickets Modal (Tickets & Cancellation Only) */}
      {showMyTicketsModal && currentUser && (
        <Suspense fallback={null}>
          <MyTicketsModal onClose={() => setShowMyTicketsModal(false)} />
        </Suspense>
      )}

      {/* User Profile & Security Center Modal */}
      {showProfileModal && currentUser && (
        <Suspense fallback={null}>
          <UserProfileModal
            currentUser={currentUser}
            onClose={() => setShowProfileModal(false)}
            onLogout={handleLogout}
            onSelectMovie={(movie) => {
              setShowProfileModal(false);
              setSelectedMediaType(movie?.media_type === 'tv' ? 'tv' : 'movie');
              setSelectedId(movie.id);
            }}
          />
        </Suspense>
      )}

      {/* Public Cinephile Profile Modal */}
      {publicProfileUsername && (
        <Suspense fallback={null}>
          <PublicProfileModal
            username={publicProfileUsername}
            onClose={handleClosePublicProfile}
            onSelectMovie={(movie) => {
              handleClosePublicProfile();
              setSelectedMediaType(movie?.media_type === 'tv' ? 'tv' : 'movie');
              setSelectedId(movie.id);
            }}
            currentUser={currentUser}
            onOpenMyProfile={() => {
              handleClosePublicProfile();
              setShowProfileModal(true);
            }}
          />
        </Suspense>
      )}

      {selectedId && (
        <Suspense fallback={null}>
          <MovieModal
            movieId={selectedId}
            initialMediaType={selectedMediaType}
            onClose={() => setSelectedId(null)}
            onSelectMovie={(movie) => {
              setSelectedMediaType(movie?.media_type === 'tv' ? 'tv' : 'movie');
              setSelectedId(movie.id);
            }}
            onSelectArtist={(artist) => {
              setSelectedId(null);
              handleSelectArtist(artist);
            }}
            onOpenShowtimes={(movieObj) => {
              setSelectedId(null);
              handleOpenShowtimes(movieObj);
            }}
            currentUser={currentUser}
            onRequireAuth={requireAuth}
          />
        </Suspense>
      )}

      {showtimesMovie && (
        <Suspense fallback={null}>
          <ShowtimesModal
            movie={showtimesMovie}
            initialCityId={selectedCityId}
            onCityChange={(nextCityId) => handleSelectCityRoute(nextCityId)}
            initialTheaterId={showtimesPreselection?.theaterId}
            initialSlot={showtimesPreselection?.slot}
            initialDimension={showtimesPreselection?.dimension}
            initialLanguage={showtimesPreselection?.language}
            onClose={() => {
              setShowtimesMovie(null);
              setShowtimesPreselection(null);
            }}
            onSelectMovie={(movie) => setShowtimesMovie(movie)}
            onWatchTrailer={(movie) => {
              setShowtimesMovie(null);
              setSelectedMediaType(movie?.media_type === 'tv' ? 'tv' : 'movie');
              setSelectedId(movie.id);
            }}
            currentUser={currentUser}
            onRequireAuth={requireAuth}
          />
        </Suspense>
      )}

      {showAuthModal && (
        <div
          className="auth-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Sign In"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowAuthModal(false);
              setPendingAction(null);
            }
          }}
        >
          <div className="auth-modal-container">
            <MonsterAuth
              isModal={true}
              initialMode={authInitialMode}
              reason={authModalReason}
              initialError={authModalError}
              onClose={() => {
                setShowAuthModal(false);
                setPendingAction(null);
                setAuthModalError('');
                setAuthInitialMode('login');
              }}
              onLoginSuccess={(user) => {
                setAuthModalError('');
                handleAuthSuccess(user);
                setAuthInitialMode('login');
              }}
            />
          </div>
        </div>
      )}

      {showCityPickerModal && currentUser && (
        <Suspense fallback={null}>
          <CityPickerModal
            selectedCityId={selectedCityId}
            selectedStateId={selectedStateId}
            onSelectState={(nextStateId) => {
              setSelectedStateId(nextStateId);
            }}
            onSelectCity={(cityId) => {
              handleSelectCityRoute(cityId);
            }}
            onClearCity={() => {
              setSelectedStateId('');
              handleSelectCityRoute('');
            }}
            onClose={() => setShowCityPickerModal(false)}
          />
        </Suspense>
      )}

      {showNotificationsModal && currentUser && (
        <Suspense fallback={null}>
          <NotificationsModal
            notifications={notifications}
            activeReservations={activeReservations}
            browserPermission={browserNotifPerm}
            onEnableBrowserAlerts={async () => {
              const perm = await requestBrowserNotificationPermission();
              setBrowserNotifPerm(perm);
            }}
            onMarkAllRead={() => {
              if (currentUser?.id) {
                setNotifications(markAllNotificationsRead(currentUser.id));
              }
            }}
            onDismissNotification={(notifId) => {
              if (currentUser?.id) {
                setNotifications(dismissUserNotification(currentUser.id, notifId));
              }
            }}
            onOpenMyTickets={() => setShowMyTicketsModal(true)}
            onClose={() => setShowNotificationsModal(false)}
          />
        </Suspense>
      )}

      {reminderToast && currentUser && (
        <div className="reelist-reminder-toast" role="status" aria-live="polite">
          <div className="reelist-reminder-toast__body">
            <div className="reelist-reminder-toast__title">
              <Bell size={15} color="#e8b54d" />
              <span>{reminderToast.title}</span>
            </div>
            <p className="reelist-reminder-toast__msg">{reminderToast.message}</p>
            <div className="reelist-reminder-toast__actions">
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  setReminderToast(null);
                  setShowMyTicketsModal(true);
                }}
                style={{ padding: '4px 10px', fontSize: '11.5px', borderRadius: '6px' }}
              >
                Open Ticket
              </button>
              <button
                type="button"
                className="btn-outline"
                onClick={() => setReminderToast(null)}
                style={{ padding: '4px 10px', fontSize: '11.5px', borderRadius: '6px' }}
              >
                Dismiss
              </button>
            </div>
          </div>
          <button
            type="button"
            className="reelist-reminder-toast__close"
            onClick={() => setReminderToast(null)}
            aria-label="Dismiss reminder"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Cookie & Analytics Privacy Banner */}
      <CookieBanner />
    </div>
  );
}
