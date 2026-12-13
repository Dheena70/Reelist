import { getSupabase } from '../lib/supabase.js';

export const ALLOWED_CONTACT_TOPICS = [
  'Feedback',
  'Movie Request',
  'Showtimes',
  'Partnership',
  'Other',
];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

/**
 * Submit a contact or support inquiry to Supabase (public.contact_messages).
 * Uses insert-only RLS so both guests (user_id: null) and signed-in users can submit
 * without exposing submitted inquiries back to client queries.
 */
export async function submitContactMessage({ name, email, topic, message }) {
  const cleanName = sanitizeContactName(name);
  const cleanEmail = sanitizeContactEmail(email);
  const cleanTopic = sanitizeContactTopic(topic);
  const cleanMessage = sanitizeContactMessage(message);

  if (!cleanName) {
    return { success: false, data: null, error: 'Please enter your name.' };
  }
  if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
    return { success: false, data: null, error: 'Please provide a valid email address.' };
  }
  if (cleanMessage.length < 10) {
    return { success: false, data: null, error: 'Message must be at least 10 characters long.' };
  }

  const supabase = await getSupabase();
  if (!supabase) {
    return {
      success: false,
      data: null,
      error: 'Support service is currently unavailable. Please email us directly.',
    };
  }

  try {
    let userId = null;
    try {
      const { data: { session } } = await supabase.auth.getSession();
      userId = session?.user?.id || null;
    } catch {
      userId = null;
    }

    const payload = {
      user_id: userId,
      name: cleanName,
      email: cleanEmail,
      topic: cleanTopic,
      message: cleanMessage,
    };

    const { error } = await supabase
      .from('contact_messages')
      .insert(payload);

    if (error) {
      if (error.message?.includes('Contact inquiry rate limit reached')) {
        return {
          success: false,
          data: null,
          error: 'Too many messages sent from this email recently. Please try again later.',
        };
      }
      return {
        success: false,
        data: null,
        error: 'Could not send your message right now. Please try again or email us directly.',
      };
    }

    return {
      success: true,
      data: {
        name: cleanName,
        email: cleanEmail,
        topic: cleanTopic,
        message: cleanMessage,
      },
      error: null,
    };
  } catch {
    return {
      success: false,
      data: null,
      error: 'Could not send your message right now. Please try again or email us directly.',
    };
  }
}
