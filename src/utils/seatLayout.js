// Seat Grid Layout & Screen View Perspective Math

export const SEAT_ROWS = [
  { row: 'A', tier: 'Front Row', tierId: 'front', priceInr: 130 },
  { row: 'B', tier: 'Front Row', tierId: 'front', priceInr: 130 },
  { row: 'C', tier: 'Executive', tierId: 'executive', priceInr: 190 },
  { row: 'D', tier: 'Executive', tierId: 'executive', priceInr: 190 },
  { row: 'E', tier: 'Executive', tierId: 'executive', priceInr: 190 },
  { row: 'F', tier: 'Executive', tierId: 'executive', priceInr: 190 },
  { row: 'G', tier: 'Royal Balcony', tierId: 'balcony', priceInr: 260 },
  { row: 'H', tier: 'Royal Balcony', tierId: 'balcony', priceInr: 260 },
];

export const COLS_PER_ROW = 12; // Seats 1..6 (Left), aisle, Seats 7..12 (Right)
export const MAX_SEATS_PER_BOOKING = 12;
export const GLASS_3D_SURCHARGE_INR = 30;
export const MOVIE_EXPERIENCE_FORMATS = ['2D', '3D'];
export const DEFAULT_SHOW_SLOTS = [
  { id: '1030', time: '10:30 AM', label: 'Morning', format: '2D' },
  { id: '1415', time: '02:15 PM', label: 'Matinee', format: 'Dolby Atmos' },
  { id: '1845', time: '06:45 PM', label: 'Evening', format: 'Dolby Atmos' },
  { id: '2215', time: '10:15 PM', label: 'Night', format: '4K Laser' },
];

const LANG_CODE_TO_LABEL = {
  ta: 'Tamil',
  en: 'English',
  hi: 'Hindi',
  te: 'Telugu',
  ml: 'Malayalam',
  kn: 'Kannada',
  ja: 'Japanese',
  ko: 'Korean',
  fr: 'French',
  es: 'Spanish',
};

/**
 * Resolves available theatrical languages and 2D/3D experience options for a movie.
 */
export function getMovieLanguageFormatOptions(movie) {
  const seen = new Set();
  const options = [];
  const addLang = (code, label) => {
    const cleanLabel = String(label || '').trim();
    if (!cleanLabel) return;
    const key = cleanLabel.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    options.push({
      code: String(code || key.slice(0, 2)).toLowerCase(),
      label: cleanLabel,
      formats: ['2D', '3D'],
    });
  };

  const origCode = String(movie?.original_language || 'en').toLowerCase();
  addLang(origCode, LANG_CODE_TO_LABEL[origCode] || origCode.toUpperCase());

  if (Array.isArray(movie?.spoken_languages)) {
    movie.spoken_languages.forEach((l) => {
      const code = String(l?.iso_639_1 || '').toLowerCase();
      addLang(code, LANG_CODE_TO_LABEL[code] || l?.english_name || l?.name);
    });
  }

  // Ensure key Indian theatrical dubs (Tamil, English, Hindi) are always offered for cinema booking
  addLang('ta', 'Tamil');
  addLang('en', 'English');
  addLang('hi', 'Hindi');

  return options;
}

export function getSeatTierPrice(basePriceInr, dimension = '2D') {
  const base = Number(basePriceInr) || 0;
  return dimension === '3D' ? base + GLASS_3D_SURCHARGE_INR : base;
}

export function getSlotFormatLabel(slot, dimension = '2D') {
  const raw = String(slot?.format || '2D').trim();
  const cleanDim = dimension === '3D' ? '3D' : '2D';
  if (!raw || /^2d$/i.test(raw) || /^3d$/i.test(raw)) {
    return cleanDim;
  }
  const withoutDim = raw.replace(/\b(2D|3D)\b/gi, '').replace(/\s{2,}/g, ' ').trim();
  return withoutDim ? `${cleanDim} • ${withoutDim}` : cleanDim;
}

export const SNACK_COMBOS = [
  {
    id: 'salted-popcorn',
    name: 'Classic Salted Popcorn (Large)',
    desc: 'Freshly popped theater butter tub',
    priceInr: 180,
    tag: 'Bestseller',
  },
  {
    id: 'nachos-cola',
    name: 'Cheese Nachos + Cola Combo',
    desc: 'Crispy tortilla chips, jalapeno dip & 500ml beverage',
    priceInr: 260,
    tag: 'Combo',
  },
  {
    id: 'caramel-duo',
    name: 'Caramel Popcorn + 2 Cold Drinks',
    desc: 'Sharing caramel tub + two 450ml chilled drinks',
    priceInr: 340,
    tag: 'Value Pack',
  },
  {
    id: 'samosa-coffee',
    name: 'Crispy Samosa (2 pcs) + Filter Coffee',
    desc: 'Classic South Indian interval treat',
    priceInr: 120,
    tag: 'Local Favorite',
  },
];

export function getPriceRangeLabel(dimension = '2D') {
  const prices = SEAT_ROWS.map((r) => getSeatTierPrice(r.priceInr, dimension));
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  return `₹${min} – ₹${max}`;
}

export function getSeatTierSummary(seatIds = [], dimension = '2D') {
  const groups = new Map();
  for (const id of seatIds) {
    const parsed = parseSeatId(id);
    if (!parsed) continue;
    const key = parsed.tier.tierId;
    const unitPrice = getSeatTierPrice(parsed.tier.priceInr, dimension);
    if (!groups.has(key)) {
      groups.set(key, {
        tierId: key,
        tier: parsed.tier.tier,
        basePrice: parsed.tier.priceInr,
        glassFee: dimension === '3D' ? GLASS_3D_SURCHARGE_INR : 0,
        unitPrice,
        seats: [],
        subtotal: 0,
      });
    }
    const g = groups.get(key);
    g.seats.push(parsed.seatId);
    g.subtotal += unitPrice;
  }
  return Array.from(groups.values());
}

export function parseSeatId(seatId) {
  if (typeof seatId !== 'string') return null;
  const match = seatId.trim().toUpperCase().match(/^([A-H])(\d{1,2})$/);
  if (!match) return null;
  const rowLetter = match[1];
  const colNumber = Number(match[2]);
  if (colNumber < 1 || colNumber > COLS_PER_ROW) return null;
  const rowIndex = SEAT_ROWS.findIndex((r) => r.row === rowLetter);
  if (rowIndex === -1) return null;
  return {
    seatId: `${rowLetter}${colNumber}`,
    rowLetter,
    rowIndex,
    colNumber,
    tier: SEAT_ROWS[rowIndex],
  };
}

export function getSeatPrice(seatId, dimension = '2D') {
  const parsed = parseSeatId(seatId);
  return parsed ? getSeatTierPrice(parsed.tier.priceInr, dimension) : 0;
}

export function calculateSeatsTotal(seatIds = [], dimension = '2D') {
  return seatIds.reduce((sum, id) => sum + getSeatPrice(id, dimension), 0);
}

/**
 * Returns true if the seat falls within the auditorium's central Best View Zone
 * (Executive rows D–F, center-aligned columns 4–9).
 */
export function isBestViewZoneSeat(seatId) {
  const parsed = parseSeatId(seatId);
  if (!parsed) return false;
  const dx = Math.abs(parsed.colNumber - 6.5);
  return parsed.rowIndex >= 3 && parsed.rowIndex <= 5 && dx <= 2.5;
}

/**
 * Picks up to `count` contiguous available seats closest to the Best View Zone center.
 */
export function findBestSeats(count = 2, occupiedSeats = []) {
  const targetCount = Math.max(1, Math.min(MAX_SEATS_PER_BOOKING, Number(count) || 1));
  const occupied = new Set(occupiedSeats);
  // Row priority: E, D, F, C, G, B, H, A (indices 4, 3, 5, 2, 6, 1, 7, 0)
  const rowPriority = [4, 3, 5, 2, 6, 1, 7, 0];

  let bestBlock = null;
  let bestPenalty = Infinity;

  for (let p = 0; p < rowPriority.length; p++) {
    const rIdx = rowPriority[p];
    const rowLetter = SEAT_ROWS[rIdx].row;

    for (let startCol = 1; startCol <= COLS_PER_ROW - targetCount + 1; startCol++) {
      const candidate = [];
      let blocked = false;
      for (let offset = 0; offset < targetCount; offset++) {
        const id = `${rowLetter}${startCol + offset}`;
        if (occupied.has(id)) {
          blocked = true;
          break;
        }
        candidate.push(id);
      }
      if (blocked) continue;

      const blockCenter = startCol + (targetCount - 1) / 2;
      const distFromCenter = Math.abs(blockCenter - 6.5);
      // Slight preference against splitting the center aisle (between 6 and 7) only when equal
      const splitsAisle = startCol <= 6 && startCol + targetCount - 1 >= 7 ? 0.35 : 0;
      const penalty = p * 3.5 + distFromCenter + splitsAisle;
      if (penalty < bestPenalty) {
        bestPenalty = penalty;
        bestBlock = candidate;
      }
    }
  }

  return bestBlock || [];
}

/**
 * Computes realistic 3D viewing geometry from a given seat to the cinema screen.
 * Row A (index 0) is closest to the screen; Row H (index 7) is elevated Royal Balcony.
 * Columns 1..12 center around 6.5.
 */
export function computeSeatViewMetrics(seatId) {
  const parsed = parseSeatId(seatId) || parseSeatId('E6');
  const { rowIndex, colNumber, tier } = parsed;

  // Horizontal offset (-5.5 to +5.5 from center aisle)
  const dx = colNumber - 6.5;
  // Lateral angle in degrees (negative = sitting left, looking right)
  const horizontalAngleDeg = Math.round(dx * 4.2);

  // Vertical tilt: front rows tilt chin UP (+deg), mid rows ~0, balcony tilts gently DOWN (-deg)
  const verticalTiltDeg = Math.round((2.6 - rowIndex) * 4.2);

  // Apparent screen scale factor (front row fills FOV, back row is compact panoramic)
  const screenScale = Number((1.16 - rowIndex * 0.045 - Math.abs(dx) * 0.012).toFixed(3));

  // CSS 3D rotation to simulate looking at the flat screen from that seat's perspective
  const rotateYDeg = Number((-dx * 2.8).toFixed(1));
  const rotateXDeg = Number(((2.6 - rowIndex) * 2.4).toFixed(1));

  // Comfort rating
  const isHorizontalSweet = Math.abs(dx) <= 2.5;
  const isVerticalSweet = rowIndex >= 3 && rowIndex <= 5;
  const inBestZone = isHorizontalSweet && isVerticalSweet;
  let comfortLabel = 'Good Clear View';
  let comfortLevel = 'good';

  if (inBestZone) {
    comfortLabel = 'Best Center Seat';
    comfortLevel = 'sweet';
  } else if (rowIndex <= 1) {
    comfortLabel = 'Very Close Front Row (Look Up)';
    comfortLevel = 'close';
  } else if (rowIndex >= 6) {
    comfortLabel = 'Balcony Full Screen View';
    comfortLevel = 'balcony';
  } else if (Math.abs(dx) >= 4.5) {
    comfortLabel = 'Side Corner View';
    comfortLevel = 'angled';
  }

  // Overall View Score (0-100): ideal row ~4.2 (E), center col 6.5
  const rowPenalty = Math.abs(rowIndex - 4.2) * (rowIndex < 2 ? 12.5 : 5.5);
  const colPenalty = Math.abs(dx) * 4.2;
  const viewScore = Math.max(32, Math.min(99, Math.round(98 - rowPenalty - colPenalty)));

  return {
    seatId: parsed.seatId,
    tierName: tier.tier,
    priceInr: tier.priceInr,
    horizontalAngleDeg,
    verticalTiltDeg,
    screenScale,
    rotateXDeg,
    rotateYDeg,
    translateXPercent: Number((-dx * 2.4).toFixed(1)),
    comfortLabel,
    comfortLevel,
    viewScore,
    inBestZone,
  };
}

export function toLocalDateIso(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseSlotMinutes(slot) {
  const rawTime = typeof slot === 'string' ? slot : slot?.time;
  if (typeof rawTime === 'string') {
    const match = rawTime.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (match) {
      let hours = Number(match[1]);
      const minutes = Number(match[2]);
      const period = match[3].toUpperCase();
      if (period === 'PM' && hours !== 12) hours += 12;
      if (period === 'AM' && hours === 12) hours = 0;
      if (hours >= 0 && hours < 24 && minutes >= 0 && minutes < 60) {
        return hours * 60 + minutes;
      }
    }
  }
  const slotId = typeof slot === 'object' ? String(slot?.id || '') : '';
  if (/^\d{4}$/.test(slotId)) {
    const hours = Number(slotId.slice(0, 2));
    const minutes = Number(slotId.slice(2, 4));
    if (hours >= 0 && hours < 24 && minutes >= 0 && minutes < 60) {
      return hours * 60 + minutes;
    }
  }
  return null;
}

/**
 * Returns true if the showtime slot has not started yet for the selected local date.
 * For future dates (tomorrow onwards), all showtime slots are available.
 */
export function isShowSlotAvailable(slot, showDate, now = new Date()) {
  const todayIso = toLocalDateIso(now);
  const targetDate = String(showDate || todayIso).trim();
  if (targetDate < todayIso) return false;
  if (targetDate > todayIso) return true;

  const slotMinutes = parseSlotMinutes(slot);
  if (slotMinutes === null) return true;

  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  return nowMinutes < slotMinutes;
}

export function getAvailableShowSlots(slots = DEFAULT_SHOW_SLOTS, showDate, now = new Date()) {
  if (!Array.isArray(slots)) return [];
  return slots.filter((slot) => isShowSlotAvailable(slot, showDate, now));
}

export function getUpcomingShowDates(baseDate = new Date(), count = 5) {
  const days = [];
  for (let i = 0; i < count; i++) {
    const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() + i);
    const iso = toLocalDateIso(d);
    const weekday = i === 0 ? 'TODAY' : i === 1 ? 'TOM' : d.toLocaleDateString('en-IN', { weekday: 'short' }).toUpperCase();
    const dayNum = d.toLocaleDateString('en-IN', { day: '2-digit' });
    const month = d.toLocaleDateString('en-IN', { month: 'short' }).toUpperCase();
    const label =
      i === 0
        ? 'Today'
        : i === 1
        ? 'Tomorrow'
        : d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
    days.push({ iso, weekday, dayNum, month, label });
  }
  return days;
}

export function sortSeatIds(seatIds = []) {
  return [...(Array.isArray(seatIds) ? seatIds : [])].sort((a, b) => {
    const rowA = String(a).charAt(0);
    const rowB = String(b).charAt(0);
    if (rowA !== rowB) return rowA.localeCompare(rowB);
    const numA = parseInt(String(a).slice(1), 10) || 0;
    const numB = parseInt(String(b).slice(1), 10) || 0;
    return numA - numB;
  });
}

export function buildShowtimeKey({ tmdbId, theaterId, showDate, slotId, dimension = '2D', language = '' }) {
  const base = `${Number(tmdbId)}:${String(theaterId)}:${String(showDate)}:${String(slotId)}`;
  const cleanDim = dimension === '3D' ? '3d' : '';
  const cleanLang = String(language || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12);
  if (!cleanDim && !cleanLang) return base;
  return [base, cleanDim || '2d', cleanLang].filter(Boolean).join(':');
}
