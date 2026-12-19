import { useEffect, useRef } from 'react';
import { Shield, X } from 'lucide-react';
import { CONTACT_EMAIL } from '../config/constants.js';

export default function PrivacyPolicyModal({ onClose }) {
  const modalRef = useRef(null);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div className="modal-scrim" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="privacy-modal-title">
      <div className="legal-modal-card" onClick={(e) => e.stopPropagation()} ref={modalRef}>
        <header className="legal-modal-header">
          <div className="legal-modal-title-wrap">
            <div className="legal-icon-box" aria-hidden="true">
              <Shield size={20} />
            </div>
            <div>
              <h2 id="privacy-modal-title" className="legal-modal-title">Privacy Policy</h2>
              <p className="legal-modal-subtitle">Last Updated: September 19, 2026 • Effective Worldwide</p>
            </div>
          </div>
          <button type="button" className="btn-close" onClick={onClose} aria-label="Close Privacy Policy">
            <X size={18} />
          </button>
        </header>

        <div className="legal-modal-body">
          <section className="legal-section">
            <h3>1. Overview & Commitment</h3>
            <p>
              Reelist (&ldquo;Reelist&rdquo;, &ldquo;we&rdquo;, &ldquo;our&rdquo;, or &ldquo;us&rdquo;), respects your digital privacy. This Privacy Policy outlines the types of information we collect, how it is used to deliver the entertainment discovery experience, and your legal rights under GDPR, CCPA, and Indian Digital Personal Data Protection (DPDP) standards.
            </p>
          </section>

          <section className="legal-section">
            <h3>2. Information We Collect</h3>
            <ul>
              <li><strong>Account Credentials:</strong> Authentication (email/password or optional Google OAuth sign-in, verification, and session tokens) is handled securely by Supabase Auth. Passwords are never stored on Reelist servers or written to your browser&apos;s local storage.</li>
              <li><strong>Profiles, Watchlist &amp; Community Content:</strong> Watchlists, reviews, custom lists, and reactions are stored in your personal account in Supabase. Your public handle, reviews, and public lists are visible to fellow cinephiles. Rating stats and reaction totals are aggregated without exposing your user ID. Private lists remain exclusively accessible to you via PostgreSQL Row Level Security (RLS).</li>
              <li><strong>Account Deletion:</strong> Permanently deleting your account through your profile invokes our secure server deletion function, which permanently cascades and erases your profile, reviews, custom lists, watchlist entries, ratings, and votes.</li>
              <li><strong>Contact Inquiries:</strong> Messages submitted via our Contact Support form (name, email, topic, and inquiry text) are stored in Supabase with insert-only permissions and forwarded directly to our support inbox so we can review and reply to them.</li>
              <li><strong>Anonymized Telemetry:</strong> Aggregated visitor counters, movie view tallies, and search queries strictly without linking personally identifiable information.</li>
            </ul>
          </section>

          <section className="legal-section">
            <h3>3. Third-Party Requests & External Services</h3>
            <p>
              To deliver the entertainment discovery experience, your browser connects only to the following trusted services:
            </p>
            <ul>
              <li><strong>The Movie Database (TMDB):</strong> High-resolution posters and backdrops are fetched directly from <code>image.tmdb.org</code>. Movie catalog metadata is routed through our serverless proxy without passing client credentials.</li>
              <li><strong>YouTube:</strong> Official movie trailers are displayed using YouTube&apos;s privacy-enhanced mode (<code>youtube-nocookie.com</code>), preventing cookies until you interact with the player.</li>
              <li><strong>Supabase:</strong> For registered users, account authentication, watchlists, ratings, and reactions connect securely to <code>*.supabase.co</code> with PostgreSQL Row Level Security (RLS). Guests browsing the catalog download zero Supabase resources.</li>
              <li><strong>Google Fonts:</strong> Clean typography is loaded via <code>fonts.googleapis.com</code> and <code>fonts.gstatic.com</code>.</li>
            </ul>
            <p>
              Reelist does <em>not</em> perform automatic third-party IP geolocation or deploy third-party advertising trackers. Your theater location preference is selected manually and retained strictly on your device.
            </p>
          </section>

          <section className="legal-section">
            <h3>4. Cookies & Local Storage</h3>
            <p>
              We utilize essential local storage keys (<code>reelist_autoplay</code>, <code>reelist_cookie_consent</code>, <code>reelist_user_city</code>) to remember your volume, consent, and district preferences. You can clear these at any time via your browser settings or our Cookie Banner.
            </p>
          </section>

          <section className="legal-section">
            <h3>5. Privacy Contact</h3>
            <p>
              For privacy inquiries, data deletion requests, or portability assistance, contact:
              <br />
              <strong>Reelist Support</strong><br />
              Kallakurichi, Tamil Nadu, India<br />
              Email:{' '}
              <a href={`mailto:${CONTACT_EMAIL}`} className="contact-email-link">
                <code>{CONTACT_EMAIL}</code>
              </a>
            </p>
          </section>
        </div>

        <footer className="legal-modal-footer">
          <button type="button" className="btn-primary" onClick={onClose}>
            Understood & Close
          </button>
        </footer>
      </div>
    </div>
  );
}
