export const ALLOWED_CONTACT_TOPICS = [
  'Feedback',
  'Movie Request',
  'Showtimes',
  'Partnership',
  'Other',
];

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function sanitizeContactName(raw) {
  if (typeof raw !== 'string') return '';
  return raw.trim().slice(0, 100);
}

export function sanitizeContactEmail(raw) {
  if (typeof raw !== 'string') return '';
  return raw.trim().slice(0, 254);
}

export function sanitizeContactTopic(raw) {
  if (typeof raw !== 'string') return 'Other';
  return ALLOWED_CONTACT_TOPICS.includes(raw) ? raw : 'Other';
}

export function sanitizeContactMessage(raw) {
  if (typeof raw !== 'string') return '';
  return raw.trim().slice(0, 5000);
}

export function sanitizeReferenceCode(raw) {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.trim().toUpperCase().slice(0, 24);
  return /^RL-[A-Z0-9]{4,16}$/.test(cleaned) ? cleaned : '';
}

export function createContactReferenceCode() {
  return `RL-${Math.floor(100000 + Math.random() * 900000)}`;
}

export function validateContactSubmission({ name, email, topic, message, referenceCode } = {}) {
  const cleanName = sanitizeContactName(name);
  const cleanEmail = sanitizeContactEmail(email);
  const cleanTopic = sanitizeContactTopic(topic);
  const cleanMessage = sanitizeContactMessage(message);
  const cleanRef = sanitizeReferenceCode(referenceCode);

  if (!cleanName) {
    return { valid: false, error: 'Please enter your name.', data: null };
  }
  if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
    return { valid: false, error: 'Please provide a valid email address.', data: null };
  }
  if (cleanMessage.length < 10) {
    return { valid: false, error: 'Message must be at least 10 characters long.', data: null };
  }

  return {
    valid: true,
    error: null,
    data: {
      name: cleanName,
      email: cleanEmail,
      topic: cleanTopic,
      message: cleanMessage,
      referenceCode: cleanRef,
    },
  };
}
