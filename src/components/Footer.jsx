import { MapPin, Mail } from 'lucide-react';
import { CONTACT_EMAIL } from '../config/constants.js';
import { TOP_SEO_CITIES } from '../utils/cityRoutes.js';

export default function Footer({ onOpenPrivacy, onOpenTerms, onOpenContact, onOpen404, onSelectCity, onSelectEvents }) {
  return (
    <footer className="site-footer" role="contentinfo" aria-label="Reelist Cinema footer">
      <div className="site-footer__container">
        <div className="site-footer__grid">
          {/* Column 1: Brand & Office */}
          <div className="footer-col footer-col--brand">
            <div className="footer-brand-title">
              <span className="footer-brand-logo">REELIST</span>
              <span className="footer-brand-badge">CINEMA</span>
            </div>
            <p className="footer-brand-tagline">
              Curated Theatrical, Live Events &amp; 3D Seat Preview across 38 Tamil Nadu districts &amp; major Indian cities — Tamil, Telugu, Hindi, Malayalam, Kannada and Global cinema.
            </p>

            <div className="footer-address-block">
              <div className="footer-address-item">
                <MapPin size={16} className="footer-icon" />
                <address className="footer-address-text">
                  <strong>Reelist Cinema Concierge</strong><br />
                  Kallakurichi, Tamil Nadu, India
                </address>
              </div>

              <div className="footer-address-item">
                <Mail size={15} className="footer-icon" />
                <span>{CONTACT_EMAIL}</span>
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
                  Contact Concierge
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
              <li>
                <button type="button" className="footer-link-btn" onClick={onOpen404}>
                  404 Missing Scene
                </button>
              </li>
            </ul>
          </div>

          {/* Column 4: TMDB Attribution */}
          <div className="footer-col footer-col--tmdb">
            <h4 className="footer-heading">Data Attribution</h4>
            <div className="footer-tmdb-card">
              <span className="tmdb-pill">Powered by TMDB</span>
              <p className="footer-tmdb-text">
                This product uses the TMDB API but is not endorsed or certified by TMDB. Film artwork, posters, and trailers remain copyright of their respective studios.
              </p>
            </div>
          </div>
        </div>

        <div className="site-footer__bottom">
          <p className="footer-copy">
            © {new Date().getFullYear()} Reelist Cinema. All rights reserved.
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
