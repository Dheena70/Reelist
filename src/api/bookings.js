import { getSupabase } from '../lib/supabase.js';
import { sanitizeId, sanitizeMediaType } from './userData.js';
import { MAX_SEATS_PER_BOOKING, normalizeBookableSeatId, parseSeatId } from '../utils/seatLayout.js';

export function sanitizeSeatIds(rawSeats, layout = null) {
  if (!Array.isArray(rawSeats)) return [];
  const valid = [];
  const seen = new Set();
  for (const s of rawSeats) {
    const cleanId = layout ? parseSeatId(s, layout)?.seatId : normalizeBookableSeatId(s);
    if (cleanId && !seen.has(cleanId)) {
      seen.add(cleanId);
      valid.push(cleanId);
    }
    if (valid.length >= MAX_SEATS_PER_BOOKING) break;
  }
  return valid;
}

export function generateBookingCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 8; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `RL-${code}`;
}

/**
 * Fetch already-reserved seat IDs for a specific showtimeKey from public aggregate view
 * (Never exposes any user_id or booking ownership)
 */
export async function getOccupiedSeats(showtimeKey) {
  if (!showtimeKey || typeof showtimeKey !== 'string') {
    return { data: [], error: null };
  }
  const supabase = await getSupabase();
  if (!supabase) return { data: [], error: null };

  try {
    const { data, error } = await supabase
      .from('showtime_occupied_seats')
      .select('seat_id')
      .eq('showtime_key', showtimeKey);

    if (error) {
      // Gracefully return empty if showtimes_schema.sql has not been applied yet
      return { data: [], error: null };
    }

    return {
      data: Array.from(new Set((data || []).map((row) => row.seat_id).filter(Boolean))),
      error: null,
    };
  } catch {
    return { data: [], error: null };
  }
}

/**
 * Create a seat reservation hold in Supabase (public.seat_bookings)
 */
export async function createReservation({
  showtimeKey,
  tmdbId,
  mediaType = 'movie',
  movieTitle,
  theaterName,
  cityName,
  showLabel,
  seatIds,
  totalInr,
}) {
  const cleanId = sanitizeId(tmdbId);
  if (!cleanId) return { data: null, error: 'Invalid movie ID' };
  const cleanType = sanitizeMediaType(mediaType);
  const cleanSeats = sanitizeSeatIds(seatIds);
  if (cleanSeats.length === 0) {
    return { data: null, error: `Please select 1 to ${MAX_SEATS_PER_BOOKING} seats.` };
  }
  const cleanKey = typeof showtimeKey === 'string' ? showtimeKey.trim().slice(0, 160) : '';
  if (cleanKey.length < 3) return { data: null, error: 'Invalid showtime slot.' };

  const cleanTitle = typeof movieTitle === 'string' ? movieTitle.trim().slice(0, 200) : 'Movie';
  const cleanTheater = typeof theaterName === 'string' ? theaterName.trim().slice(0, 150) : 'Cinema';
  const cleanCity = typeof cityName === 'string' ? cityName.trim().slice(0, 80) : 'Tamil Nadu';
  const cleanShowLabel = typeof showLabel === 'string' ? showLabel.trim().slice(0, 80) : 'Showtime';
  const cleanTotal = Number.isInteger(Number(totalInr)) && Number(totalInr) >= 0 ? Number(totalInr) : 0;

  const supabase = await getSupabase();
  if (!supabase) return { data: null, error: 'Accounts & reservation backend is unavailable right now.' };

  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user?.id) {
      return { data: null, error: 'Please sign in to reserve seats.' };
    }

    const payload = {
      user_id: session.user.id,
      showtime_key: cleanKey,
      tmdb_id: cleanId,
      media_type: cleanType,
      movie_title: cleanTitle || 'Movie',
      theater_name: cleanTheater || 'Cinema',
      city_name: cleanCity || 'Tamil Nadu',
      show_label: cleanShowLabel || 'Showtime',
      seat_ids: cleanSeats,
      total_inr: cleanTotal,
      booking_code: generateBookingCode(),
      status: 'reserved',
      is_demo_hold: true,
    };

    const { data, error } = await supabase
      .from('seat_bookings')
      .insert(payload)
      .select('id, booking_code, showtime_key, tmdb_id, movie_title, theater_name, city_name, show_label, seat_ids, total_inr, status, is_demo_hold, created_at')
      .maybeSingle();

    if (error) {
      if (error.message?.includes('Seat already reserved')) {
        return { data: null, error: 'One or more selected seats were just reserved by another viewer. Please choose different seats.' };
      }
      if (error.message?.includes('Active reservation limit reached')) {
        return { data: null, error: 'You have reached the maximum of 10 active seat holds. Cancel an existing hold in your Profile first.' };
      }
      if (error.message?.includes('seat_bookings_seat_ids_check') || error.code === '23514') {
        return { data: null, error: 'Database seat limit needs to be updated to 12 seats. Please re-run supabase/showtimes_schema.sql in Supabase SQL Editor.' };
      }
      if (error.message?.includes('seat_bookings') || error.code === '42P01') {
        return { data: null, error: 'Seat reservations database table is not initialized yet. Ask the admin to run showtimes_schema.sql.' };
      }
      return { data: null, error: 'Could not complete seat reservation. Please try again.' };
    }

    return { data: data || payload, error: null };
  } catch {
    return { data: null, error: 'Could not complete seat reservation. Please try again.' };
  }
}

/**
 * Fetch the signed-in user's seat reservations
 */
export async function getMyReservations() {
  const supabase = await getSupabase();
  if (!supabase) return { data: [], error: null };

  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user?.id) return { data: [], error: null };

    const { data, error } = await supabase
      .from('seat_bookings')
      .select('id, booking_code, showtime_key, tmdb_id, media_type, movie_title, theater_name, city_name, show_label, seat_ids, total_inr, status, is_demo_hold, created_at')
      .eq('user_id', session.user.id)
      .order('created_at', { ascending: false })
      .limit(20);

    if (error) return { data: [], error: null };
    return { data: data || [], error: null };
  } catch {
    return { data: [], error: null };
  }
}

/**
 * Cancel an active seat reservation hold owned by the user
 */
export async function cancelReservation(bookingId) {
  if (!bookingId) return { success: false, error: 'Missing booking ID' };
  const supabase = await getSupabase();
  if (!supabase) return { success: false, error: 'Database unavailable' };

  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user?.id) return { success: false, error: 'Not authenticated' };

    const { error } = await supabase
      .from('seat_bookings')
      .update({ status: 'cancelled' })
      .eq('id', bookingId)
      .eq('user_id', session.user.id);

    if (error) return { success: false, error: error.message };
    return { success: true, error: null };
  } catch (err) {
    return { success: false, error: err?.message || 'Failed to cancel reservation' };
  }
}
