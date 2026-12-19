import { useEffect } from 'react';
import { CheckCircle2, Home } from 'lucide-react';
import { CONTACT_EMAIL } from '../config/constants.js';

export default function ThankYouModal({ submissionData, onClose, onReturnHome }) {
  const refCode = submissionData?.referenceCode || 'RL-LOGGED';
  const emailDelivered = Boolean(submissionData?.emailDelivered);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div className="modal-scrim" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="thank-you-title">
      <div className="thank-you-card" onClick={(e) => e.stopPropagation()}>
        <div className="thank-you-confetti-circle" aria-hidden="true">
          <CheckCircle2 size={48} className="thank-you-check-icon" />
        </div>

        <p className="thank-you-eyebrow">Message Received</p>
        <h2 id="thank-you-title" className="thank-you-title">Thank You for Reaching Out!</h2>
        <p className="thank-you-desc">
          We&apos;ve received your note{submissionData?.name ? `, ${submissionData.name}` : ''}.{' '}
          {emailDelivered ? (
            <>
              A notification has been forwarded to{' '}
              <a href={`mailto:${CONTACT_EMAIL}`} className="contact-email-link">
                {CONTACT_EMAIL}
              </a>
              , and any follow-up will be sent to <strong>{submissionData?.email || 'your email'}</strong>.
            </>
          ) : (
            <>
              Your inquiry is saved in our support queue for review, and any reply will go to{' '}
              <strong>{submissionData?.email || 'your email'}</strong>. For urgent requests, email{' '}
              <a href={`mailto:${CONTACT_EMAIL}`} className="contact-email-link">
                {CONTACT_EMAIL}
              </a>
              .
            </>
          )}
        </p>

        <div className="thank-you-ref-box">
          <span className="thank-you-ref-label">Reference ID</span>
          <span className="thank-you-ref-code">{refCode}</span>
        </div>

        <div className="thank-you-actions">
          <button
            type="button"
            className="btn-primary thank-you-btn"
            onClick={() => {
              onClose();
              if (onReturnHome) onReturnHome();
            }}
          >
            <Home size={15} />
            <span>Return to Explore</span>
          </button>
        </div>
      </div>
    </div>
  );
}
