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
export const MAX_SEATS_PER_BOOKING = 6;
export const DEFAULT_SHOW_SLOTS = [
  { id: '1030', time: '10:30 AM', label: 'Morning', format: '2D' },
  { id: '1415', time: '02:15 PM', label: 'Matinee', format: 'Dolby Atmos' },
  { id: '1845', time: '06:45 PM', label: 'Evening', format: 'Dolby Atmos' },
  { id: '2215', time: '10:15 PM', label: 'Night', format: '4K Laser' },
];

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

export function getSeatPrice(seatId) {
  const parsed = parseSeatId(seatId);
  return parsed ? parsed.tier.priceInr : 0;
}

export function calculateSeatsTotal(seatIds = []) {
  return seatIds.reduce((sum, id) => sum + getSeatPrice(id), 0);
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
  let comfortLabel = 'Balanced Standard View';
  let comfortLevel = 'good';

  if (isHorizontalSweet && isVerticalSweet) {
    comfortLabel = 'Prime Center Sweet Spot';
    comfortLevel = 'sweet';
  } else if (rowIndex <= 1) {
    comfortLabel = 'Ultra-Close Front Perspective (Upward Tilt)';
    comfortLevel = 'close';
  } else if (rowIndex >= 6) {
    comfortLabel = 'Elevated Panoramic Balcony View';
    comfortLevel = 'balcony';
  } else if (Math.abs(dx) >= 4.5) {
    comfortLabel = 'Side-Angle View';
    comfortLevel = 'angled';
  }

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
  };
}

export function buildShowtimeKey({ tmdbId, theaterId, showDate, slotId }) {
  return `${Number(tmdbId)}:${String(theaterId)}:${String(showDate)}:${String(slotId)}`;
}
