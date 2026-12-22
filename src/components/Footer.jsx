import { MapPin, Mail, Headphones, Ticket, Film, Sparkles } from 'lucide-react';
import { CONTACT_EMAIL } from '../config/constants.js';
import { TOP_SEO_CITIES } from '../utils/cityRoutes.js';

const FOOTER_GENRES = [
  { id: 28, label: 'Action' },
  { id: 35, label: 'Comedy' },
  { id: 18, label: 'Drama' },
  { id: 53, label: 'Thriller' },
  { id: 878, label: 'Sci-Fi' },
  { id: 27, label: 'Horror' },
  { id: 10749, label: 'Romantic' },
  { id: 14, label: 'Fantasy' },
  { id: 9648, label: 'Mystery' },
  { id: 10752, label: 'War' },
];

const FOOTER_LANGUAGES = [
  { code: 'ta', label: 'Tamil' },
  { code: 'te', label: 'Telugu' },
  { code: 'hi', label: 'Hindi' },
  { code: 'ml', label: 'Malayalam' },
  { code: 'en', label: 'English' },
  { code: 'kn', label: 'Kannada' },
  { code: 'gu', label: 'Gujarati' },
  { code: 'mr', label: 'Marathi' },
  { code: 'bn', label: 'Bengali' },
  { code: 'ko', label: 'Korean' },
];

export default function Footer({
  onOpenPrivacy,
  onOpenTerms,
  onOpenContact,
  onSelectCity,
  onSelectEvents,
  onSelectGenre,
  onSelectLanguage,
  onSelectSection,
  onOpenMyTickets,
}) {
  return (
    <footer className="site-footer" role="contentinfo" aria-label="Reelist Entertainment footer">
      {/* Top Partner / Support CTA Strip */}
      <div className="footer-cta-strip">
        <div className="site-footer__container footer-cta-strip__inner">
          <div className="footer-cta-strip__text">
            <Sparkles size={16} color="#e8b54d" />
            <span>
              <strong>List your Show</strong> — Host a concert, comedy night, sports event or theatre show on Reelist.
            </span>
          </div>
          <button type="button" className="btn-primary footer-cta-btn" onClick={onOpenContact}>
            Contact today!
          </button>
        </div>
      </div>

      {/* 3-Icon Trust Strip */}
      <div className="footer-trust-strip">
        <div className="site-footer__container footer-trust-grid">
          <button type="button" className="footer-trust-item" onClick={onOpenContact}>
            <Headphones size={22} />
            <span>24/7 SUPPORT</span>
          </button>
          <button
            type="button"
            className="footer-trust-item"
            onClick={() => (onOpenMyTickets ? onOpenMyTickets() : onOpenContact?.())}
          >
            <Ticket size={22} />
            <span>VIEW &amp; DOWNLOAD M-TICKETS</span>
          </button>
          <button
            type="button"
            className="footer-trust-item"
            onClick={() => (onSelectEvents ? onSelectEvents() : onOpenContact?.())}
          >
            <Film size={22} />
            <span>MOVIES, STREAM &amp; LIVE EVENTS</span>
          </button>
        </div>
      </div>

      <div className="site-footer__container">
        <div className="site-footer__grid">
          {/* Column 1: Brand & Office */}
          <div className="footer-col footer-col--brand">
            <div className="footer-brand-title">
              <span className="footer-brand-logo">REELIST</span>
              <span className="footer-brand-badge">ENTERTAINMENT</span>
            </div>
            <p className="footer-brand-tagline">
              Curated Movies, Web Series, OTT Streaming, Live Events &amp; 3D Seat Preview across India.
            </p>

            <div className="footer-address-block">
              <div className="footer-address-item">
                <MapPin size={16} className="footer-icon" />
                <address className="footer-address-text">
                  <strong>Reelist Support</strong><br />
                  Kallakurichi, Tamil Nadu, India
                </address>
              </div>

              <div className="footer-address-item">
                <Mail size={15} className="footer-icon" />
                <a href={`mailto:${CONTACT_EMAIL}`} className="contact-email-link">
                  {CONTACT_EMAIL}
                </a>
              </div>
            </div>
          </div>

          {/* Column 2: Cities & Live Events SEO Sitelinks */}
          <div className="footer-col">
            <h4 className="footer-heading">Movies by City &amp; Events</h4>
            <ul className="footer-links">
              {TOP_SEO_CITIES.slice(0, 6).map((c) => (
                <li key={c.id}>
                  <a
                    href={c.href}
                    className="footer-link-btn"
                    style={{ textDecoration: 'none', display: 'inline-block' }}
                    onClick={(e) => {
                      if (onSelectCity) {
                        e.preventDefault();
                        onSelectCity(c.id);
                      }
                    }}
                  >
                    Movies in {c.name}
                  </a>
                </li>
              ))}
              <li>
                <a
                  href="/events"
                  className="footer-link-btn"
                  style={{ textDecoration: 'none', display: 'inline-block' }}
                  onClick={(e) => {
                    if (onSelectEvents) {
                      e.preventDefault();
                      onSelectEvents();
                    }
                  }}
                >
                  Live Events &amp; Concerts
                </a>
              </li>
            </ul>
          </div>

          {/* Column 3: Legal & Support */}
          <div className="footer-col">
            <h4 className="footer-heading">Support & Legal</h4>
            <ul className="footer-links">
              <li>
                <button type="button" className="footer-link-btn" onClick={onOpenContact}>
                  Contact Support
                </button>
              </li>
              <li>
                <button type="button" className="footer-link-btn" onClick={onOpenPrivacy}>
                  Privacy Policy
                </button>
              </li>
              <li>
                <button type="button" className="footer-link-btn" onClick={onOpenTerms}>
                  Terms & Conditions
                </button>
              </li>
            </ul>
          </div>

          {/* Column 4: Reelist Experience */}
          <div className="footer-col footer-col--tmdb">
            <h4 className="footer-heading">Reelist Experience</h4>
            <div className="footer-tmdb-card">
              <span className="tmdb-pill">2D &amp; 3D Seat View • M-Tickets</span>
              <p className="footer-tmdb-text">
                Check real movies running in your city, preview every seat in 2D or 3D before booking, and download instant M-Tickets.
              </p>
            </div>
          </div>
        </div>

        {/* Discovery Directory Rows (Genres, Languages, Exclusives) */}
        <div className="footer-directory-block">
          <div className="footer-directory-row">
            <span className="footer-directory-label">MOVIES BY GENRE</span>
            <div className="footer-directory-items">
              {FOOTER_GENRES.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  className="footer-dir-link"
                  onClick={() => onSelectGenre?.(g.id)}
                >
                  {g.label} Movies
                </button>
              ))}
            </div>
          </div>

          <div className="footer-directory-row">
            <span className="footer-directory-label">MOVIES BY LANGUAGE</span>
            <div className="footer-directory-items">
              {FOOTER_LANGUAGES.map((l) => (
                <button
                  key={l.code}
                  type="button"
                  className="footer-dir-link"
                  onClick={() => onSelectLanguage?.(l.code)}
                >
                  Movies in {l.label}
                </button>
              ))}
            </div>
          </div>

          <div className="footer-directory-row">
            <span className="footer-directory-label">REELIST EXCLUSIVES</span>
            <div className="footer-directory-items">
              <button type="button" className="footer-dir-link" onClick={() => onSelectSection?.('now_playing')}>
                In Theatres
              </button>
              <button type="button" className="footer-dir-link" onClick={() => onSelectSection?.('upcoming')}>
                Coming Soon
              </button>
              <button type="button" className="footer-dir-link" onClick={() => onSelectSection?.('stream')}>
                Reelist Stream
              </button>
              <button type="button" className="footer-dir-link" onClick={() => onSelectEvents?.()}>
                Live Events
              </button>
              <button type="button" className="footer-dir-link" onClick={() => onSelectSection?.('top_rated')}>
                Top Rated
              </button>
            </div>
          </div>
        </div>

        <div className="site-footer__bottom">
          <p className="footer-copy">
            © {new Date().getFullYear()} Reelist. All rights reserved. • Movie info via TMDB
          </p>
          <div className="footer-bottom-links">
            <button type="button" className="footer-bottom-btn" onClick={onOpenPrivacy}>Privacy</button>
            <span className="footer-sep">•</span>
            <button type="button" className="footer-bottom-btn" onClick={onOpenTerms}>Terms</button>
            <span className="footer-sep">•</span>
            <button type="button" className="footer-bottom-btn" onClick={onOpenContact}>Contact</button>
          </div>
        </div>
      </div>
    </footer>
  );
}
