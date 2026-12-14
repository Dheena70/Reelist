import { SEAT_ROWS, COLS_PER_ROW, parseSeatId, isBestViewZoneSeat } from './seatLayout.js';

/**
 * Returns 3D auditorium world coordinates (in meters) for a given seat.
 * Screen sits at z = 0.3; rows step back and upward toward the Royal Balcony.
 */
export function getSeatWorldPos(rowIndex, colNumber) {
  const isRightWing = colNumber >= 7;
  const colOffset = isRightWing ? colNumber - 7 : colNumber - 1;
  // Center aisle gap of 1.6m between Col 6 and Col 7
  const x = isRightWing ? 1.05 + colOffset * 0.86 : -5.35 + colOffset * 0.86;

  // Tier gangway gaps: slight break after row B (idx 1) and row F (idx 5)
  const frontGap = rowIndex >= 2 ? 0.55 : 0;
  const balconyGap = rowIndex >= 6 ? 0.75 : 0;
  const z = 5.0 + rowIndex * 1.42 + frontGap + balconyGap;

  const balconyRise = rowIndex >= 6 ? 0.52 : 0;
  const y = 0.35 + rowIndex * 0.36 + balconyRise;

  return { x, y, z };
}

/**
 * Computes elevated 3D Hall orbit camera pose looking across all rows toward the screen.
 */
export function getHallCameraPose(orbitYaw = -0.44, orbitPitch = 0.42, zoom = 1) {
  const target = { x: 0, y: 2.3, z: 9.2 };
  const clampedZoom = Math.max(0.65, Math.min(2.1, zoom));
  const clampedPitch = Math.max(0.12, Math.min(1.05, orbitPitch));
  const radius = 16.4 / clampedZoom;

  const horizontalDist = radius * Math.cos(clampedPitch);
  const eye = {
    x: target.x + Math.sin(orbitYaw) * horizontalDist,
    y: target.y + Math.sin(clampedPitch) * radius,
    z: target.z + Math.cos(orbitYaw) * horizontalDist,
  };

  const dx = target.x - eye.x;
  const dy = target.y - eye.y;
  const dz = target.z - eye.z;
  const yaw = Math.atan2(dx, -dz);
  const flatDist = Math.hypot(dx, dz) || 0.001;
  const pitch = Math.atan2(dy, flatDist);

  return { eye, yaw, pitch, fovScale: 1.08 };
}

/**
 * Computes first-person eye camera pose seated inside `seatId`, aimed at the screen center.
 */
export function getSeatCameraPose(seatId = 'E6', headYaw = 0, headPitch = 0, zoom = 1) {
  const parsed = parseSeatId(seatId) || parseSeatId('E6');
  const seatPos = getSeatWorldPos(parsed.rowIndex, parsed.colNumber);
  const eye = {
    x: seatPos.x,
    y: seatPos.y + 1.18,
    z: seatPos.z - 0.12,
  };

  // Look toward center of screen at (0, 4.35, 0.3)
  const dx = 0 - eye.x;
  const dy = 4.35 - eye.y;
  const dz = 0.3 - eye.z;
  const baseYaw = Math.atan2(dx, -dz);
  const flatDist = Math.hypot(dx, dz) || 0.001;
  const basePitch = Math.atan2(dy, flatDist);

  const clampedHeadYaw = Math.max(-0.95, Math.min(0.95, headYaw));
  const clampedHeadPitch = Math.max(-0.45, Math.min(0.55, headPitch));
  const clampedZoom = Math.max(0.75, Math.min(1.8, zoom));

  return {
    eye,
    yaw: baseYaw + clampedHeadYaw,
    pitch: basePitch + clampedHeadPitch,
    fovScale: 0.92 * clampedZoom,
    seatRowIndex: parsed.rowIndex,
    seatColNumber: parsed.colNumber,
  };
}

export function lerpCameraPose(fromPose, toPose, t) {
  const k = Math.max(0, Math.min(1, t));
  return {
    eye: {
      x: fromPose.eye.x + (toPose.eye.x - fromPose.eye.x) * k,
      y: fromPose.eye.y + (toPose.eye.y - fromPose.eye.y) * k,
      z: fromPose.eye.z + (toPose.eye.z - fromPose.eye.z) * k,
    },
    yaw: fromPose.yaw + (toPose.yaw - fromPose.yaw) * k,
    pitch: fromPose.pitch + (toPose.pitch - fromPose.pitch) * k,
    fovScale: fromPose.fovScale + (toPose.fovScale - fromPose.fovScale) * k,
  };
}

/**
 * Projects a 3D world point through camera pose into 2D canvas pixel coordinates.
 * Returns null if behind camera near plane.
 */
function projectPoint(point, cam, width, height) {
  const tx = point.x - cam.eye.x;
  const ty = point.y - cam.eye.y;
  const tz = point.z - cam.eye.z;

  const cosY = Math.cos(cam.yaw);
  const sinY = Math.sin(cam.yaw);
  const rx = tx * cosY + tz * sinY;
  const rzTemp = -tx * sinY + tz * cosY;

  const cosP = Math.cos(cam.pitch);
  const sinP = Math.sin(cam.pitch);
  const ry = ty * cosP + rzTemp * sinP;
  const forward = -ty * sinP + rzTemp * cosP;
  // Because camera looks along -Z in world space, camera depth = -forward
  const depth = -forward;
  if (depth < 0.25) return null;

  const focal = Math.min(width, height) * (cam.fovScale || 1.0);
  const sx = width * 0.5 + (rx / depth) * focal;
  const sy = height * 0.52 - (ry / depth) * focal;
  return { x: sx, y: sy, depth };
}

function drawPolygon(ctx, pts, fillStyle, strokeStyle, lineWidth = 1) {
  if (!pts || pts.some((p) => !p)) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x, pts[i].y);
  }
  ctx.closePath();
  if (fillStyle) {
    ctx.fillStyle = fillStyle;
    ctx.fill();
  }
  if (strokeStyle) {
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function drawCurvedScreen(ctx, cam, width, height, movieTitle, screenImageEl) {
  const halfW = 7.1;
  const yBottom = 1.65;
  const yTop = 7.45;
  const baseZ = 0.35;
  const curve = 0.58;
  const strips = 12;

  const cornerTopLeft = projectPoint({ x: -halfW, y: yTop, z: baseZ + curve }, cam, width, height);
  const cornerBottomRight = projectPoint({ x: halfW, y: yBottom, z: baseZ + curve }, cam, width, height);

  // Subtle screen glow halo
  if (cornerTopLeft && cornerBottomRight) {
    const cx = (cornerTopLeft.x + cornerBottomRight.x) * 0.5;
    const cy = (cornerTopLeft.y + cornerBottomRight.y) * 0.5;
    const rx = Math.max(80, Math.abs(cornerBottomRight.x - cornerTopLeft.x) * 0.65);
    const halo = ctx.createRadialGradient(cx, cy, rx * 0.1, cx, cy, rx * 1.15);
    halo.addColorStop(0, 'rgba(232, 181, 77, 0.22)');
    halo.addColorStop(0.55, 'rgba(56, 189, 248, 0.08)');
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, width, height);
  }

  // Red velvet side curtains framing the stage
  const leftCurtain = [
    projectPoint({ x: -8.9, y: yTop + 0.7, z: baseZ + curve + 0.15 }, cam, width, height),
    projectPoint({ x: -halfW - 0.15, y: yTop + 0.35, z: baseZ + curve }, cam, width, height),
    projectPoint({ x: -halfW - 0.15, y: 0.1, z: baseZ + curve }, cam, width, height),
    projectPoint({ x: -8.9, y: 0.1, z: baseZ + curve + 0.15 }, cam, width, height),
  ];
  const rightCurtain = [
    projectPoint({ x: halfW + 0.15, y: yTop + 0.35, z: baseZ + curve }, cam, width, height),
    projectPoint({ x: 8.9, y: yTop + 0.7, z: baseZ + curve + 0.15 }, cam, width, height),
    projectPoint({ x: 8.9, y: 0.1, z: baseZ + curve + 0.15 }, cam, width, height),
    projectPoint({ x: halfW + 0.15, y: 0.1, z: baseZ + curve }, cam, width, height),
  ];
  drawPolygon(ctx, leftCurtain, '#5b121b', 'rgba(220, 38, 38, 0.28)', 1);
  drawPolygon(ctx, rightCurtain, '#5b121b', 'rgba(220, 38, 38, 0.28)', 1);

  const imgReady = screenImageEl && screenImageEl.complete && screenImageEl.naturalWidth > 0;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (let s = 0; s < strips; s++) {
    const u0 = s / strips;
    const u1 = (s + 1) / strips;
    const x0 = -halfW + u0 * halfW * 2;
    const x1 = -halfW + u1 * halfW * 2;
    const z0 = baseZ + curve * Math.pow(u0 * 2 - 1, 2);
    const z1 = baseZ + curve * Math.pow(u1 * 2 - 1, 2);

    const tl = projectPoint({ x: x0, y: yTop, z: z0 }, cam, width, height);
    const tr = projectPoint({ x: x1, y: yTop, z: z1 }, cam, width, height);
    const br = projectPoint({ x: x1, y: yBottom, z: z1 }, cam, width, height);
    const bl = projectPoint({ x: x0, y: yBottom, z: z0 }, cam, width, height);
    if (!tl || !tr || !br || !bl) continue;

    minX = Math.min(minX, tl.x, bl.x);
    maxX = Math.max(maxX, tr.x, br.x);
    minY = Math.min(minY, tl.y, tr.y);
    maxY = Math.max(maxY, bl.y, br.y);

    drawPolygon(ctx, [tl, tr, br, bl], '#14151e', null);

    if (imgReady) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(tl.x - 0.5, tl.y);
      ctx.lineTo(tr.x + 0.5, tr.y);
      ctx.lineTo(br.x + 0.5, br.y);
      ctx.lineTo(bl.x - 0.5, bl.y);
      ctx.closePath();
      ctx.clip();

      const sx = u0 * screenImageEl.naturalWidth;
      const sw = Math.max(1, (u1 - u0) * screenImageEl.naturalWidth);
      const topY = Math.min(tl.y, tr.y);
      const botY = Math.max(bl.y, br.y);
      const stripLeft = Math.min(tl.x, bl.x) - 0.5;
      const stripWidth = Math.max(1, Math.max(tr.x, br.x) - stripLeft + 1);
      ctx.drawImage(
        screenImageEl,
        sx,
        0,
        sw,
        screenImageEl.naturalHeight,
        stripLeft,
        topY,
        stripWidth,
        Math.max(1, botY - topY)
      );
      ctx.restore();
    }
  }

  // Screen bezel border
  const fullTopLeft = projectPoint({ x: -halfW, y: yTop, z: baseZ + curve }, cam, width, height);
  const fullTopRight = projectPoint({ x: halfW, y: yTop, z: baseZ + curve }, cam, width, height);
  const fullBotRight = projectPoint({ x: halfW, y: yBottom, z: baseZ + curve }, cam, width, height);
  const fullBotLeft = projectPoint({ x: -halfW, y: yBottom, z: baseZ + curve }, cam, width, height);

  if (Number.isFinite(minX) && maxX > minX && maxY > minY) {
    if (!imgReady) {
      const cx = (minX + maxX) * 0.5;
      const cy = (minY + maxY) * 0.5;
      ctx.save();
      ctx.fillStyle = '#e8b54d';
      ctx.font = `800 ${Math.max(11, Math.round((maxX - minX) * 0.055))}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(movieTitle || 'NOW SHOWING', cx, cy - 6);
      ctx.fillStyle = '#94a3b8';
      ctx.font = `600 ${Math.max(8, Math.round((maxX - minX) * 0.025))}px Inter, sans-serif`;
      ctx.fillText('21:9 CINEMASCOPE • 4K LASER', cx, cy + 12);
      ctx.restore();
    }

    if (fullTopLeft && fullTopRight && fullBotRight && fullBotLeft) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(fullTopLeft.x, fullTopLeft.y);
      ctx.lineTo(fullTopRight.x, fullTopRight.y);
      ctx.lineTo(fullBotRight.x, fullBotRight.y);
      ctx.lineTo(fullBotLeft.x, fullBotLeft.y);
      ctx.closePath();
      ctx.stroke();
    }

    return {
      x: minX,
      y: minY,
      width: maxX - minX,
      height: maxY - minY,
    };
  }

  return null;
}

function getSeatColors(seatId, { isOccupied, isSelected, isPreview, inBestZone }) {
  if (isSelected) {
    return {
      back: '#22c55e',
      top: '#4ade80',
      base: '#15803d',
      stroke: '#dcfce7',
    };
  }
  if (isPreview) {
    return {
      back: '#f59e0b',
      top: '#fde047',
      base: '#b45309',
      stroke: '#ffffff',
    };
  }
  if (isOccupied) {
    return {
      back: '#27272e',
      top: '#32323c',
      base: '#18181d',
      stroke: 'rgba(255,255,255,0.06)',
    };
  }
  if (inBestZone) {
    return {
      back: '#d97706',
      top: '#fbbf24',
      base: '#92400e',
      stroke: 'rgba(254, 240, 138, 0.45)',
    };
  }
  return {
    back: '#e2e8f0',
    top: '#f8fafc',
    base: '#94a3b8',
    stroke: 'rgba(15, 23, 42, 0.45)',
  };
}

/**
 * Renders the full 3D cinema auditorium frame onto `ctx`.
 * Returns `{ screenRect, seatHitboxes }` for interactive overlay & click picking.
 */
export function renderAuditoriumScene({
  ctx,
  width,
  height,
  cam,
  mode = 'seat',
  movieTitle = '',
  screenImageEl = null,
  occupiedSeats = [],
  selectedSeats = [],
  previewSeat = 'E6',
  hideOwnSeat = false,
}) {
  if (!ctx || width <= 0 || height <= 0) return { screenRect: null, seatHitboxes: [] };

  // Background atmosphere
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#050508');
  bg.addColorStop(0.55, '#0b0c14');
  bg.addColorStop(1, '#040407');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Auditorium floor & stepped aisle runners
  const floorQuad = [
    projectPoint({ x: -8.6, y: 0.0, z: 2.5 }, cam, width, height),
    projectPoint({ x: 8.6, y: 0.0, z: 2.5 }, cam, width, height),
    projectPoint({ x: 8.6, y: 3.8, z: 18.5 }, cam, width, height),
    projectPoint({ x: -8.6, y: 3.8, z: 18.5 }, cam, width, height),
  ];
  drawPolygon(ctx, floorQuad, 'rgba(16, 17, 26, 0.92)', null);

  // Draw curved cinema screen + red curtains
  const screenRect = drawCurvedScreen(ctx, cam, width, height, movieTitle, screenImageEl);

  // Center aisle glowing stair markers + row letters
  for (let rIdx = 0; rIdx < SEAT_ROWS.length; rIdx++) {
    const rowMeta = SEAT_ROWS[rIdx];
    const rowCenter = getSeatWorldPos(rIdx, 6);
    const leftEdge = projectPoint({ x: -0.58, y: rowCenter.y + 0.04, z: rowCenter.z }, cam, width, height);
    const rightEdge = projectPoint({ x: 0.58, y: rowCenter.y + 0.04, z: rowCenter.z }, cam, width, height);
    if (leftEdge && rightEdge) {
      ctx.strokeStyle = 'rgba(232, 181, 77, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(leftEdge.x, leftEdge.y);
      ctx.lineTo(rightEdge.x, rightEdge.y);
      ctx.stroke();

      if (mode === 'hall') {
        ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
        ctx.font = '700 10px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(rowMeta.row, (leftEdge.x + rightEdge.x) * 0.5, leftEdge.y - 4);
      }
    }
  }

  // Build seat descriptors and depth-sort back-to-front
  const occupiedSet = new Set(occupiedSeats);
  const selectedSet = new Set(selectedSeats);
  const activeParsed = parseSeatId(previewSeat);

  const seatQueue = [];
  for (let rIdx = 0; rIdx < SEAT_ROWS.length; rIdx++) {
    const rowLetter = SEAT_ROWS[rIdx].row;
    for (let col = 1; col <= COLS_PER_ROW; col++) {
      // In Seat POV mode, hide the seat the camera is inside and rows behind camera
      if (hideOwnSeat && activeParsed && rIdx === activeParsed.rowIndex && col === activeParsed.colNumber) {
        continue;
      }
      const pos = getSeatWorldPos(rIdx, col);
      const dx = pos.x - cam.eye.x;
      const dy = pos.y + 0.45 - cam.eye.y;
      const dz = pos.z - cam.eye.z;
      const distSq = dx * dx + dy * dy + dz * dz;
      seatQueue.push({
        seatId: `${rowLetter}${col}`,
        rIdx,
        col,
        pos,
        distSq,
      });
    }
  }

  seatQueue.sort((a, b) => b.distSq - a.distSq);

  const seatHitboxes = [];
  const seatW = 0.32;

  for (let i = 0; i < seatQueue.length; i++) {
    const item = seatQueue[i];
    const { seatId, pos } = item;
    const colors = getSeatColors(seatId, {
      isOccupied: occupiedSet.has(seatId),
      isSelected: selectedSet.has(seatId),
      isPreview: seatId === previewSeat,
      inBestZone: isBestViewZoneSeat(seatId),
    });

    // Seat cushion base
    const basePts = [
      projectPoint({ x: pos.x - seatW, y: pos.y + 0.16, z: pos.z - 0.3 }, cam, width, height),
      projectPoint({ x: pos.x + seatW, y: pos.y + 0.16, z: pos.z - 0.3 }, cam, width, height),
      projectPoint({ x: pos.x + seatW, y: pos.y + 0.16, z: pos.z + 0.12 }, cam, width, height),
      projectPoint({ x: pos.x - seatW, y: pos.y + 0.16, z: pos.z + 0.12 }, cam, width, height),
    ];
    // High backrest facing screen (-Z)
    const backPts = [
      projectPoint({ x: pos.x - seatW, y: pos.y + 0.88, z: pos.z + 0.14 }, cam, width, height),
      projectPoint({ x: pos.x + seatW, y: pos.y + 0.88, z: pos.z + 0.14 }, cam, width, height),
      projectPoint({ x: pos.x + seatW, y: pos.y + 0.16, z: pos.z + 0.12 }, cam, width, height),
      projectPoint({ x: pos.x - seatW, y: pos.y + 0.16, z: pos.z + 0.12 }, cam, width, height),
    ];
    // Headrest highlight strip
    const headPts = [
      projectPoint({ x: pos.x - seatW * 0.88, y: pos.y + 0.88, z: pos.z + 0.13 }, cam, width, height),
      projectPoint({ x: pos.x + seatW * 0.88, y: pos.y + 0.88, z: pos.z + 0.13 }, cam, width, height),
      projectPoint({ x: pos.x + seatW * 0.88, y: pos.y + 0.72, z: pos.z + 0.13 }, cam, width, height),
      projectPoint({ x: pos.x - seatW * 0.88, y: pos.y + 0.72, z: pos.z + 0.13 }, cam, width, height),
    ];

    if (backPts.some((p) => !p)) continue;

    drawPolygon(ctx, basePts, colors.base, null);
    drawPolygon(ctx, backPts, colors.back, colors.stroke, seatId === previewSeat ? 2 : 0.8);
    drawPolygon(ctx, headPts, colors.top, null);

    // Record screen bounding box for click selection in 3D Hall mode
    const xs = backPts.map((p) => p.x);
    const ys = backPts.map((p) => p.y);
    seatHitboxes.push({
      seatId,
      minX: Math.min(...xs),
      maxX: Math.max(...xs),
      minY: Math.min(...ys),
      maxY: Math.max(...ys),
    });
  }

  return { screenRect, seatHitboxes };
}

/**
 * Returns the topmost seatId under canvas coordinates (px, py).
 */
export function hitTestAuditoriumSeat(seatHitboxes = [], px, py) {
  // Reverse order = closest to camera (drawn last)
  for (let i = seatHitboxes.length - 1; i >= 0; i--) {
    const box = seatHitboxes[i];
    if (px >= box.minX - 4 && px <= box.maxX + 4 && py >= box.minY - 4 && py <= box.maxY + 4) {
      return box.seatId;
    }
  }
  return null;
}
