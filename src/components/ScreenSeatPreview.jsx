import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Eye,
  Compass,
  Maximize2,
  Sparkles,
  Play,
  X,
  RotateCcw,
  Building2,
} from 'lucide-react';
import { computeSeatViewMetrics } from '../utils/seatLayout.js';
import {
  getHallCameraPose,
  getSeatCameraPose,
  lerpCameraPose,
  renderAuditoriumScene,
  hitTestAuditoriumSeat,
} from '../utils/cinema3dRenderer.js';
import { backdropUrl, posterUrl, tmdb } from '../api/tmdb.js';

const COMFORT_COLORS = {
  sweet: { bg: 'rgba(16, 185, 129, 0.16)', border: 'rgba(16, 185, 129, 0.45)', text: '#34d399', stroke: '#34d399' },
  good: { bg: 'rgba(232, 181, 77, 0.14)', border: 'rgba(232, 181, 77, 0.4)', text: '#e8b54d', stroke: '#e8b54d' },
  balcony: { bg: 'rgba(56, 189, 248, 0.14)', border: 'rgba(56, 189, 248, 0.4)', text: '#38bdf8', stroke: '#38bdf8' },
  close: { bg: 'rgba(245, 158, 11, 0.16)', border: 'rgba(245, 158, 11, 0.45)', text: '#fbbf24', stroke: '#fbbf24' },
  angled: { bg: 'rgba(224, 90, 79, 0.16)', border: 'rgba(224, 90, 79, 0.45)', text: '#f87171', stroke: '#f87171' },
};

function ScoreRing({ score, color }) {
  const radius = 17;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.max(0, Math.min(100, score)) / 100) * circumference;

  return (
    <div style={{ position: 'relative', width: '44px', height: '44px', flexShrink: 0 }} title={`Viewing Comfort Score: ${score}/100`}>
      <svg width="44" height="44" viewBox="0 0 44 44" style={{ transform: 'rotate(-90deg)' }}>
        <circle cx="22" cy="22" r={radius} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="4" />
        <circle
          cx="22"
          cy="22"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="4"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
        />
      </svg>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '12px',
          fontWeight: 800,
          color: '#f3f1ea',
        }}
      >
        {score}
      </div>
    </div>
  );
}

function pickTrailerEmbedInfo(details, fallbackTitle) {
  const videos = details?.videos?.results || [];
  const trailer =
    videos.find((v) => v.site === 'YouTube' && v.type === 'Trailer' && v.official) ||
    videos.find((v) => v.site === 'YouTube' && v.type === 'Trailer') ||
    videos.find((v) => v.site === 'YouTube');
  const titleQuery = encodeURIComponent(`${fallbackTitle || 'movie'} official trailer`);
  const searchUrl = `https://www.youtube.com/results?search_query=${titleQuery}`;
  if (trailer?.key) {
    return {
      hasDirectKey: true,
      embedUrl: `https://www.youtube-nocookie.com/embed/${trailer.key}?autoplay=1&rel=0&playsinline=1`,
      watchUrl: `https://www.youtube.com/watch?v=${trailer.key}`,
      searchUrl,
    };
  }
  return {
    hasDirectKey: false,
    embedUrl: null,
    watchUrl: searchUrl,
    searchUrl,
  };
}

export default function ScreenSeatPreview({
  seatId = 'E6',
  movie,
  selectedSeats = [],
  occupiedSeats = [],
  onSelectSeat,
  onToggleSeat,
  fullStage = false,
  cameraMode = 'seat',
  onRequestSeatView,
}) {
  const metrics = computeSeatViewMetrics(seatId);
  const badgeStyle = COMFORT_COLORS[metrics.comfortLevel] || COMFORT_COLORS.good;

  const [lookOffset, setLookOffset] = useState({ yaw: 0, pitch: 0, zoom: 1 });
  const [hallOrbit, setHallOrbit] = useState({ yaw: -0.44, pitch: 0.44, zoom: 1 });
  const [screenRect, setScreenRect] = useState(null);
  const [playingTrailer, setPlayingTrailer] = useState(false);
  const [trailerInfo, setTrailerInfo] = useState(null);
  const [loadingTrailer, setLoadingTrailer] = useState(false);

  const canvasRef = useRef(null);
  const imageRef = useRef(null);
  const currentCamRef = useRef(
    cameraMode === 'hall' ? getHallCameraPose(-0.44, 0.44, 1) : getSeatCameraPose(seatId, 0, 0, 1)
  );
  const hitboxesRef = useRef([]);
  const dragRef = useRef({ active: false, moved: false, startX: 0, startY: 0, baseYaw: 0, basePitch: 0 });
  const [imageVersion, setImageVersion] = useState(0);

  useEffect(() => {
    if (cameraMode === 'hall') {
      setPlayingTrailer(false);
    }
  }, [cameraMode]);

  useEffect(() => {
    // Reset head look offset gently when changing active seat
    setLookOffset({ yaw: 0, pitch: 0, zoom: 1 });
  }, [seatId]);

  const screenImage =
    backdropUrl(movie?.backdrop_path, 'w780') ||
    posterUrl(movie?.poster_path, 'w500') ||
    null;

  // Preload TMDB artwork for canvas drawing
  useEffect(() => {
    if (!screenImage) {
      imageRef.current = null;
      return undefined;
    }
    let mounted = true;
    const img = new Image();
    img.onload = () => {
      if (!mounted) return;
      imageRef.current = img;
      setImageVersion((v) => v + 1);
    };
    img.src = screenImage;
    return () => {
      mounted = false;
    };
  }, [screenImage]);

  const paintFrame = useCallback(
    (camPose) => {
      const canvas = canvasRef.current;
      if (!canvas || typeof canvas.getContext !== 'function') return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1;
      const cssW = canvas.clientWidth || (fullStage ? 720 : 380);
      const cssH = canvas.clientHeight || (fullStage ? 360 : 210);
      if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      const result = renderAuditoriumScene({
        ctx,
        width: cssW,
        height: cssH,
        cam: camPose,
        mode: cameraMode,
        movieTitle: movie?.title || movie?.name || '4K LASER PROJECTION',
        screenImageEl: imageRef.current,
        occupiedSeats,
        selectedSeats,
        previewSeat: metrics.seatId,
        hideOwnSeat: cameraMode === 'seat',
      });
      ctx.restore();

      hitboxesRef.current = result.seatHitboxes || [];
      setScreenRect(result.screenRect || null);
    },
    [cameraMode, fullStage, metrics.seatId, movie?.name, movie?.title, occupiedSeats, selectedSeats]
  );

  // Smooth fly-in animation when switching mode, seat, or orbit angles
  useEffect(() => {
    const targetPose =
      cameraMode === 'hall'
        ? getHallCameraPose(hallOrbit.yaw, hallOrbit.pitch, hallOrbit.zoom)
        : getSeatCameraPose(metrics.seatId, lookOffset.yaw, lookOffset.pitch, lookOffset.zoom);

    const startPose = currentCamRef.current || targetPose;
    const isDragging = dragRef.current.active;

    if (isDragging || typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') {
      currentCamRef.current = targetPose;
      paintFrame(targetPose);
      return undefined;
    }

    let frameId = null;
    const durationMs = 340;
    const startTs = performance.now();

    const step = (now) => {
      const elapsed = now - startTs;
      const rawT = Math.min(1, elapsed / durationMs);
      const easeOut = 1 - Math.pow(1 - rawT, 3);
      const blended = lerpCameraPose(startPose, targetPose, easeOut);
      currentCamRef.current = blended;
      paintFrame(blended);
      if (rawT < 1) {
        frameId = window.requestAnimationFrame(step);
      }
    };

    frameId = window.requestAnimationFrame(step);
    return () => {
      if (frameId !== null) window.cancelAnimationFrame(frameId);
    };
  }, [cameraMode, hallOrbit, lookOffset, metrics.seatId, imageVersion, paintFrame]);

  // Repaint on container resize
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleResize = () => {
      paintFrame(currentCamRef.current);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [paintFrame]);

  const handlePointerDown = (e) => {
    if (playingTrailer) return;
    const state = cameraMode === 'hall' ? hallOrbit : lookOffset;
    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      baseYaw: state.yaw,
      basePitch: state.pitch,
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      dragRef.current.moved = true;
    }
    const sens = cameraMode === 'hall' ? 0.006 : 0.0045;
    if (cameraMode === 'hall') {
      setHallOrbit((prev) => ({
        ...prev,
        yaw: Math.max(-1.25, Math.min(1.25, dragRef.current.baseYaw - dx * sens)),
        pitch: Math.max(0.14, Math.min(1.02, dragRef.current.basePitch + dy * sens)),
      }));
    } else {
      setLookOffset((prev) => ({
        ...prev,
        yaw: Math.max(-0.9, Math.min(0.9, dragRef.current.baseYaw + dx * sens)),
        pitch: Math.max(-0.4, Math.min(0.5, dragRef.current.basePitch - dy * sens)),
      }));
    }
  };

  const handlePointerUp = (e) => {
    const wasMoved = dragRef.current.moved;
    dragRef.current.active = false;
    e.currentTarget.releasePointerCapture?.(e.pointerId);

    // Click in 3D Hall mode picks the clicked seat
    if (!wasMoved && cameraMode === 'hall' && canvasRef.current) {
      const rect = canvasRef.current.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const hitSeatId = hitTestAuditoriumSeat(hitboxesRef.current, px, py);
      if (hitSeatId) {
        if (onToggleSeat && !occupiedSeats.includes(hitSeatId)) {
          onToggleSeat(hitSeatId);
        } else if (onSelectSeat) {
          onSelectSeat(hitSeatId);
        }
      }
    }
  };

  const handleWheel = (e) => {
    if (playingTrailer) return;
    const delta = e.deltaY > 0 ? -0.08 : 0.08;
    if (cameraMode === 'hall') {
      setHallOrbit((prev) => ({ ...prev, zoom: Math.max(0.7, Math.min(1.9, prev.zoom + delta)) }));
    } else {
      setLookOffset((prev) => ({ ...prev, zoom: Math.max(0.75, Math.min(1.6, prev.zoom + delta)) }));
    }
  };

  const handlePlayTrailer = async () => {
    if (playingTrailer) {
      setPlayingTrailer(false);
      return;
    }
    if (cameraMode === 'hall' && onRequestSeatView) {
      onRequestSeatView();
    }
    setLookOffset({ yaw: 0, pitch: 0, zoom: 1 });
    if (movie?.videos?.results?.length) {
      setTrailerInfo(pickTrailerEmbedInfo(movie, movie?.title || movie?.name));
      setPlayingTrailer(true);
      return;
    }
    setLoadingTrailer(true);
    try {
      const mediaType = movie?.media_type === 'tv' ? 'tv' : 'movie';
      const details = movie?.id ? await tmdb.details(movie.id, mediaType) : null;
      setTrailerInfo(pickTrailerEmbedInfo(details || movie, movie?.title || movie?.name));
    } catch {
      setTrailerInfo(pickTrailerEmbedInfo(movie, movie?.title || movie?.name));
    } finally {
      setLoadingTrailer(false);
      setPlayingTrailer(true);
    }
  };

  const angleLabel =
    metrics.horizontalAngleDeg === 0
      ? '0° Dead Center'
      : metrics.horizontalAngleDeg < 0
      ? `${Math.abs(metrics.horizontalAngleDeg)}° Left Offset`
      : `${metrics.horizontalAngleDeg}° Right Offset`;

  const tiltLabel =
    Math.abs(metrics.verticalTiltDeg) <= 2
      ? 'Eye-Level (0°)'
      : metrics.verticalTiltDeg > 0
      ? `+${metrics.verticalTiltDeg}° Looking Up`
      : `${metrics.verticalTiltDeg}° Elevated Down`;

  return (
    <div
      className="seat-screen-preview"
      aria-label={`Screen view simulation from seat ${metrics.seatId}`}
      style={{
        background: '#0b0b0f',
        border: '1px solid rgba(255, 255, 255, 0.1)',
        borderRadius: '14px',
        padding: fullStage ? '1rem 1.1rem' : '1rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.8rem',
      }}
    >
      {/* Header Bar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
          {cameraMode === 'hall' ? <Building2 size={15} color="#e8b54d" /> : <Eye size={15} color="#e8b54d" />}
          <span style={{ fontSize: '12px', fontWeight: 800, letterSpacing: '0.06em', textTransform: 'uppercase', color: '#f3f1ea' }}>
            {cameraMode === 'hall' ? '3D Auditorium Hall' : 'Screen View From Seat'}
          </span>
        </div>

        <span
          style={{
            fontSize: '12px',
            fontWeight: 800,
            padding: '3px 10px',
            borderRadius: '999px',
            background: 'rgba(232, 181, 77, 0.16)',
            border: '1px solid rgba(232, 181, 77, 0.45)',
            color: '#e8b54d',
          }}
        >
          Seat {metrics.seatId} • {metrics.tierName}
        </span>
      </div>

      {/* Selected seats switcher chips (if multiple seats chosen) */}
      {selectedSeats.length > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '11px', color: '#94a3b8' }}>Jump to seat:</span>
          {selectedSeats.map((sid) => {
            const isActive = sid === metrics.seatId;
            return (
              <button
                key={sid}
                type="button"
                onClick={() => {
                  onSelectSeat?.(sid);
                  onRequestSeatView?.();
                }}
                title={`Sit in seat ${sid} for first-person POV`}
                style={{
                  borderRadius: '999px',
                  padding: '2px 9px',
                  fontSize: '11px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  border: isActive ? '1px solid #4ade80' : '1px solid rgba(34,197,94,0.35)',
                  background: isActive ? '#22c55e' : 'rgba(34,197,94,0.14)',
                  color: isActive ? '#052e16' : '#86efac',
                }}
              >
                {sid}
              </button>
            );
          })}
        </div>
      )}

      {/* Interactive 3D Canvas Stage */}
      <div
        className={`seat-canvas-stage ${fullStage ? 'seat-canvas-stage--full' : ''}`}
        style={{
          position: 'relative',
          borderRadius: '10px',
          overflow: 'hidden',
          background: '#050508',
          border: '1px solid rgba(255, 255, 255, 0.09)',
          touchAction: 'none',
          cursor: playingTrailer ? 'default' : cameraMode === 'hall' ? 'grab' : 'move',
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onWheel={handleWheel}
      >
        <canvas
          ref={canvasRef}
          style={{
            width: '100%',
            height: '100%',
            display: 'block',
          }}
        />

        {/* In-screen Trailer Player overlay in Seat POV */}
        {playingTrailer && trailerInfo && (
          <div
            style={{
              position: 'absolute',
              left: screenRect ? `${Math.max(6, screenRect.x)}px` : '14%',
              top: screenRect ? `${Math.max(6, screenRect.y)}px` : '12%',
              width: screenRect ? `${Math.max(180, screenRect.width)}px` : '72%',
              height: screenRect ? `${Math.max(95, screenRect.height)}px` : '52%',
              zIndex: 8,
              borderRadius: '6px',
              overflow: 'hidden',
              border: '2px solid rgba(232, 181, 77, 0.75)',
              boxShadow: '0 0 32px rgba(232, 181, 77, 0.35)',
              background: '#08090e',
            }}
          >
            {trailerInfo.hasDirectKey && trailerInfo.embedUrl ? (
              <iframe
                src={trailerInfo.embedUrl}
                title={`${movie?.title || 'Movie'} trailer from seat ${metrics.seatId}`}
                allow="autoplay; encrypted-media; picture-in-picture"
                allowFullScreen
                style={{ width: '100%', height: '100%', border: 'none' }}
              />
            ) : (
              <div
                style={{
                  width: '100%',
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  padding: '8px 12px',
                  textAlign: 'center',
                  background: 'radial-gradient(circle at center, rgba(232,181,77,0.18), rgba(8,9,14,0.96))',
                }}
              >
                <span style={{ fontSize: '10.5px', fontWeight: 700, color: '#f3f1ea' }}>
                  {movie?.title || 'Trailer'} — Inline embed not listed on TMDB
                </span>
                <a
                  href={trailerInfo.watchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '5px 10px',
                    borderRadius: '999px',
                    background: '#e8b54d',
                    color: '#0b0b0f',
                    fontSize: '10.5px',
                    fontWeight: 800,
                    textDecoration: 'none',
                  }}
                >
                  <Play size={11} />
                  <span>Watch Trailer on YouTube ↗</span>
                </a>
              </div>
            )}
            <button
              type="button"
              onClick={() => setPlayingTrailer(false)}
              aria-label="Close screen trailer"
              style={{
                position: 'absolute',
                top: '6px',
                right: '6px',
                background: 'rgba(11,11,15,0.85)',
                color: '#ffffff',
                border: '1px solid rgba(255,255,255,0.25)',
                borderRadius: '999px',
                width: '26px',
                height: '26px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <X size={13} />
            </button>
          </div>
        )}

        {/* Top-Right Quick Controls: Sit in Seat POV + Trailer + Reset View */}
        <div
          style={{
            position: 'absolute',
            top: '8px',
            right: '8px',
            display: 'flex',
            gap: '6px',
            zIndex: 9,
          }}
        >
          {cameraMode === 'hall' && onRequestSeatView && (
            <button
              type="button"
              onClick={onRequestSeatView}
              style={{
                borderRadius: '999px',
                padding: '5px 11px',
                fontSize: '11px',
                fontWeight: 800,
                background: 'rgba(232, 181, 77, 0.92)',
                border: '1px solid rgba(254, 240, 138, 0.7)',
                color: '#090a0f',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                boxShadow: '0 4px 12px rgba(0,0,0,0.35)',
              }}
            >
              <Eye size={11} />
              <span>Sit in {metrics.seatId}</span>
            </button>
          )}
          <button
            type="button"
            onClick={handlePlayTrailer}
            disabled={loadingTrailer}
            style={{
              background: playingTrailer ? '#e8b54d' : 'rgba(11,11,15,0.78)',
              color: playingTrailer ? '#0b0b0f' : '#f3f1ea',
              border: '1px solid rgba(232,181,77,0.45)',
              borderRadius: '999px',
              padding: '4px 10px',
              fontSize: '11px',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              backdropFilter: 'blur(6px)',
            }}
          >
            <Play size={11} fill="currentColor" />
            <span>{loadingTrailer ? 'Loading...' : playingTrailer ? 'Stop Trailer' : 'Trailer'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setLookOffset({ yaw: 0, pitch: 0, zoom: 1 });
              setHallOrbit({ yaw: -0.44, pitch: 0.44, zoom: 1 });
            }}
            title="Reset 3D camera angle"
            aria-label="Reset 3D camera"
            style={{
              background: 'rgba(11,11,15,0.78)',
              color: '#cbd5e1',
              border: '1px solid rgba(255,255,255,0.16)',
              borderRadius: '999px',
              width: '26px',
              height: '26px',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <RotateCcw size={12} />
          </button>
        </div>

        {/* Bottom Caption inside 3D stage */}
        <div
          style={{
            position: 'absolute',
            bottom: '8px',
            left: '50%',
            transform: 'translateX(-50%)',
            background: 'rgba(11,11,15,0.78)',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: '999px',
            padding: '3px 11px',
            fontSize: '10.5px',
            color: '#cbd5e1',
            whiteSpace: 'nowrap',
            pointerEvents: 'none',
            zIndex: 5,
            backdropFilter: 'blur(6px)',
          }}
        >
          {cameraMode === 'hall'
            ? '3D Auditorium • Drag to orbit, tap any chair to select'
            : `Your view from ${metrics.seatId} — drag or scroll to look around`}
        </div>
      </div>

      {/* Score Ring + Comfort Verdict Strip */}
      <div
        style={{
          padding: '8px 12px',
          borderRadius: '10px',
          background: badgeStyle.bg,
          border: `1px solid ${badgeStyle.border}`,
          color: badgeStyle.text,
          fontSize: '12px',
          fontWeight: 700,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <ScoreRing score={metrics.viewScore} color={badgeStyle.stroke} />
          <div>
            <div style={{ fontSize: '10px', letterSpacing: '0.07em', textTransform: 'uppercase', color: '#94a3b8' }}>
              Your Seat {metrics.seatId} • ₹{metrics.priceInr}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '5px', marginTop: '2px', color: badgeStyle.text }}>
              <Sparkles size={13} />
              <span>{metrics.comfortLabel}</span>
            </div>
          </div>
        </div>
        <span style={{ fontSize: '11px', color: '#cbd5e1', fontWeight: 700 }}>
          {metrics.viewScore}/100 View Score
        </span>
      </div>

      {/* Geometry Telemetry Grid */}
      <div className="seat-telemetry-grid">
        <div style={{ background: '#16161c', padding: '8px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.06)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '10px', color: '#94a3b8' }}>
            <Compass size={11} />
            <span>Horizontal</span>
          </div>
          <div style={{ fontSize: '11.5px', fontWeight: 700, color: '#f3f1ea', marginTop: '3px' }}>{angleLabel}</div>
        </div>
        <div style={{ background: '#16161c', padding: '8px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.06)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '10px', color: '#94a3b8' }}>
            <Eye size={11} />
            <span>Vertical Tilt</span>
          </div>
          <div style={{ fontSize: '11.5px', fontWeight: 700, color: '#f3f1ea', marginTop: '3px' }}>{tiltLabel}</div>
        </div>
        <div style={{ background: '#16161c', padding: '8px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.06)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '10px', color: '#94a3b8' }}>
            <Maximize2 size={11} />
            <span>Screen Scale</span>
          </div>
          <div style={{ fontSize: '11.5px', fontWeight: 700, color: '#f3f1ea', marginTop: '3px' }}>{metrics.screenScale}× FOV</div>
        </div>
      </div>
    </div>
  );
}
