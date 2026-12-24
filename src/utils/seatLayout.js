import { buildScreenSpec, resolveTheaterScreens } from '../data/theaterLayouts.js';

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

export const DEFAULT_SEAT_LAYOUT = buildScreenSpec({
  id: 'default-screen-1',
  name: 'Screen 1',
  formatTag: '4K Laser • Dolby Atmos',
  isVerifiedVenueSpec: false,
  specNote: 'Standard auditorium layout (96 seats)',
  screenWidthMeters: 12.2,
  blocks: [
    { rows: ['A', 'B'], tier: 'Front Row', tierId: 'front', tierType: 'standard', priceInr: 130, segments: [6, null, 6] },
    { rows: ['C', 'D', 'E', 'F'], tier: 'Executive', tierId: 'executive', tierType: 'executive', priceInr: 190, segments: [6, null, 6] },
    { rows: ['G', 'H'], tier: 'Royal Balcony', tierId: 'balcony', tierType: 'balcony', priceInr: 260, segments: [6, null, 6] },
  ],
});

export function getTheaterScreens(theater) {
  return resolveTheaterScreens(theater, DEFAULT_SEAT_LAYOUT);
}

export function getTheaterSeatLayout(theater, screenIdOrIndex = 0) {
  const screens = getTheaterScreens(theater);
  if (typeof screenIdOrIndex === 'number') {
    return screens[screenIdOrIndex] || screens[0] || DEFAULT_SEAT_LAYOUT;
  }
  const found = screens.find((s) => s.id === screenIdOrIndex);
  return found || screens[0] || DEFAULT_SEAT_LAYOUT;
}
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

export function getPriceRangeLabel(dimension = '2D', layout = DEFAULT_SEAT_LAYOUT) {
  const rows = layout?.rows?.length ? layout.rows : SEAT_ROWS;
  const prices = rows.map((r) => getSeatTierPrice(r.priceInr, dimension));
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  return `₹${min} – ₹${max}`;
}

export function getSeatTierSummary(seatIds = [], dimension = '2D', layout = DEFAULT_SEAT_LAYOUT) {
  const groups = new Map();
  for (const id of seatIds) {
    const parsed = parseSeatId(id, layout);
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

/**
 * Normalizes a seat ID string for persistence across varying auditorium sizes (rows A-Z, cols 1-45).
 */
export function normalizeBookableSeatId(seatId) {
  if (typeof seatId !== 'string') return null;
  const match = seatId.trim().toUpperCase().match(/^([A-Z])(\d{1,2})$/);
  if (!match) return null;
  const rowLetter = match[1];
  const colNumber = Number(match[2]);
  if (rowLetter > 'Y' || colNumber < 1 || colNumber > 45) return null;
  return `${rowLetter}${colNumber}`;
}

export function parseSeatId(seatId, layout = DEFAULT_SEAT_LAYOUT) {
  if (typeof seatId !== 'string') return null;
  const clean = seatId.trim().toUpperCase();
  const activeLayout = layout?.seatById ? layout : DEFAULT_SEAT_LAYOUT;
  const entry = activeLayout.seatById.get(clean);
  if (!entry) return null;
  const rowObj = activeLayout.rows[entry.rowIndex];
  return {
    seatId: entry.seatId,
    rowLetter: entry.rowLetter,
    rowIndex: entry.rowIndex,
    colNumber: entry.colNumber,
    unitX: entry.unitX,
    tier: rowObj,
  };
}

export function getSeatPrice(seatId, dimension = '2D', layout = DEFAULT_SEAT_LAYOUT) {
  const parsed = parseSeatId(seatId, layout);
  return parsed ? getSeatTierPrice(parsed.tier.priceInr, dimension) : 0;
}

export function calculateSeatsTotal(seatIds = [], dimension = '2D', layout = DEFAULT_SEAT_LAYOUT) {
  return seatIds.reduce((sum, id) => sum + getSeatPrice(id, dimension, layout), 0);
}

/**
 * Returns true if the seat falls within the auditorium's central Best View Zone.
 */
export function isBestViewZoneSeat(seatId, layout = DEFAULT_SEAT_LAYOUT) {
  const activeLayout = layout?.seatById ? layout : DEFAULT_SEAT_LAYOUT;
  const parsed = parseSeatId(seatId, activeLayout);
  if (!parsed) return false;
  if (activeLayout === DEFAULT_SEAT_LAYOUT) {
    const dx = Math.abs(parsed.colNumber - 6.5);
    return parsed.rowIndex >= 3 && parsed.rowIndex <= 5 && dx <= 2.5;
  }
  const minBestRow = Math.floor(activeLayout.rowCount * 0.35);
  const maxBestRow = Math.ceil(activeLayout.rowCount * 0.68);
  const centerUnit = activeLayout.maxUnits / 2;
  const distFromCenter = Math.abs(parsed.unitX - centerUnit);
  return parsed.rowIndex >= minBestRow && parsed.rowIndex <= maxBestRow && distFromCenter <= activeLayout.maxUnits * 0.24;
}

/**
 * Picks up to `count` contiguous available seats closest to the Best View Zone center.
 */
export function findBestSeats(count = 2, occupiedSeats = [], layout = DEFAULT_SEAT_LAYOUT) {
  const activeLayout = layout?.rows?.length ? layout : DEFAULT_SEAT_LAYOUT;
  const targetCount = Math.max(1, Math.min(MAX_SEATS_PER_BOOKING, Number(count) || 1));
  const occupied = new Set(occupiedSeats);
  const rowCount = activeLayout.rowCount || activeLayout.rows.length;
  const idealRow = Math.round(rowCount * 0.5);
  const centerUnit = (activeLayout.maxUnits || 13.25) / 2;

  const rowOrder = [...activeLayout.rows]
    .map((r) => r.rowIndex)
    .sort((a, b) => {
      const da = Math.abs(a - idealRow);
      const db = Math.abs(b - idealRow);
      if (da !== db) return da - db;
      return b - a;
    });

  let bestBlock = null;
  let bestPenalty = Infinity;

  for (let p = 0; p < rowOrder.length; p++) {
    const rIdx = rowOrder[p];
    const rowObj = activeLayout.rows[rIdx];
    const rowSeats = rowObj.seats || [];

    for (let startIdx = 0; startIdx <= rowSeats.length - targetCount; startIdx++) {
      const candidate = [];
      let blocked = false;
      let aisleSplits = 0;
      for (let offset = 0; offset < targetCount; offset++) {
        const s = rowSeats[startIdx + offset];
        if (occupied.has(s.seatId)) {
          blocked = true;
          break;
        }
        if (offset > 0) {
          const prev = rowSeats[startIdx + offset - 1];
          if (Math.abs(s.unitX - prev.unitX) > 1.3) aisleSplits += 1;
        }
        candidate.push(s.seatId);
      }
      if (blocked) continue;

      const blockCenterUnit = (rowSeats[startIdx].unitX + rowSeats[startIdx + targetCount - 1].unitX) / 2;
      const distFromCenter = Math.abs(blockCenterUnit - centerUnit);
      const penalty = p * 3.5 + distFromCenter + aisleSplits * 1.4;
      if (penalty < bestPenalty) {
        bestPenalty = penalty;
        bestBlock = candidate;
      }
    }
  }

  return bestBlock || [];
}

/**
 * Computes geometry dimensions for an auditorium layout shared between 2D & 3D renderers.
 */
export function getHallDimensionsForLayout(layout = DEFAULT_SEAT_LAYOUT) {
  const activeLayout = layout?.rows?.length ? layout : DEFAULT_SEAT_LAYOUT;
  const rowCount = activeLayout.rowCount || 8;
  const maxUnits = activeLayout.maxUnits || 13.25;
  const seatPitchX = maxUnits > 28 ? 0.66 : maxUnits > 20 ? 0.74 : 0.85;
  const rowPitchZ = rowCount > 18 ? 1.18 : rowCount > 12 ? 1.3 : 1.48;
  const riserStepY = rowCount > 16 ? 0.22 : 0.26;
  const frontRowZ = rowCount > 14 ? 4.0 : 3.6;
  const hallHalfW = Math.max(7.95, (maxUnits * seatPitchX) / 2 + 1.85);
  const lastRowZ = frontRowZ + (rowCount - 1) * rowPitchZ;
  const maxSeatY = (rowCount - 1) * riserStepY + 0.7;
  const hallDepth = Math.max(21, lastRowZ + 5.5);
  const screenW = Math.max(12.2, Math.min(hallHalfW * 1.56, Number(activeLayout.screenWidthMeters) || 14.5));
  const aspect = Number(activeLayout.aspectRatio) || 2.35;
  const screenH = Number((screenW / aspect).toFixed(2));
  const screenCenterY = Math.max(4.45, Math.min(6.4, screenH / 2 + 1.85));
  const ceilingY = Math.max(9.6, maxSeatY + 4.2, screenCenterY + screenH / 2 + 2.2);

  return {
    seatPitchX,
    rowPitchZ,
    riserStepY,
    frontRowZ,
    hallHalfW,
    hallDepth,
    lastRowZ,
    screenW,
    screenH,
    screenCenterY,
    ceilingY,
  };
}

/**
 * Returns world-space 3D seat coordinates {x, y, z} for any seat in a layout.
 */
export function getSeatWorldPosForLayout(rowIndex, colNumber, layout = DEFAULT_SEAT_LAYOUT) {
  const activeLayout = layout?.rows?.length ? layout : DEFAULT_SEAT_LAYOUT;
  const dims = getHallDimensionsForLayout(activeLayout);
  const rowObj = activeLayout.rows[rowIndex];
  const seatEntry = rowObj?.seats?.find((s) => s.colNumber === colNumber);

  const unitCenter = (activeLayout.maxUnits || 13.25) / 2;
  let worldX;
  if (seatEntry) {
    worldX = (seatEntry.unitX - unitCenter) * dims.seatPitchX;
  } else {
    const colOffset = colNumber - 6.5;
    const aisleGap = colNumber >= 7 ? 0.55 : -0.55;
    worldX = colOffset * dims.seatPitchX + aisleGap;
  }

  const worldZ = dims.frontRowZ + rowIndex * dims.rowPitchZ;
  const balconyExtra =
    rowObj?.tierType === 'balcony' || rowObj?.tierType === 'recliner'
      ? 0.42
      : rowIndex >= Math.floor(activeLayout.rowCount * 0.72)
      ? 0.32
      : 0;
  const worldY = rowIndex * dims.riserStepY + balconyExtra;

  return {
    x: Number(worldX.toFixed(3)),
    y: Number(worldY.toFixed(3)),
    z: Number(worldZ.toFixed(3)),
  };
}

/**
 * Computes realistic 3D viewing geometry from a given seat to the cinema screen.
 */
export function computeSeatViewMetrics(seatId, layout = DEFAULT_SEAT_LAYOUT) {
  const activeLayout = layout?.rows?.length ? layout : DEFAULT_SEAT_LAYOUT;
  const parsed =
    parseSeatId(seatId, activeLayout) ||
    parseSeatId(activeLayout.seats[Math.floor(activeLayout.seats.length / 2)]?.seatId || 'E6', activeLayout) ||
    parseSeatId('E6', DEFAULT_SEAT_LAYOUT);

  const { rowIndex, colNumber, tier, unitX } = parsed;
  const rowCount = activeLayout.rowCount || 8;
  const maxUnits = activeLayout.maxUnits || 13.25;

  const dx = unitX - maxUnits / 2;
  const normRow = rowCount > 1 ? (rowIndex / (rowCount - 1)) * 7 : 4; // map onto ~0..7 scale
  const normDx = (dx / Math.max(6, maxUnits / 2)) * 5.5;

  const horizontalAngleDeg =
    activeLayout === DEFAULT_SEAT_LAYOUT
      ? Math.round((colNumber - 6.5) * 4.2)
      : Math.round(normDx * 4.2);

  const verticalTiltDeg = Math.round((2.6 - normRow) * 4.2);

  const screenScale = Number((1.16 - normRow * 0.045 - Math.abs(normDx) * 0.012).toFixed(3));
  const rotateYDeg = Number((-normDx * 2.8).toFixed(1));
  const rotateXDeg = Number(((2.6 - normRow) * 2.4).toFixed(1));

  const inBestZone = isBestViewZoneSeat(parsed.seatId, activeLayout);
  let comfortLabel = 'Good Clear View';
  let comfortLevel = 'good';

  if (inBestZone) {
    comfortLabel = 'Best Center Seat';
    comfortLevel = 'sweet';
  } else if (normRow <= 1.3) {
    comfortLabel = 'Very Close Front Row (Look Up)';
    comfortLevel = 'close';
  } else if (normRow >= 5.2 || tier.tierType === 'balcony' || tier.tierType === 'recliner') {
    comfortLabel = 'Balcony Full Screen View';
    comfortLevel = 'balcony';
  } else if (Math.abs(normDx) >= 4.2) {
    comfortLabel = 'Side Corner View';
    comfortLevel = 'angled';
  }

  const rowPenalty = Math.abs(normRow - 4.2) * (normRow < 2 ? 12.5 : 5.5);
  const colPenalty = Math.abs(normDx) * 4.2;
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
    translateXPercent: Number((-normDx * 2.4).toFixed(1)),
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

export function buildShowtimeKey({ tmdbId, theaterId, showDate, slotId, dimension = '2D', language = '', screenId = '' }) {
  const base = `${Number(tmdbId)}:${String(theaterId)}:${String(showDate)}:${String(slotId)}`;
  const cleanDim = dimension === '3D' ? '3d' : '';
  const cleanLang = String(language || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12);
  const cleanScreen = String(screenId || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12);
  if (!cleanDim && !cleanLang && !cleanScreen) return base;
  return [base, cleanDim || '2d', cleanLang, cleanScreen].filter(Boolean).join(':');
}
