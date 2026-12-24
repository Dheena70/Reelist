import { SEAT_ROWS, COLS_PER_ROW, parseSeatId, isBestViewZoneSeat } from './seatLayout.js';

/**
 * Returns 3D auditorium world coordinates (in meters) for a given seat.
 * Screen sits at z = 0.35; rows step back and upward toward the Royal Balcony.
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

  const balconyRise = rowIndex >= 6 ? 0.56 : 0;
  const y = 0.38 + rowIndex * 0.38 + balconyRise;

  return { x, y, z };
}

/**
 * Computes elevated 3D Hall orbit camera pose looking across all rows toward the screen.
 */
export function getHallCameraPose(orbitYaw = -0.44, orbitPitch = 0.42, zoom = 1) {
  const target = { x: 0, y: 2.35, z: 9.2 };
  const clampedZoom = Math.max(0.65, Math.min(2.1, zoom));
  const clampedPitch = Math.max(0.12, Math.min(1.05, orbitPitch));
  const radius = 16.2 / clampedZoom;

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

  return { eye, yaw, pitch, fovScale: 1.04 };
}

/**
 * Computes realistic first-person human eye camera pose seated inside `seatId`.
 * Blends forward chair orientation with natural gaze toward the screen so
 * side angles, front-row upward tilt, and elevated balcony depth feel authentic.
 */
export function getSeatCameraPose(seatId = 'E6', headYaw = 0, headPitch = 0, zoom = 1) {
  const parsed = parseSeatId(seatId) || parseSeatId('E6');
  const seatPos = getSeatWorldPos(parsed.rowIndex, parsed.colNumber);
  const clampedHeadYaw = Math.max(-0.95, Math.min(0.95, headYaw));
  const clampedHeadPitch = Math.max(-0.45, Math.min(0.55, headPitch));
  const clampedZoom = Math.max(0.45, Math.min(1.8, zoom));

  // Below zoom 0.9, smoothly pull back & slightly above the selected seat to reveal
  // the seated person ("YOU") and surrounding rows from over their shoulder.
  const pullBackT = clampedZoom < 0.9 ? Math.min(1, (0.9 - clampedZoom) / 0.45) : 0;

  const eye = {
    x: seatPos.x * (1 - pullBackT * 0.12),
    y: seatPos.y + 1.18 + pullBackT * 1.15,
    z: seatPos.z - 0.1 + pullBackT * 2.85,
  };

  // Screen center sits at (0, 4.45, 0.35)
  const dx = 0 - eye.x;
  const dy = 4.45 - eye.y;
  const dz = 0.35 - eye.z;
  const screenYaw = Math.atan2(dx, -dz);
  const flatDist = Math.hypot(dx, dz) || 0.001;
  const screenPitch = Math.atan2(dy, flatDist);

  // Natural seated head aim toward screen so each row & column has realistic screen size.
  const naturalYaw = screenYaw * 0.78;
  const naturalPitch = 0.04 + screenPitch * 0.72 - pullBackT * 0.12;

  return {
    eye,
    yaw: naturalYaw + clampedHeadYaw,
    pitch: naturalPitch + clampedHeadPitch,
    fovScale: (pullBackT > 0 ? 0.92 : 1.06) * Math.max(0.84, clampedZoom),
    isPulledBack: pullBackT > 0.06,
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
    isPulledBack:
      k >= 0.85
        ? Boolean(toPose.isPulledBack)
        : k <= 0.15
        ? Boolean(fromPose.isPulledBack)
        : Boolean(fromPose.isPulledBack || toPose.isPulledBack),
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
  // Camera looks toward -Z in world space
  const depth = -forward;
  if (depth < 0.28) return null;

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

/**
 * Draws a cinema chair back/headrest polygon with smoothly rounded top shoulders
 * so seats resemble curved theatre recliners instead of flat boxes.
 */
function drawRoundedChairPolygon(ctx, pts, fillStyle, strokeStyle, lineWidth = 1, topRimHighlight = null) {
  if (!pts || pts.length < 4 || pts.some((p) => !p)) return;
  const [tl, tr, br, bl] = pts;
  const midTopX = (tl.x + tr.x) * 0.5;
  const midTopY = (tl.y + tr.y) * 0.5 - Math.max(1.2, Math.abs(tr.x - tl.x) * 0.08);
  ctx.beginPath();
  ctx.moveTo(bl.x, bl.y);
  ctx.lineTo(tl.x, tl.y + (bl.y - tl.y) * 0.16);
  ctx.quadraticCurveTo(tl.x, tl.y, tl.x + (tr.x - tl.x) * 0.18, tl.y);
  ctx.quadraticCurveTo(midTopX, midTopY, tr.x - (tr.x - tl.x) * 0.18, tr.y);
  ctx.quadraticCurveTo(tr.x, tr.y, tr.x, tr.y + (br.y - tr.y) * 0.16);
  ctx.lineTo(br.x, br.y);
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
  if (topRimHighlight) {
    ctx.save();
    ctx.strokeStyle = topRimHighlight;
    ctx.lineWidth = Math.max(1.2, lineWidth);
    ctx.beginPath();
    ctx.moveTo(tl.x + (tr.x - tl.x) * 0.16, tl.y + 0.5);
    ctx.quadraticCurveTo(midTopX, midTopY + 0.5, tr.x - (tr.x - tl.x) * 0.16, tr.y + 0.5);
    ctx.stroke();
    ctx.restore();
  }
}

/**
 * Draws realistic cinema side walls (acoustic rib columns + warm wall sconces + EXIT signs),
 * sloped acoustic ceiling beams, and front stage plinth.
 */
function drawAuditoriumShell(ctx, cam, width, height, mode) {
  const wallX = 7.75;
  const zFront = 0.2;
  const zBack = 19.6;
  const ceilYFront = 8.4;
  const ceilYBack = 9.5;

  // Left & Right Main Wall Surfaces (visible mainly in Seat POV & angled Hall view)
  if (mode === 'seat') {
    const leftWall = [
      projectPoint({ x: -wallX, y: ceilYFront, z: zFront }, cam, width, height),
      projectPoint({ x: -wallX, y: ceilYBack, z: zBack }, cam, width, height),
      projectPoint({ x: -wallX, y: 3.9, z: zBack }, cam, width, height),
      projectPoint({ x: -wallX, y: 0, z: zFront }, cam, width, height),
    ];
    const rightWall = [
      projectPoint({ x: wallX, y: ceilYBack, z: zBack }, cam, width, height),
      projectPoint({ x: wallX, y: ceilYFront, z: zFront }, cam, width, height),
      projectPoint({ x: wallX, y: 0, z: zFront }, cam, width, height),
      projectPoint({ x: wallX, y: 3.9, z: zBack }, cam, width, height),
    ];
    drawPolygon(ctx, leftWall, '#0c0d14', 'rgba(255,255,255,0.03)', 1);
    drawPolygon(ctx, rightWall, '#0c0d14', 'rgba(255,255,255,0.03)', 1);

    // Ceiling dark canopy
    const ceiling = [
      projectPoint({ x: -wallX, y: ceilYFront, z: zFront }, cam, width, height),
      projectPoint({ x: wallX, y: ceilYFront, z: zFront }, cam, width, height),
      projectPoint({ x: wallX, y: ceilYBack, z: zBack }, cam, width, height),
      projectPoint({ x: -wallX, y: ceilYBack, z: zBack }, cam, width, height),
    ];
    drawPolygon(ctx, ceiling, '#07070b', null);
  }

  // Acoustic wall ribs + warm sconce glow lamps along left & right walls
  const ribZs = [4.0, 7.6, 11.2, 14.8];
  for (const rz of ribZs) {
    const floorY = Math.max(0, (rz - 3.0) * 0.24);
    const ceilY = ceilYFront + ((rz - zFront) / (zBack - zFront)) * (ceilYBack - ceilYFront);

    for (const side of [-1, 1]) {
      const wx = side * (wallX - 0.08);
      const pTop = projectPoint({ x: wx, y: ceilY - 0.1, z: rz }, cam, width, height);
      const pBot = projectPoint({ x: wx, y: floorY, z: rz }, cam, width, height);
      if (pTop && pBot) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(pTop.x, pTop.y);
        ctx.lineTo(pBot.x, pBot.y);
        ctx.stroke();
      }

      // Warm cinema wall sconce lamp
      const sconcePos = projectPoint({ x: side * (wallX - 0.2), y: floorY + 2.85, z: rz }, cam, width, height);
      if (sconcePos && sconcePos.depth < 19) {
        const glowR = Math.max(10, Math.min(34, 150 / sconcePos.depth));
        const g = ctx.createRadialGradient(sconcePos.x, sconcePos.y, 1, sconcePos.x, sconcePos.y, glowR);
        g.addColorStop(0, 'rgba(251, 191, 36, 0.85)');
        g.addColorStop(0.35, 'rgba(232, 181, 77, 0.28)');
        g.addColorStop(1, 'rgba(232, 181, 77, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(sconcePos.x, sconcePos.y, glowR, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Ceiling cross-beam & Dolby Atmos speaker pods (visible in Seat POV looking up or wide view)
    if (mode === 'seat') {
      const cLeft = projectPoint({ x: -wallX, y: ceilY - 0.05, z: rz }, cam, width, height);
      const cRight = projectPoint({ x: wallX, y: ceilY - 0.05, z: rz }, cam, width, height);
      if (cLeft && cRight) {
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cLeft.x, cLeft.y);
        ctx.lineTo(cRight.x, cRight.y);
        ctx.stroke();
      }
      for (const spX of [-2.8, 2.8]) {
        const sp = projectPoint({ x: spX, y: ceilY - 0.14, z: rz + 0.3 }, cam, width, height);
        if (sp && sp.depth < 18) {
          ctx.fillStyle = 'rgba(30, 41, 59, 0.9)';
          ctx.strokeStyle = 'rgba(232, 181, 77, 0.24)';
          ctx.lineWidth = 1;
          ctx.fillRect(sp.x - 5, sp.y - 3, 10, 5);
          ctx.strokeRect(sp.x - 5, sp.y - 3, 10, 5);
        }
      }
    }
  }

  // Front Stage Floor & Carpet Reflection + Stage Plinth under Screen
  const frontCarpet = [
    projectPoint({ x: -wallX, y: 0, z: 0.4 }, cam, width, height),
    projectPoint({ x: wallX, y: 0, z: 0.4 }, cam, width, height),
    projectPoint({ x: wallX, y: 0, z: 4.9 }, cam, width, height),
    projectPoint({ x: -wallX, y: 0, z: 4.9 }, cam, width, height),
  ];
  drawPolygon(ctx, frontCarpet, 'rgba(19, 16, 28, 0.95)', 'rgba(232, 181, 77, 0.08)', 1);

  const stagePlinth = [
    projectPoint({ x: -7.5, y: 1.45, z: 0.7 }, cam, width, height),
    projectPoint({ x: 7.5, y: 1.45, z: 0.7 }, cam, width, height),
    projectPoint({ x: 7.5, y: 0, z: 1.35 }, cam, width, height),
    projectPoint({ x: -7.5, y: 0, z: 1.35 }, cam, width, height),
  ];
  drawPolygon(ctx, stagePlinth, '#120d14', 'rgba(232, 181, 77, 0.18)', 1);

  // Glowing green EXIT badges at stage front corners
  for (const side of [-1, 1]) {
    const exitPos = projectPoint({ x: side * 7.25, y: 2.35, z: 2.1 }, cam, width, height);
    if (exitPos) {
      ctx.save();
      ctx.fillStyle = 'rgba(16, 185, 129, 0.88)';
      ctx.fillRect(exitPos.x - 10, exitPos.y - 4, 20, 9);
      ctx.fillStyle = '#022c22';
      ctx.font = '800 6px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('EXIT', exitPos.x, exitPos.y + 0.5);
      ctx.restore();
    }
  }
}

function drawCurvedScreen(ctx, cam, width, height, movieTitle, screenImageEl, movieDimension = '2D') {
  const halfW = 7.15;
  const yBottom = 1.65;
  const yTop = 7.55;
  const baseZ = 0.35;
  const curve = 0.6;
  const strips = 12;

  const cornerTopLeft = projectPoint({ x: -halfW, y: yTop, z: baseZ + curve }, cam, width, height);
  const cornerBottomRight = projectPoint({ x: halfW, y: yBottom, z: baseZ + curve }, cam, width, height);

  // Screen glow halo illuminating theater front
  if (cornerTopLeft && cornerBottomRight) {
    const cx = (cornerTopLeft.x + cornerBottomRight.x) * 0.5;
    const cy = (cornerTopLeft.y + cornerBottomRight.y) * 0.5;
    const rx = Math.max(85, Math.abs(cornerBottomRight.x - cornerTopLeft.x) * 0.72);
    const halo = ctx.createRadialGradient(cx, cy, rx * 0.08, cx, cy, rx * 1.2);
    halo.addColorStop(0, 'rgba(232, 181, 77, 0.24)');
    halo.addColorStop(0.5, 'rgba(56, 189, 248, 0.1)');
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, width, height);
  }

  // Red velvet side curtains framing the stage
  const leftCurtain = [
    projectPoint({ x: -7.75, y: yTop + 0.75, z: baseZ + curve + 0.18 }, cam, width, height),
    projectPoint({ x: -halfW - 0.14, y: yTop + 0.3, z: baseZ + curve }, cam, width, height),
    projectPoint({ x: -halfW - 0.14, y: 0.1, z: baseZ + curve }, cam, width, height),
    projectPoint({ x: -7.75, y: 0.1, z: baseZ + curve + 0.18 }, cam, width, height),
  ];
  const rightCurtain = [
    projectPoint({ x: halfW + 0.14, y: yTop + 0.3, z: baseZ + curve }, cam, width, height),
    projectPoint({ x: 7.75, y: yTop + 0.75, z: baseZ + curve + 0.18 }, cam, width, height),
    projectPoint({ x: 7.75, y: 0.1, z: baseZ + curve + 0.18 }, cam, width, height),
    projectPoint({ x: halfW + 0.14, y: 0.1, z: baseZ + curve }, cam, width, height),
  ];
  drawPolygon(ctx, leftCurtain, '#4c0f18', 'rgba(220, 38, 38, 0.25)', 1);
  drawPolygon(ctx, rightCurtain, '#4c0f18', 'rgba(220, 38, 38, 0.25)', 1);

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
      ctx.fillText(
        movieDimension === '3D' ? '21:9 CINEMASCOPE • REALD 3D LASER' : '21:9 CINEMASCOPE • 4K LASER',
        cx,
        cy + 12
      );
      ctx.restore();
    }

    if (fullTopLeft && fullTopRight && fullBotRight && fullBotLeft) {
      if (movieDimension === '3D') {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(fullTopLeft.x - 1.5, fullTopLeft.y - 1.5);
        ctx.lineTo(fullTopRight.x - 1.5, fullTopRight.y - 1.5);
        ctx.lineTo(fullBotRight.x - 1.5, fullBotRight.y - 1.5);
        ctx.lineTo(fullBotLeft.x - 1.5, fullBotLeft.y - 1.5);
        ctx.closePath();
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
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

function getSeatColors(seatId, { isOccupied, isSelected, isPreview, inBestZone, mode = 'hall' }) {
  // In first-person Seat POV, render surrounding front seats in dark cinema leather silhouette
  // catching soft screen light along their headrests (matching realistic darkened auditorium POV)
  if (mode === 'seat') {
    if (isSelected) {
      return {
        back: '#143322',
        top: '#1d4d32',
        base: '#0a1911',
        arm: '#0e2418',
        stroke: 'rgba(74, 222, 128, 0.35)',
        rim: 'rgba(134, 239, 172, 0.45)',
      };
    }
    return {
      back: '#14090c',
      top: '#241016',
      base: '#080507',
      arm: '#0d0709',
      stroke: 'rgba(255, 255, 255, 0.05)',
      rim: 'rgba(248, 113, 113, 0.18)',
    };
  }

  if (isSelected) {
    return {
      back: '#ef4444',
      top: '#f87171',
      base: '#991b1b',
      arm: '#7f1d1d',
      stroke: '#fee2e2',
      rim: 'rgba(254, 202, 202, 0.55)',
    };
  }
  if (isPreview) {
    return {
      back: '#22c55e',
      top: '#4ade80',
      base: '#15803d',
      arm: '#166534',
      stroke: '#ffffff',
      rim: 'rgba(220, 252, 231, 0.65)',
    };
  }
  if (isOccupied) {
    return {
      back: '#1c1d24',
      top: '#272933',
      base: '#111217',
      arm: '#15161d',
      stroke: 'rgba(255,255,255,0.05)',
      rim: null,
    };
  }
  if (inBestZone) {
    return {
      back: '#d97706',
      top: '#fbbf24',
      base: '#92400e',
      arm: '#78350f',
      stroke: 'rgba(254, 240, 138, 0.45)',
      rim: 'rgba(254, 240, 138, 0.45)',
    };
  }
  return {
    back: '#e2e8f0',
    top: '#ffffff',
    base: '#64748b',
    arm: '#475569',
    stroke: 'rgba(15, 23, 42, 0.45)',
    rim: 'rgba(255, 255, 255, 0.4)',
  };
}

/**
 * Draws stadium tier concrete risers, glowing step LED strips, balcony divider rail,
 * and bold row letters along both sides of the center aisle.
 */
function drawTierRisers(ctx, cam, width, height, mode) {
  for (let rIdx = 0; rIdx < SEAT_ROWS.length; rIdx++) {
    const rowMeta = SEAT_ROWS[rIdx];
    const rowCenter = getSeatWorldPos(rIdx, 6);
    const prevY = rIdx === 0 ? 0 : getSeatWorldPos(rIdx - 1, 6).y;
    const zFrontEdge = rowCenter.z - 0.64;
    const zBackEdge = rowCenter.z + 0.68;

    // Stepped deck floor for this row (darker in Seat POV)
    const deckQuad = [
      projectPoint({ x: -7.5, y: rowCenter.y, z: zFrontEdge }, cam, width, height),
      projectPoint({ x: 7.5, y: rowCenter.y, z: zFrontEdge }, cam, width, height),
      projectPoint({ x: 7.5, y: rowCenter.y, z: zBackEdge }, cam, width, height),
      projectPoint({ x: -7.5, y: rowCenter.y, z: zBackEdge }, cam, width, height),
    ];
    drawPolygon(ctx, deckQuad, mode === 'seat' ? '#060609' : '#11121c', 'rgba(255,255,255,0.025)', 0.6);

    // Vertical riser face
    const riserFace = [
      projectPoint({ x: -7.5, y: rowCenter.y, z: zFrontEdge }, cam, width, height),
      projectPoint({ x: 7.5, y: rowCenter.y, z: zFrontEdge }, cam, width, height),
      projectPoint({ x: 7.5, y: prevY, z: zFrontEdge }, cam, width, height),
      projectPoint({ x: -7.5, y: prevY, z: zFrontEdge }, cam, width, height),
    ];
    drawPolygon(ctx, riserFace, mode === 'seat' ? '#040406' : '#090a10', null);

    // Glowing amber aisle step strip
    const leftEdge = projectPoint({ x: -0.58, y: rowCenter.y + 0.03, z: zFrontEdge + 0.05 }, cam, width, height);
    const rightEdge = projectPoint({ x: 0.58, y: rowCenter.y + 0.03, z: zFrontEdge + 0.05 }, cam, width, height);
    if (leftEdge && rightEdge) {
      ctx.strokeStyle = mode === 'seat' ? 'rgba(232, 181, 77, 0.2)' : 'rgba(232, 181, 77, 0.45)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(leftEdge.x, leftEdge.y);
      ctx.lineTo(rightEdge.x, rightEdge.y);
      ctx.stroke();
    }

    // Bold aisle row letters on BOTH sides of center aisle when orbiting in Hall view
    if (mode === 'hall') {
      const leftAisleMarker = projectPoint({ x: -0.62, y: rowCenter.y + 0.06, z: rowCenter.z - 0.1 }, cam, width, height);
      const rightAisleMarker = projectPoint({ x: 0.62, y: rowCenter.y + 0.06, z: rowCenter.z - 0.1 }, cam, width, height);
      [leftAisleMarker, rightAisleMarker].forEach((pt) => {
        if (!pt || pt.depth > 22) return;
        const fontPx = Math.max(9, Math.min(14, Math.round(135 / pt.depth)));
        ctx.save();
        ctx.fillStyle = 'rgba(248, 250, 252, 0.94)';
        ctx.font = `800 ${fontPx}px "IBM Plex Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(rowMeta.row, pt.x, pt.y);
        ctx.restore();
      });
    }

    // Balcony glass parapet railing in front of Row G (idx 6)
    if (rIdx === 6) {
      const railTop = rowCenter.y + 0.85;
      const railQuad = [
        projectPoint({ x: -7.2, y: railTop, z: zFrontEdge - 0.1 }, cam, width, height),
        projectPoint({ x: 7.2, y: railTop, z: zFrontEdge - 0.1 }, cam, width, height),
        projectPoint({ x: 7.2, y: rowCenter.y, z: zFrontEdge - 0.1 }, cam, width, height),
        projectPoint({ x: -7.2, y: rowCenter.y, z: zFrontEdge - 0.1 }, cam, width, height),
      ];
      drawPolygon(ctx, railQuad, 'rgba(56, 189, 248, 0.07)', 'rgba(232, 181, 77, 0.35)', 1.2);
    }
  }
}

function drawSeatedPerson(ctx, pos, cam, width, height, { isViewer = false, seatId = '' } = {}) {
  const headCenter = { x: pos.x, y: pos.y + 1.12, z: pos.z - 0.08 };
  const headProj = projectPoint(headCenter, cam, width, height);
  const headEdge = projectPoint({ x: pos.x + 0.145, y: pos.y + 1.12, z: pos.z - 0.08 }, cam, width, height);
  if (!headProj || !headEdge) return;

  const headRadius = Math.max(3.5, Math.min(24, Math.hypot(headEdge.x - headProj.x, headEdge.y - headProj.y)));

  // Shoulders & upper torso leaning slightly into cinema seat
  const torsoPts = [
    projectPoint({ x: pos.x - 0.23, y: pos.y + 0.90, z: pos.z - 0.05 }, cam, width, height),
    projectPoint({ x: pos.x + 0.23, y: pos.y + 0.90, z: pos.z - 0.05 }, cam, width, height),
    projectPoint({ x: pos.x + 0.19, y: pos.y + 0.42, z: pos.z - 0.11 }, cam, width, height),
    projectPoint({ x: pos.x - 0.19, y: pos.y + 0.42, z: pos.z - 0.11 }, cam, width, height),
  ];

  // Neck bridge
  const neckPts = [
    projectPoint({ x: pos.x - 0.055, y: pos.y + 1.02, z: pos.z - 0.07 }, cam, width, height),
    projectPoint({ x: pos.x + 0.055, y: pos.y + 1.02, z: pos.z - 0.07 }, cam, width, height),
    projectPoint({ x: pos.x + 0.065, y: pos.y + 0.88, z: pos.z - 0.06 }, cam, width, height),
    projectPoint({ x: pos.x - 0.065, y: pos.y + 0.88, z: pos.z - 0.06 }, cam, width, height),
  ];

  const torsoFill = isViewer ? '#f59e0b' : '#1b1d2b';
  const torsoStroke = isViewer ? '#fde68a' : 'rgba(148, 163, 184, 0.22)';
  const skinFill = isViewer ? '#fde68a' : '#26293b';
  const hairFill = isViewer ? '#1e293b' : '#11131d';

  drawPolygon(ctx, torsoPts, torsoFill, torsoStroke, isViewer ? 1.3 : 0.7);
  drawPolygon(ctx, neckPts, skinFill, null);

  // Head + hair crown
  ctx.save();
  ctx.beginPath();
  ctx.arc(headProj.x, headProj.y, headRadius, 0, Math.PI * 2);
  ctx.fillStyle = hairFill;
  ctx.fill();
  ctx.lineWidth = isViewer ? 1.8 : 0.8;
  ctx.strokeStyle = isViewer ? '#fef08a' : 'rgba(148, 163, 184, 0.28)';
  ctx.stroke();

  if (isViewer) {
    // Subtle golden viewer halo + "YOU" pill badge above seated person
    const badgeY = headProj.y - headRadius - 12;
    const label = seatId ? `YOU • ${seatId}` : 'YOU';
    ctx.font = '800 9.5px "Inter", sans-serif';
    const tw = ctx.measureText(label).width;
    const bw = tw + 12;
    ctx.fillStyle = 'rgba(245, 158, 11, 0.94)';
    ctx.strokeStyle = '#fef3c7';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(headProj.x - bw * 0.5, badgeY - 8, bw, 15, 7);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#090a0f';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, headProj.x, badgeY - 0.2);
  }
  ctx.restore();
}

function drawViewerSightlines(ctx, pos, cam, width, height) {
  const eyeProj = projectPoint({ x: pos.x, y: pos.y + 1.14, z: pos.z - 0.14 }, cam, width, height);
  if (!eyeProj) return;

  const screenCorners = [
    projectPoint({ x: -5.5, y: 6.75, z: 0.45 }, cam, width, height),
    projectPoint({ x: 5.5, y: 6.75, z: 0.45 }, cam, width, height),
    projectPoint({ x: 5.5, y: 2.15, z: 0.45 }, cam, width, height),
    projectPoint({ x: -5.5, y: 2.15, z: 0.45 }, cam, width, height),
  ];

  ctx.save();
  // Soft translucent view cone triangles to show how screen fills this person's eyes
  for (let i = 0; i < 4; i++) {
    const a = screenCorners[i];
    const b = screenCorners[(i + 1) % 4];
    if (!a || !b) continue;
    ctx.fillStyle = 'rgba(251, 191, 36, 0.045)';
    ctx.beginPath();
    ctx.moveTo(eyeProj.x, eyeProj.y);
    ctx.lineTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.closePath();
    ctx.fill();
  }

  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.42)';
  ctx.lineWidth = 1.1;
  screenCorners.forEach((corner) => {
    if (!corner) return;
    ctx.beginPath();
    ctx.moveTo(eyeProj.x, eyeProj.y);
    ctx.lineTo(corner.x, corner.y);
    ctx.stroke();
  });
  ctx.restore();
}

function drawFirstPersonArmrests(ctx, width, height) {
  ctx.save();
  const armH = Math.max(30, height * 0.13);
  const armW = Math.max(66, width * 0.14);

  // Left & right foreground recliner armrests at bottom viewport corners
  [
    { side: 'left', pts: [[0, height], [armW, height], [armW * 0.62, height - armH], [0, height - armH * 0.88]] },
    { side: 'right', pts: [[width, height], [width - armW, height], [width - armW * 0.62, height - armH], [width, height - armH * 0.88]] },
  ].forEach(({ pts }) => {
    const grad = ctx.createLinearGradient(0, height - armH, 0, height);
    grad.addColorStop(0, '#1e2030');
    grad.addColorStop(1, '#090a10');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(232, 181, 77, 0.25)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(pts[2][0], pts[2][1]);
    ctx.lineTo(pts[3][0], pts[3][1]);
    ctx.stroke();
  });
  ctx.restore();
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
  movieDimension = '2D',
  screenImageEl = null,
  occupiedSeats = [],
  selectedSeats = [],
  previewSeat = 'E6',
  hideOwnSeat = false,
}) {
  if (!ctx || width <= 0 || height <= 0) return { screenRect: null, seatHitboxes: [] };

  // Background atmosphere (Seat POV stays deep pitch-dark like a real darkened theatre)
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  if (mode === 'seat') {
    bg.addColorStop(0, '#010102');
    bg.addColorStop(0.55, '#040407');
    bg.addColorStop(1, '#020203');
  } else {
    bg.addColorStop(0, '#040407');
    bg.addColorStop(0.5, '#090a11');
    bg.addColorStop(1, '#040406');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Draw walls, sconces, ceiling, stage plinth & EXIT signs
  drawAuditoriumShell(ctx, cam, width, height, mode);

  // Draw curved cinema screen + red velvet curtains
  const screenRect = drawCurvedScreen(ctx, cam, width, height, movieTitle, screenImageEl, movieDimension);

  // Draw stepped risers, glowing aisle steps & balcony parapet
  drawTierRisers(ctx, cam, width, height, mode);

  // Build seat descriptors and depth-sort back-to-front
  const occupiedSet = new Set(occupiedSeats);
  const selectedSet = new Set(selectedSeats);
  const activeParsed = parseSeatId(previewSeat);

  const seatQueue = [];
  for (let rIdx = 0; rIdx < SEAT_ROWS.length; rIdx++) {
    const rowLetter = SEAT_ROWS[rIdx].row;
    for (let col = 1; col <= COLS_PER_ROW; col++) {
      const pos = getSeatWorldPos(rIdx, col);
      // In Seat POV mode, hide own seat AND seats strictly behind the viewer's head
      if (hideOwnSeat && activeParsed) {
        if (rIdx === activeParsed.rowIndex && col === activeParsed.colNumber) continue;
        if (pos.z > cam.eye.z + 0.35) continue;
      }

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
  const seatW = 0.31;

  for (let i = 0; i < seatQueue.length; i++) {
    const item = seatQueue[i];
    const { seatId, pos } = item;
    const isOccupied = occupiedSet.has(seatId);
    const isViewerSeat = (mode === 'hall' || !hideOwnSeat) && seatId === previewSeat;
    const cameraInFrontOfSeat = cam.eye.z < pos.z + 0.14;

    const colors = getSeatColors(seatId, {
      isOccupied,
      isSelected: selectedSet.has(seatId),
      isPreview: seatId === previewSeat,
      inBestZone: isBestViewZoneSeat(seatId),
      mode,
    });

    // Seat cushion base
    const basePts = [
      projectPoint({ x: pos.x - seatW, y: pos.y + 0.2, z: pos.z - 0.3 }, cam, width, height),
      projectPoint({ x: pos.x + seatW, y: pos.y + 0.2, z: pos.z - 0.3 }, cam, width, height),
      projectPoint({ x: pos.x + seatW, y: pos.y + 0.2, z: pos.z + 0.14 }, cam, width, height),
      projectPoint({ x: pos.x - seatW, y: pos.y + 0.2, z: pos.z + 0.14 }, cam, width, height),
    ];
    // High rounded backrest facing screen (-Z)
    const backPts = [
      projectPoint({ x: pos.x - seatW, y: pos.y + 0.92, z: pos.z + 0.15 }, cam, width, height),
      projectPoint({ x: pos.x + seatW, y: pos.y + 0.92, z: pos.z + 0.15 }, cam, width, height),
      projectPoint({ x: pos.x + seatW, y: pos.y + 0.18, z: pos.z + 0.14 }, cam, width, height),
      projectPoint({ x: pos.x - seatW, y: pos.y + 0.18, z: pos.z + 0.14 }, cam, width, height),
    ];
    // Rounded headrest pillow pad
    const headPts = [
      projectPoint({ x: pos.x - seatW * 0.84, y: pos.y + 0.94, z: pos.z + 0.13 }, cam, width, height),
      projectPoint({ x: pos.x + seatW * 0.84, y: pos.y + 0.94, z: pos.z + 0.13 }, cam, width, height),
      projectPoint({ x: pos.x + seatW * 0.84, y: pos.y + 0.72, z: pos.z + 0.14 }, cam, width, height),
      projectPoint({ x: pos.x - seatW * 0.84, y: pos.y + 0.72, z: pos.z + 0.14 }, cam, width, height),
    ];
    // Left & right padded armrests
    const leftArm = [
      projectPoint({ x: pos.x - seatW - 0.06, y: pos.y + 0.44, z: pos.z - 0.22 }, cam, width, height),
      projectPoint({ x: pos.x - seatW + 0.02, y: pos.y + 0.44, z: pos.z - 0.22 }, cam, width, height),
      projectPoint({ x: pos.x - seatW + 0.02, y: pos.y + 0.44, z: pos.z + 0.14 }, cam, width, height),
      projectPoint({ x: pos.x - seatW - 0.06, y: pos.y + 0.44, z: pos.z + 0.14 }, cam, width, height),
    ];
    const rightArm = [
      projectPoint({ x: pos.x + seatW - 0.02, y: pos.y + 0.44, z: pos.z - 0.22 }, cam, width, height),
      projectPoint({ x: pos.x + seatW + 0.06, y: pos.y + 0.44, z: pos.z - 0.22 }, cam, width, height),
      projectPoint({ x: pos.x + seatW + 0.06, y: pos.y + 0.44, z: pos.z + 0.14 }, cam, width, height),
      projectPoint({ x: pos.x + seatW - 0.02, y: pos.y + 0.44, z: pos.z + 0.14 }, cam, width, height),
    ];

    if (backPts.some((p) => !p)) continue;

    drawPolygon(ctx, basePts, colors.base, null);
    if (!cameraInFrontOfSeat && (isOccupied || isViewerSeat)) {
      drawSeatedPerson(ctx, pos, cam, width, height, { isViewer: isViewerSeat, seatId });
    }
    drawRoundedChairPolygon(ctx, backPts, colors.back, colors.stroke, seatId === previewSeat && mode === 'hall' ? 2 : 0.8);
    drawRoundedChairPolygon(ctx, headPts, colors.top, null, 0.8, colors.rim);
    drawPolygon(ctx, leftArm, colors.arm, null);
    drawPolygon(ctx, rightArm, colors.arm, null);
    if (cameraInFrontOfSeat && (isOccupied || isViewerSeat)) {
      drawSeatedPerson(ctx, pos, cam, width, height, { isViewer: isViewerSeat, seatId });
    }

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

  // Draw person sightlines in 3D Hall mode or pulled-back Seat View, or armrests in 1st-person POV
  if ((mode === 'hall' || !hideOwnSeat) && activeParsed) {
    const viewerPos = getSeatWorldPos(activeParsed.rowIndex, activeParsed.colNumber);
    drawViewerSightlines(ctx, viewerPos, cam, width, height);
  } else if (hideOwnSeat) {
    drawFirstPersonArmrests(ctx, width, height);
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
