import { useState, useEffect } from 'react';
import { Mail, MapPin, Send, X, Clock, AlertCircle } from 'lucide-react';
import { CONTACT_EMAIL } from '../config/constants.js';
import { submitContactMessage } from '../api/contact.js';

export default function ContactModal({ onClose, onSuccess }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState('Feedback');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    const newErrors = {};

    if (!name.trim()) newErrors.name = 'Please enter your name.';
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email.trim() || !emailRegex.test(email)) newErrors.email = 'Please provide a valid email address.';
    if (!message.trim() || message.trim().length < 10) newErrors.message = 'Message must be at least 10 characters long.';

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setSubmitting(true);
    const res = await submitContactMessage({ name, email, topic, message });
    setSubmitting(false);

    if (!res.success) {
      setSubmitError(res.error || 'Could not send your message. Please try again.');
      return;
    }

    onSuccess(res.data);
  };

  return (
    <div className="modal-scrim" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="contact-modal-title">
      <div className="contact-modal-card" onClick={(e) => e.stopPropagation()}>
        <header className="legal-modal-header">
          <div className="legal-modal-title-wrap">
            <div className="legal-icon-box" aria-hidden="true">
              <Mail size={20} />
            </div>
            <div>
              <h2 id="contact-modal-title" className="legal-modal-title">Get in Touch with Reelist</h2>
              <p className="legal-modal-subtitle">Feedback, bug reports, title requests, or ticket support</p>
            </div>
          </div>
          <button type="button" className="btn-close" onClick={onClose} aria-label="Close contact modal">
            <X size={18} />
          </button>
        </header>

        <div className="contact-modal-grid">
          {/* Support Information Column */}
          <div className="contact-info-col">
            <h3 className="contact-info-title">Direct Support &amp; Contact</h3>
            <div className="contact-info-item">
              <MapPin size={18} className="contact-info-icon" />
              <div>
                <strong>Reelist Support</strong>
                <p>Kallakurichi, Tamil Nadu, India</p>
              </div>
            </div>

            <div className="contact-info-item">
              <Clock size={18} className="contact-info-icon" />
              <div>
                <strong>Availability</strong>
                <p>Mon – Sat: 9:00 AM – 9:00 PM IST</p>
              </div>
            </div>

            <div className="contact-info-item">
              <Mail size={18} className="contact-info-icon" />
              <div>
                <strong>Contact Email</strong>
                <p>
                  <a href={`mailto:${CONTACT_EMAIL}`} className="contact-email-link">
                    {CONTACT_EMAIL}
                  </a>
                </p>
              </div>
            </div>
          </div>

          {/* Form Column */}
          <form className="contact-form-col" onSubmit={handleSubmit} noValidate>
            <div className="contact-form-group">
              <label htmlFor="contact-name">Your Name <span className="req">*</span></label>
              <input
                id="contact-name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errors.name) setErrors((prev) => ({ ...prev, name: null }));
                }}
                placeholder="e.g. Your Name"
                className={errors.name ? 'has-error' : ''}
                aria-invalid={!!errors.name}
                aria-describedby={errors.name ? 'contact-name-error' : undefined}
              />
              {errors.name && <span id="contact-name-error" className="form-err-msg"><AlertCircle size={12} /> {errors.name}</span>}
            </div>

            <div className="contact-form-group">
              <label htmlFor="contact-email">Email Address <span className="req">*</span></label>
              <input
                id="contact-email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errors.email) setErrors((prev) => ({ ...prev, email: null }));
                }}
                placeholder="you@domain.com"
                className={errors.email ? 'has-error' : ''}
                aria-invalid={!!errors.email}
                aria-describedby={errors.email ? 'contact-email-error' : undefined}
              />
              {errors.email && <span id="contact-email-error" className="form-err-msg"><AlertCircle size={12} /> {errors.email}</span>}
            </div>

            <div className="contact-form-group">
              <label htmlFor="contact-topic">Topic</label>
              <select
                id="contact-topic"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
              >
                <option value="Feedback">App Feedback, Bugs &amp; Suggestions</option>
                <option value="Movie Request">Suggest a Title / Series</option>
                <option value="Showtimes">Showtimes &amp; Ticket Support</option>
                <option value="Partnership">Exhibitor / Organizer Partnership</option>
                <option value="Other">Other Inquiry</option>
              </select>
            </div>

            <div className="contact-form-group">
              <label htmlFor="contact-message">Message <span className="req">*</span></label>
              <textarea
                id="contact-message"
                rows="4"
                value={message}
                onChange={(e) => {
                  setMessage(e.target.value);
                  if (errors.message) setErrors((prev) => ({ ...prev, message: null }));
                }}
                placeholder="Tell us what you loved or what we can improve..."
                className={errors.message ? 'has-error' : ''}
                aria-invalid={!!errors.message}
                aria-describedby={errors.message ? 'contact-message-error' : undefined}
              />
              {errors.message && <span id="contact-message-error" className="form-err-msg"><AlertCircle size={12} /> {errors.message}</span>}
            </div>

            {submitError && (
              <div className="form-err-msg" role="alert" style={{ marginBottom: '0.75rem' }}>
                <AlertCircle size={14} />{' '}
                <span>
                  {submitError}{' '}
                  <a href={`mailto:${CONTACT_EMAIL}`} className="contact-email-link">
                    {CONTACT_EMAIL}
                  </a>
                </span>
              </div>
            )}

            <button type="submit" className="btn-primary contact-submit-btn" disabled={submitting}>
              <Send size={15} />
              <span>{submitting ? 'Transmitting Message...' : 'Send Message'}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
