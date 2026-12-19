import { getSupabase } from '../lib/supabase.js';
import {
  ALLOWED_CONTACT_TOPICS,
  sanitizeContactName,
  sanitizeContactEmail,
  sanitizeContactTopic,
  sanitizeContactMessage,
  validateContactSubmission,
  createContactReferenceCode,
} from '../utils/contactValidation.js';

export {
  ALLOWED_CONTACT_TOPICS,
  sanitizeContactName,
  sanitizeContactEmail,
  sanitizeContactTopic,
  sanitizeContactMessage,
};

async function dispatchContactEmailNotification({ name, email, topic, message, referenceCode }) {
  if (typeof fetch !== 'function') {
    return { delivered: false };
  }
  try {
    const res = await fetch('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, topic, message, referenceCode }),
    });
    if (!res || !res.ok) {
      return { delivered: false };
    }
    const payload = await res.json().catch(() => null);
    return { delivered: Boolean(payload?.delivered) };
  } catch {
    return { delivered: false };
  }
}

/**
 * Submit a contact or support inquiry to Supabase (public.contact_messages)
 * and forward an email notification via /api/contact (Resend serverless endpoint).
 */
export async function submitContactMessage({ name, email, topic, message }) {
  const validation = validateContactSubmission({ name, email, topic, message });
  if (!validation.valid) {
    return { success: false, data: null, error: validation.error };
  }

  const { name: cleanName, email: cleanEmail, topic: cleanTopic, message: cleanMessage } = validation.data;
  const referenceCode = createContactReferenceCode();

  const supabase = await getSupabase();
  let storedInDb = false;
  let dbErrorMessage = '';

  if (supabase) {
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
        dbErrorMessage = 'Could not send your message right now. Please try again or email us directly.';
      } else {
        storedInDb = true;
      }
    } catch {
      dbErrorMessage = 'Could not send your message right now. Please try again or email us directly.';
    }
  } else {
    dbErrorMessage = 'Support service is currently unavailable. Please email us directly.';
  }

  const { delivered: emailDelivered } = await dispatchContactEmailNotification({
    name: cleanName,
    email: cleanEmail,
    topic: cleanTopic,
    message: cleanMessage,
    referenceCode,
  });

  if (!storedInDb && !emailDelivered) {
    return {
      success: false,
      data: null,
      error: dbErrorMessage || 'Could not send your message right now. Please try again or email us directly.',
    };
  }

  return {
    success: true,
    data: {
      name: cleanName,
      email: cleanEmail,
      topic: cleanTopic,
      message: cleanMessage,
      referenceCode,
      storedInDb,
      emailDelivered,
    },
    error: null,
  };
}
