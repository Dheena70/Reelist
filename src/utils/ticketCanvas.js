import { getSeatTierSummary } from './seatLayout.js';
import { LIVE_EVENTS } from '../data/events.js';

/**
 * Deterministically builds a 21x21 QR-style visual matrix (with 3 finder patterns)
 * for a Reelist booking code.
 */
export function buildQrMatrix(code = 'RL-PREVIEW', size = 21) {
  const matrix = Array.from({ length: size }, () => Array(size).fill(false));

  const placeFinder = (startR, startC) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const isCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        matrix[startR + r][startC + c] = isBorder || isCenter;
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  let seed = 2166136261;
  const src = String(code || 'REELIST');
  for (let i = 0; i < src.length; i++) {
    seed ^= src.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inTopLeft = r < 8 && c < 8;
      const inTopRight = r < 8 && c >= size - 8;
      const inBottomLeft = r >= size - 8 && c < 8;
      if (inTopLeft || inTopRight || inBottomLeft) continue;

      if (r === 6 || c === 6) {
        matrix[r][c] = (r + c) % 2 === 0;
        continue;
      }

      seed ^= (r * 31 + c * 17 + 7);
      seed = Math.imul(seed, 16777619);
      matrix[r][c] = ((seed >>> 16) & 1) === 1;
    }
  }

  return matrix;
}

export function getReservationDisplayInfo(booking) {
  const seats = Array.isArray(booking?.seat_ids) ? booking.seat_ids : [];
  const isEventPass = String(booking?.showtime_key || '').startsWith('evt_');
  const passCount = Math.max(1, seats.length || 1);
  const labelRaw = String(booking?.show_label || '');
  const tierMatch = labelRaw.match(/\(([^)]+)\)\s*$/);
  const tierName = tierMatch ? tierMatch[1].trim() : '';

  if (isEventPass) {
    const passCountText = `${passCount} ${passCount === 1 ? 'Pass' : 'Passes'}`;
    return {
      isEventPass: true,
      badgeLabel: 'ACTIVE EVENT PASS',
      fieldLabel: 'Passes',
      valueText: tierName ? `${passCountText} (${tierName})` : passCountText,
      releasedSuffix: '(Passes Released)',
      passCount,
      tierName,
    };
  }

  return {
    isEventPass: false,
    badgeLabel: 'ACTIVE M-TICKET',
    fieldLabel: 'Seats',
    valueText: seats.join(', '),
    releasedSuffix: '(Seats Released)',
    passCount,
    tierName,
  };
}

/**
 * Resolves display metadata (language, date/time, tier summary) for downloadable PNG passes.
 */
export function resolveTicketCanvasMeta(booking, { languageLabel } = {}) {
  const seats = Array.isArray(booking?.seat_ids) ? booking.seat_ids : [];
  const displayInfo = getReservationDisplayInfo(booking);
  const { isEventPass, tierName } = displayInfo;
  const { dateTimeLine, formatLine } = formatTicketShowtime(booking?.show_label);

  let resolvedLanguage = languageLabel;
  if (!resolvedLanguage) {
    if (isEventPass) {
      const showKey = String(booking?.showtime_key || '');
      const matchedEvent =
        LIVE_EVENTS.find((evt) => showKey.startsWith(`${evt.id}_`)) ||
        LIVE_EVENTS.find((evt) => evt.title === booking?.movie_title);
      resolvedLanguage = matchedEvent?.language || 'Live Event';
    } else {
      resolvedLanguage = 'Tamil';
    }
  }

  const tiers = getSeatTierSummary(seats);
  const centerTitle = isEventPass ? 'LIVE EVENT PASS' : 'SCREEN 1';
  const countLine = isEventPass
    ? `${displayInfo.passCount} Pass${displayInfo.passCount === 1 ? '' : 'es'}`
    : `${seats.length || 1} Ticket${seats.length === 1 ? '' : 's'}`;
  const detailLine = isEventPass
    ? (tierName ? tierName.toUpperCase() : 'GENERAL PASS')
    : tiers.length > 0
    ? tiers.map((t) => `${t.tier.toUpperCase()} - ${t.seats.join(', ')}`).join(' | ')
    : seats.join(', ') || 'SEATS CONFIRMED';

  return {
    ...displayInfo,
    resolvedLanguage,
    dateTimeLine,
    formatLine,
    centerTitle,
    countLine,
    detailLine,
  };
}

/**
 * Formats e.g. "2026-12-15 • 06:45 PM (Dolby Atmos)" or "Sat, 19 Dec • 06:30 PM (Fan Zone Standing)"
 */
export function formatTicketShowtime(showLabel = '') {
  const raw = String(showLabel || '').trim();
  const dateMatch = raw.match(/(\d{4})-(\d{2})-(\d{2})/);
  const timeMatch = raw.match(/(\d{1,2}:\d{2}\s*(?:AM|PM))/i);
  const fmtMatch = raw.match(/\(([^)]+)\)\s*$/);

  let datePart = '';
  if (dateMatch) {
    const d = new Date(Number(dateMatch[1]), Number(dateMatch[2]) - 1, Number(dateMatch[3]));
    if (!isNaN(d.getTime())) {
      const weekday = d.toLocaleDateString('en-US', { weekday: 'short' });
      const day = d.toLocaleDateString('en-US', { day: '2-digit' });
      const month = d.toLocaleDateString('en-US', { month: 'short' });
      datePart = `${weekday}, ${day} ${month}`;
    }
  } else {
    const withoutFmt = fmtMatch ? raw.slice(0, fmtMatch.index).trim() : raw;
    const segments = withoutFmt.split(/\s*[•|]\s*/).filter(Boolean);
    if (segments.length >= 2) {
      datePart = segments[0];
    } else if (segments.length === 1 && !timeMatch) {
      datePart = segments[0];
    }
  }

  const timePart = timeMatch ? timeMatch[1] : '';
  const dateTimeLine = [datePart, timePart].filter(Boolean).join(' | ') || raw || 'Showtime Confirmed';
  const formatLine = fmtMatch ? fmtMatch[1] : '2D Digital';

  return { dateTimeLine, formatLine };
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function loadPosterCors(url) {
  return new Promise((resolve) => {
    if (!url || typeof Image === 'undefined') {
      resolve(null);
      return;
    }
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(null);
      }
    }, 2200);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(null);
    };
    img.src = url;
  });
}

function wrapTextLines(ctx, text, maxWidth) {
  const words = String(text || '').split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * Generates and downloads a crisp PNG M-Ticket pass (e.g. RL-ZPCQZVPY.png).
 */
export async function downloadTicketImage(booking, { posterUrl = null, languageLabel } = {}) {
  if (!booking) return false;
  if (typeof document === 'undefined') return false;

  const canvas = document.createElement('canvas');
  const ctx = typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
  if (!ctx) return false;

  const W = 760;
  const H = 1040;
  canvas.width = W;
  canvas.height = H;

  // Background
  ctx.fillStyle = '#0b0b0f';
  ctx.fillRect(0, 0, W, H);

  // Subtle gold top header bar
  ctx.fillStyle = '#e8b54d';
  ctx.font = '800 22px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText('REELIST', 56, 54);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 16px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText('DIGITAL M-TICKET PASS', 162, 53);

  // Perforated White Ticket Card
  const cardX = 56;
  const cardY = 82;
  const cardW = W - 112;
  const cardH = H - 134;
  const notchY = 420;

  ctx.save();
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 26);
  ctx.fillStyle = '#fbfaf6';
  ctx.fill();
  ctx.restore();

  // Top banner strip inside card
  drawRoundedRect(ctx, cardX + 26, cardY + 24, cardW - 52, 46, 12);
  ctx.fillStyle = '#fef3c7';
  ctx.fill();
  ctx.fillStyle = '#92400e';
  ctx.font = '700 16px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText('Present this M-Ticket Pass at the venue gate • Scan QR below', cardX + 46, cardY + 53);

  // Poster thumbnail
  const posterX = cardX + 30;
  const posterY = cardY + 96;
  const posterW = 138;
  const posterH = 204;

  const posterImg = await loadPosterCors(posterUrl);
  ctx.save();
  drawRoundedRect(ctx, posterX, posterY, posterW, posterH, 14);
  ctx.clip();
  if (posterImg) {
    ctx.drawImage(posterImg, posterX, posterY, posterW, posterH);
  } else {
    const grad = ctx.createLinearGradient(posterX, posterY, posterX + posterW, posterY + posterH);
    grad.addColorStop(0, '#1e293b');
    grad.addColorStop(1, '#0f172a');
    ctx.fillStyle = grad;
    ctx.fillRect(posterX, posterY, posterW, posterH);
    ctx.fillStyle = '#e8b54d';
    ctx.font = '800 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('REELIST', posterX + posterW / 2, posterY + posterH / 2);
    ctx.textAlign = 'left';
  }
  ctx.restore();

  // Movie / Event metadata beside poster
  const ticketMeta = resolveTicketCanvasMeta(booking, { languageLabel });
  const { dateTimeLine, formatLine, resolvedLanguage, centerTitle, countLine, detailLine } = ticketMeta;
  const infoX = posterX + posterW + 24;
  const maxInfoW = cardX + cardW - infoX - 54;

  ctx.fillStyle = '#0f172a';
  ctx.font = '800 30px system-ui, -apple-system, Segoe UI, sans-serif';
  const titleLines = wrapTextLines(ctx, booking.movie_title || 'Movie', maxInfoW).slice(0, 2);
  let textY = posterY + 34;
  for (const line of titleLines) {
    ctx.fillText(line, infoX, textY);
    textY += 36;
  }

  ctx.fillStyle = '#475569';
  ctx.font = '600 18px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText(`${resolvedLanguage} • ${formatLine}`, infoX, textY + 4);

  ctx.fillStyle = '#0f172a';
  ctx.font = '700 18px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText(dateTimeLine, infoX, textY + 40);

  ctx.fillStyle = '#334155';
  ctx.font = '600 17px system-ui, -apple-system, Segoe UI, sans-serif';
  const venueLines = wrapTextLines(
    ctx,
    `${booking.theater_name || 'Cinema'}, ${booking.city_name || 'Tamil Nadu'}`,
    maxInfoW
  ).slice(0, 2);
  let venueY = textY + 72;
  for (const line of venueLines) {
    ctx.fillText(line, infoX, venueY);
    venueY += 24;
  }

  // Vertical M-Ticket watermark on right side
  ctx.save();
  ctx.translate(cardX + cardW - 22, posterY + 100);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('M-TICKET', 0, 0);
  ctx.restore();

  // Perforated cutout notches + dashed seam
  ctx.save();
  ctx.setLineDash([8, 8]);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cardX + 24, notchY);
  ctx.lineTo(cardX + cardW - 24, notchY);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#0b0b0f';
  ctx.beginPath();
  ctx.arc(cardX, notchY, 18, 0, Math.PI * 2);
  ctx.arc(cardX + cardW, notchY, 18, 0, Math.PI * 2);
  ctx.fill();

  // Centered Ticket Count + Screen (or Event Pass) + Tier & Seats
  ctx.textAlign = 'center';
  const cx = W / 2;

  ctx.fillStyle = '#64748b';
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillText(countLine, cx, notchY + 52);

  ctx.fillStyle = '#0f172a';
  ctx.font = '900 32px system-ui, sans-serif';
  ctx.fillText(centerTitle, cx, notchY + 96);

  ctx.fillStyle = '#1e293b';
  ctx.font = '700 20px system-ui, sans-serif';
  const seatSummaryLines = wrapTextLines(ctx, detailLine || 'SEATS CONFIRMED', cardW - 80).slice(0, 2);
  let seatY = notchY + 132;
  for (const line of seatSummaryLines) {
    ctx.fillText(line, cx, seatY);
    seatY += 26;
  }

  // Deterministic QR Matrix centered
  const matrix = buildQrMatrix(booking.booking_code, 21);
  const qrBoxSize = 210;
  const cell = qrBoxSize / matrix.length;
  const qrX = cx - qrBoxSize / 2;
  const qrY = seatY + 18;

  ctx.fillStyle = '#ffffff';
  drawRoundedRect(ctx, qrX - 14, qrY - 14, qrBoxSize + 28, qrBoxSize + 28, 16);
  ctx.fill();
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  for (let r = 0; r < matrix.length; r++) {
    for (let c = 0; c < matrix.length; c++) {
      if (matrix[r][c]) {
        ctx.fillRect(Math.round(qrX + c * cell), Math.round(qrY + r * cell), Math.ceil(cell), Math.ceil(cell));
      }
    }
  }

  const afterQrY = qrY + qrBoxSize + 44;
  ctx.fillStyle = '#0f172a';
  ctx.font = '800 22px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(`BOOKING ID: ${booking.booking_code || 'RL-PASS'}`, cx, afterQrY);

  // Snacks summary if present
  if (Array.isArray(booking.snacks) && booking.snacks.length > 0) {
    ctx.fillStyle = '#475569';
    ctx.font = '600 16px system-ui, sans-serif';
    const snacksText = 'Snacks: ' + booking.snacks.map((s) => `${s.qty}x ${s.name}`).join(', ');
    ctx.fillText(wrapTextLines(ctx, snacksText, cardW - 72)[0] || snacksText, cx, afterQrY + 32);
  }

  // Bottom Total Bar
  const footY = cardY + cardH - 58;
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cardX + 28, footY - 28);
  ctx.lineTo(cardX + cardW - 28, footY - 28);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#475569';
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillText('Total Amount (Counter Pay)', cardX + 34, footY + 6);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 26px system-ui, sans-serif';
  ctx.fillText(`₹${Number(booking.total_inr || 0).toFixed(2)}`, cardX + cardW - 34, footY + 8);

  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        resolve(false);
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${booking.booking_code || 'reelist-ticket'}.png`;
      a.click();
      setTimeout(() => {
        if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
          URL.revokeObjectURL(url);
        }
      }, 1000);
      resolve(true);
    }, 'image/png');
  });
}
