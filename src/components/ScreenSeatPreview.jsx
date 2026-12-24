import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Eye,
  Compass,
  Maximize2,
  Minimize2,
  Sparkles,
  Play,
  RotateCcw,
  Building2,
  ZoomIn,
  ZoomOut,
  Sun,
  Moon,
} from 'lucide-react';
import {
  DEFAULT_SEAT_LAYOUT,
  parseSeatId,
  isBestViewZoneSeat,
  computeSeatViewMetrics,
} from '../utils/seatLayout.js';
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
      embedUrl: `https://www.youtube.com/embed/${trailer.key}?autoplay=1&mute=1&rel=0&playsinline=1`,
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
  seatLayout = DEFAULT_SEAT_LAYOUT,
  selectedSeats = [],
  occupiedSeats = [],
  onSelectSeat,
  onToggleSeat,
  fullStage = false,
  cameraMode = 'seat',
  movieDimension = '2D',
  seatViewDimension,
  onSeatViewDimensionChange,
  onRequestSeatView,
  onRequestHallView,
}) {
  const activeLayout = seatLayout?.rows?.length ? seatLayout : DEFAULT_SEAT_LAYOUT;
  const metrics = computeSeatViewMetrics(seatId, activeLayout);
  const badgeStyle = COMFORT_COLORS[metrics.comfortLevel] || COMFORT_COLORS.good;

  const [internalSeatDim, setInternalSeatDim] = useState('3d');
  const activeSeatDim = seatViewDimension ?? internalSeatDim;
  const is2DSeatView = cameraMode === 'seat' && activeSeatDim === '2d';
  const [lightingMode, setLightingMode] = useState('dark');

  const handleSeatDimChange = (nextDim) => {
    setInternalSeatDim(nextDim);
    onSeatViewDimensionChange?.(nextDim);
  };

  const [lookOffset, setLookOffset] = useState({ yaw: 0, pitch: 0, zoom: 1 });
  const [hallOrbit, setHallOrbit] = useState({ yaw: -0.44, pitch: 0.44, zoom: 1 });
  const [screenRect, setScreenRect] = useState(null);
  const [playingTrailer, setPlayingTrailer] = useState(false);
  const [trailerInfo, setTrailerInfo] = useState(null);
  const [loadingTrailer, setLoadingTrailer] = useState(false);
  const [trailerLoaded, setTrailerLoaded] = useState(false);
  const [trailerSlowFallback, setTrailerSlowFallback] = useState(false);

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [webglReady, setWebglReady] = useState(false);

  const stageRef = useRef(null);
  const webglHostRef = useRef(null);
  const webglCtrlRef = useRef(null);
  const canvasRef = useRef(null);
  const imageRef = useRef(null);
  const currentCamRef = useRef(
    cameraMode === 'hall'
      ? getHallCameraPose(-0.44, 0.44, 1, activeLayout)
      : getSeatCameraPose(seatId, 0, 0, 1, activeLayout)
  );
  const hitboxesRef = useRef([]);
  const dragRef = useRef({ active: false, moved: false, startX: 0, startY: 0, baseYaw: 0, basePitch: 0 });
  const [imageVersion, setImageVersion] = useState(0);

  useEffect(() => {
    if (!playingTrailer) {
      setTrailerLoaded(false);
      setTrailerSlowFallback(false);
      return undefined;
    }
    setTrailerLoaded(false);
    setTrailerSlowFallback(false);
    const t = setTimeout(() => {
      setTrailerSlowFallback(true);
    }, 3500);
    return () => clearTimeout(t);
  }, [playingTrailer, trailerInfo?.embedUrl]);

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
      if (webglCtrlRef.current && typeof webglCtrlRef.current.renderPose === 'function') {
        const result = webglCtrlRef.current.renderPose(camPose);
        if (result?.screenRect) setScreenRect(result.screenRect);
        return;
      }

      const canvas = canvasRef.current;
      if (!canvas || typeof canvas.getContext !== 'function') return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1;
      const cssW = canvas.clientWidth || (fullStage ? 720 : 380);
      const cssH = canvas.clientHeight || (fullStage ? 430 : 210);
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
        lightingMode,
        layout: activeLayout,
        movieTitle: movie?.title || movie?.name || '4K LASER PROJECTION',
        movieDimension,
        screenImageEl: imageRef.current,
        occupiedSeats,
        selectedSeats,
        previewSeat: metrics.seatId,
        hideOwnSeat: cameraMode === 'seat' && !camPose?.isPulledBack,
      });
      ctx.restore();

      hitboxesRef.current = result.seatHitboxes || [];
      setScreenRect(result.screenRect || null);
    },
    [cameraMode, lightingMode, activeLayout, fullStage, metrics.seatId, movie?.name, movie?.title, movieDimension, occupiedSeats, selectedSeats]
  );

  // Lazy-mount Three.js WebGL 3D cinema engine when stage is in 3D mode
  useEffect(() => {
    if (is2DSeatView || !webglHostRef.current) {
      if (webglCtrlRef.current) {
        webglCtrlRef.current.dispose();
        webglCtrlRef.current = null;
        setWebglReady(false);
      }
      return undefined;
    }

    let disposed = false;
    import('../utils/cinema3dWebgl.js')
      .then(({ createCinema3dController }) => {
        if (disposed || !webglHostRef.current) return;
        const ctrl = createCinema3dController(webglHostRef.current);
        if (!ctrl) {
          setWebglReady(false);
          return;
        }
        webglCtrlRef.current = ctrl;
        setWebglReady(true);
        ctrl.applySceneState({
          mode: cameraMode,
          lightingMode,
          layout: activeLayout,
          movieTitle: movie?.title || movie?.name || '4K LASER PROJECTION',
          movieDimension,
          screenImageUrl: screenImage,
          occupiedSeats,
          selectedSeats,
          previewSeat: metrics.seatId,
          onReady: () => {
            if (!disposed && webglCtrlRef.current) {
              const res = webglCtrlRef.current.renderPose(currentCamRef.current);
              if (res?.screenRect) setScreenRect(res.screenRect);
            }
          },
        });
        paintFrame(currentCamRef.current);
      })
      .catch(() => {
        if (!disposed) setWebglReady(false);
      });

    return () => {
      disposed = true;
      if (webglCtrlRef.current) {
        webglCtrlRef.current.dispose();
        webglCtrlRef.current = null;
      }
      setWebglReady(false);
    };
    // Mount once per 2D/3D stage toggle; state updates sync below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [is2DSeatView]);

  // Keep WebGL scene materials, lighting, theater layout & screen synced with active seat/mode/movie
  useEffect(() => {
    if (is2DSeatView || !webglCtrlRef.current) return;
    webglCtrlRef.current.applySceneState({
      mode: cameraMode,
      lightingMode,
      layout: activeLayout,
      movieTitle: movie?.title || movie?.name || '4K LASER PROJECTION',
      movieDimension,
      screenImageUrl: screenImage,
      occupiedSeats,
      selectedSeats,
      previewSeat: metrics.seatId,
      onReady: () => {
        if (webglCtrlRef.current) {
          const res = webglCtrlRef.current.renderPose(currentCamRef.current);
          if (res?.screenRect) setScreenRect(res.screenRect);
        }
      },
    });
    paintFrame(currentCamRef.current);
  }, [is2DSeatView, webglReady, cameraMode, lightingMode, activeLayout, movie?.title, movie?.name, movieDimension, screenImage, occupiedSeats, selectedSeats, metrics.seatId, paintFrame]);

  // Smooth fly-in animation when switching mode, seat, or orbit angles
  useEffect(() => {
    if (is2DSeatView) return undefined;
    const targetPose =
      cameraMode === 'hall'
        ? getHallCameraPose(hallOrbit.yaw, hallOrbit.pitch, hallOrbit.zoom, activeLayout)
        : getSeatCameraPose(metrics.seatId, lookOffset.yaw, lookOffset.pitch, lookOffset.zoom, activeLayout);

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
  }, [cameraMode, hallOrbit, lookOffset, metrics.seatId, imageVersion, is2DSeatView, activeLayout, paintFrame]);

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement === stageRef.current));
      if (!is2DSeatView) paintFrame(currentCamRef.current);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, [is2DSeatView, paintFrame]);

  const handleToggleFullscreen = async () => {
    const el = stageRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement === el && document.exitFullscreen) {
        await document.exitFullscreen();
        return;
      }
      if (!document.fullscreenElement && typeof el.requestFullscreen === 'function') {
        await el.requestFullscreen();
        return;
      }
    } catch {
      // Fallback to CSS expanded stage below
    }
    setIsFullscreen((prev) => !prev);
  };

  // Repaint on container resize
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleResize = () => {
      if (!is2DSeatView) paintFrame(currentCamRef.current);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [is2DSeatView, paintFrame]);

  const handlePointerDown = (e) => {
    if (playingTrailer) return;
    // Never capture pointer when clicking any HUD button or interactive control
    if (e.target instanceof Element && e.target.closest('button, a, iframe, [role="group"]')) return;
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

    // Click in 3D Hall mode picks the clicked seat (WebGL raycast first, 2D hitbox fallback)
    if (!wasMoved && cameraMode === 'hall') {
      let hitSeatId = null;
      if (webglCtrlRef.current && typeof webglCtrlRef.current.pickSeatAtClientPoint === 'function') {
        hitSeatId = webglCtrlRef.current.pickSeatAtClientPoint(e.clientX, e.clientY);
      } else if (canvasRef.current) {
        const rect = canvasRef.current.getBoundingClientRect();
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;
        hitSeatId = hitTestAuditoriumSeat(hitboxesRef.current, px, py);
      }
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
      setLookOffset((prev) => ({ ...prev, zoom: Math.max(0.45, Math.min(1.6, prev.zoom + delta)) }));
    }
  };

  const adjustStageZoom = (delta) => {
    if (playingTrailer) return;
    if (cameraMode === 'hall') {
      setHallOrbit((prev) => ({
        ...prev,
        zoom: Math.max(0.7, Math.min(1.9, Number((prev.zoom + delta).toFixed(2)))),
      }));
    } else {
      setLookOffset((prev) => ({
        ...prev,
        zoom: Math.max(0.45, Math.min(1.6, Number((prev.zoom + delta).toFixed(2)))),
      }));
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
      ? 'Straight Center'
      : metrics.horizontalAngleDeg < 0
      ? `Left Side (${Math.abs(metrics.horizontalAngleDeg)}°)`
      : `Right Side (${metrics.horizontalAngleDeg}°)`;

  const tiltLabel =
    Math.abs(metrics.verticalTiltDeg) <= 2
      ? 'Eye Level'
      : metrics.verticalTiltDeg > 0
      ? 'Look Up Slightly'
      : 'Good Eye Level';

  const activeSeatParsed = parseSeatId(metrics.seatId, activeLayout) || {
    rowIndex: Math.min(4, Math.max(0, activeLayout.rowCount - 1)),
    colNumber: 6,
    unitX: (activeLayout.maxUnits || 13.25) / 2,
  };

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
            {cameraMode === 'hall'
              ? '3D Theatre Hall'
              : is2DSeatView
              ? '2D Screen View From Seat'
              : 'Screen View From Seat'}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          {cameraMode === 'seat' && (
            <div
              role="group"
              aria-label="Seat view dimension"
              style={{
                display: 'inline-flex',
                background: '#16161f',
                borderRadius: '999px',
                padding: '2px',
                border: '1px solid rgba(255,255,255,0.12)',
              }}
            >
              <button
                type="button"
                aria-pressed={activeSeatDim === '2d'}
                onClick={() => handleSeatDimChange('2d')}
                style={{
                  border: 'none',
                  borderRadius: '999px',
                  padding: '2px 9px',
                  fontSize: '11px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  background: activeSeatDim === '2d' ? '#e8b54d' : 'transparent',
                  color: activeSeatDim === '2d' ? '#0b0b0f' : '#cbd5e1',
                }}
              >
                2D View
              </button>
              <button
                type="button"
                aria-pressed={activeSeatDim === '3d'}
                onClick={() => handleSeatDimChange('3d')}
                style={{
                  border: 'none',
                  borderRadius: '999px',
                  padding: '2px 9px',
                  fontSize: '11px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  background: activeSeatDim === '3d' ? '#e8b54d' : 'transparent',
                  color: activeSeatDim === '3d' ? '#0b0b0f' : '#cbd5e1',
                }}
              >
                3D View
              </button>
            </div>
          )}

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
      </div>

      {/* Interactive 2D / 3D Seat View Stage */}
      <div
        ref={stageRef}
        className={`seat-canvas-stage ${fullStage ? 'seat-canvas-stage--full' : ''} ${isFullscreen ? 'is-stage-fullscreen' : ''}`}
        style={{
          position: 'relative',
          borderRadius: isFullscreen ? '0' : '10px',
          overflow: 'hidden',
          background: '#030305',
          border: movieDimension === '3D' ? '1px solid rgba(56, 189, 248, 0.35)' : '1px solid rgba(255, 255, 255, 0.09)',
          touchAction: is2DSeatView ? 'auto' : 'none',
          cursor: is2DSeatView || playingTrailer ? 'default' : cameraMode === 'hall' ? 'grab' : 'move',
        }}
      >
        {is2DSeatView ? (
          <div
            style={{
              width: '100%',
              height: '100%',
              display: 'grid',
              gridTemplateColumns: fullStage ? 'minmax(0, 1.35fr) minmax(180px, 0.9fr)' : 'minmax(0, 1.25fr) minmax(125px, 0.85fr)',
              gap: '8px',
              padding: fullStage ? '12px' : '8px',
              boxSizing: 'border-box',
              background: 'radial-gradient(circle at 32% 35%, rgba(232,181,77,0.12), #050508 72%)',
              alignItems: 'center',
            }}
          >
            {/* Left: Flat 2D Orthographic Cinema Screen Preview */}
            <div
              style={{
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${Math.max(66, Math.min(96, Math.round(metrics.screenScale * 82)))}%`,
                  aspectRatio: '16 / 9',
                  maxHeight: '78%',
                  borderRadius: '6px',
                  overflow: 'hidden',
                  border: movieDimension === '3D' ? '2px solid rgba(56, 189, 248, 0.8)' : '2px solid rgba(232, 181, 77, 0.65)',
                  boxShadow: movieDimension === '3D' ? '0 0 24px rgba(56, 189, 248, 0.25)' : '0 0 22px rgba(232, 181, 77, 0.22)',
                  position: 'relative',
                  background: '#0e1017',
                  transform: `translateX(${metrics.translateXPercent * 0.5}%)`,
                  transition: 'width 0.25s ease, transform 0.25s ease',
                }}
              >
                {playingTrailer && trailerInfo ? (
                  trailerInfo.hasDirectKey && trailerInfo.embedUrl ? (
                    <iframe
                      src={trailerInfo.embedUrl}
                      title={`${movie?.title || 'Movie'} 2D trailer from seat ${metrics.seatId}`}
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
                        padding: '8px',
                        textAlign: 'center',
                      }}
                    >
                      <span style={{ fontSize: '10px', color: '#f3f1ea', fontWeight: 700 }}>
                        {movie?.title || 'Trailer'} — Inline embed not listed
                      </span>
                      <a
                        href={trailerInfo.watchUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          padding: '4px 9px',
                          borderRadius: '999px',
                          background: '#e8b54d',
                          color: '#0b0b0f',
                          fontSize: '10px',
                          fontWeight: 800,
                          textDecoration: 'none',
                        }}
                      >
                        Watch on YouTube ↗
                      </a>
                    </div>
                  )
                ) : (
                  <>
                    {screenImage ? (
                      <img
                        src={screenImage}
                        alt={`${movie?.title || 'Screen'} 2D preview`}
                        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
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
                          padding: '8px',
                          textAlign: 'center',
                        }}
                      >
                        <span style={{ fontSize: '11px', fontWeight: 800, color: '#e8b54d' }}>
                          {movie?.title || 'NOW SHOWING'}
                        </span>
                        <span style={{ fontSize: '9px', color: '#94a3b8', marginTop: '2px' }}>
                          2D FLAT FRAME • {movieDimension}
                        </span>
                      </div>
                    )}
                    <span
                      style={{
                        position: 'absolute',
                        left: '6px',
                        bottom: '6px',
                        padding: '2px 7px',
                        borderRadius: '999px',
                        background: 'rgba(11,11,15,0.82)',
                        border: '1px solid rgba(255,255,255,0.16)',
                        color: movieDimension === '3D' ? '#38bdf8' : '#e8b54d',
                        fontSize: '9.5px',
                        fontWeight: 800,
                      }}
                    >
                      {movieDimension} FLAT SCREEN • {metrics.screenScale}×
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Right: Interactive 2D Top-Down Sightline Radar SVG */}
            <div
              style={{
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                background: 'rgba(255,255,255,0.02)',
                border: '1px solid rgba(255,255,255,0.07)',
                borderRadius: '8px',
                padding: '6px',
                boxSizing: 'border-box',
              }}
            >
              <svg
                viewBox="0 0 180 150"
                role="img"
                aria-label={`2D top-down sightline map for seat ${metrics.seatId}`}
                style={{ width: '100%', height: '100%', maxHeight: fullStage ? '270px' : '155px' }}
              >
                {/* Flat 2D Screen Bar */}
                <rect x="26" y="10" width="128" height="6" rx="3" fill={movieDimension === '3D' ? '#38bdf8' : '#e8b54d'} />
                <text x="90" y="25" textAnchor="middle" fill="#94a3b8" fontSize="7" fontWeight="700">
                  2D SCREEN ({movieDimension})
                </text>

                {/* Sightline Cone from active seat to screen edges */}
                {(() => {
                  const rowCount = Math.max(1, activeLayout.rowCount || 8);
                  const maxUnits = Math.max(8, activeLayout.maxUnits || 13.25);
                  const plotW = 144;
                  const plotLeft = 22;
                  const ax = plotLeft + (activeSeatParsed.unitX / maxUnits) * plotW;
                  const rowStep = Math.min(13, 108 / rowCount);
                  const ay = 34 + activeSeatParsed.rowIndex * rowStep;
                  return (
                    <>
                      <polygon
                        points={`${ax},${ay} 26,16 154,16`}
                        fill="rgba(232,181,77,0.12)"
                      />
                      <line x1={ax} y1={ay} x2="26" y2="16" stroke="#e8b54d" strokeWidth="1" strokeDasharray="3 2" />
                      <line x1={ax} y1={ay} x2="154" y2="16" stroke="#e8b54d" strokeWidth="1" strokeDasharray="3 2" />
                    </>
                  );
                })()}

                {/* 2D Dynamic Rows Interactive Dots matching real hall plan */}
                {activeLayout.rows.map((rMeta, rIdx) => {
                  const rowCount = Math.max(1, activeLayout.rowCount || 8);
                  const maxUnits = Math.max(8, activeLayout.maxUnits || 13.25);
                  const plotW = 144;
                  const plotLeft = 22;
                  const rowStep = Math.min(13, 108 / rowCount);
                  const cy = 34 + rIdx * rowStep;
                  const dotR = rowCount > 16 || maxUnits > 26 ? 2.0 : 2.8;
                  return (
                    <g key={rMeta.row}>
                      <text x="10" y={cy + 2.2} fill="#64748b" fontSize={rowCount > 16 ? '5.5' : '7'} fontWeight="700">
                        {rMeta.row}
                      </text>
                      {rMeta.seats.map((seatObj) => {
                        const sid = seatObj.seatId;
                        const cx = plotLeft + (seatObj.unitX / maxUnits) * plotW;
                        const isAct = sid === metrics.seatId;
                        const isSel = selectedSeats.includes(sid);
                        const isOcc = occupiedSeats.includes(sid);
                        const inZone = isBestViewZoneSeat(sid, activeLayout);
                        const fill = isAct
                          ? '#22c55e'
                          : isSel
                          ? '#4ade80'
                          : isOcc
                          ? '#334155'
                          : inZone
                          ? '#fbbf24'
                          : '#475569';
                        return (
                          <circle
                            key={sid}
                            cx={cx}
                            cy={cy}
                            r={isAct ? dotR + 1.3 : dotR}
                            fill={fill}
                            stroke={isAct ? '#ffffff' : 'none'}
                            strokeWidth={isAct ? 1.1 : 0}
                            style={{ cursor: 'pointer' }}
                            onClick={() => onSelectSeat?.(sid)}
                          >
                            <title>{sid}</title>
                          </circle>
                        );
                      })}
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>
        ) : (
          <div
            data-stage-surface="true"
            style={{ position: 'relative', width: '100%', height: '100%' }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onWheel={handleWheel}
          >
            <div
              ref={webglHostRef}
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                display: webglReady ? 'block' : 'none',
              }}
            />
            <canvas
              ref={canvasRef}
              style={{
                width: '100%',
                height: '100%',
                display: webglReady ? 'none' : 'block',
              }}
            />
          </div>
        )}

        {/* In-screen Trailer Player overlay in 3D Seat POV */}
        {!is2DSeatView && playingTrailer && trailerInfo && (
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
            {trailerInfo.hasDirectKey && trailerInfo.embedUrl && !trailerSlowFallback ? (
              <>
                {!trailerLoaded && (
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px',
                      background: 'radial-gradient(circle at center, rgba(232,181,77,0.14), rgba(8,9,14,0.96))',
                      color: '#f3f1ea',
                      fontSize: '11px',
                      fontWeight: 700,
                      pointerEvents: 'none',
                    }}
                  >
                    <span>Loading trailer...</span>
                    <a
                      href={trailerInfo.watchUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ color: '#e8b54d', fontSize: '10.5px', textDecoration: 'underline', pointerEvents: 'auto' }}
                    >
                      Open on YouTube ↗
                    </a>
                  </div>
                )}
                <iframe
                  src={trailerInfo.embedUrl}
                  title={`${movie?.title || 'Movie'} trailer from seat ${metrics.seatId}`}
                  allow="autoplay; encrypted-media; picture-in-picture"
                  allowFullScreen
                  onLoad={() => setTrailerLoaded(true)}
                  style={{ width: '100%', height: '100%', border: 'none', position: 'relative', zIndex: 1 }}
                />
              </>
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
                  {movie?.title || 'Trailer'} — {trailerInfo.hasDirectKey ? 'Play on YouTube' : 'Inline embed unavailable'}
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
          </div>
        )}

        {/* Top-Left In-Stage Seat | Hall & Dark | Light Controls */}
        <div
          style={{
            position: 'absolute',
            top: '10px',
            left: '10px',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            flexWrap: 'wrap',
            zIndex: 12,
          }}
        >
          {(onRequestSeatView || onRequestHallView) && (
            <div
              role="group"
              aria-label="Stage POV toggle"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '2px',
                padding: '3px',
                borderRadius: '999px',
                background: 'rgba(11, 11, 16, 0.85)',
                border: '1px solid rgba(255, 255, 255, 0.14)',
                backdropFilter: 'blur(8px)',
              }}
            >
              <button
                type="button"
                aria-pressed={cameraMode === 'seat'}
                onClick={() => onRequestSeatView?.()}
                style={{
                  border: 'none',
                  borderRadius: '999px',
                  padding: '4px 10px',
                  fontSize: '11px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  background: cameraMode === 'seat' ? '#f8fafc' : 'transparent',
                  color: cameraMode === 'seat' ? '#090a0f' : '#cbd5e1',
                }}
              >
                <Eye size={11} />
                <span>Seat</span>
              </button>
              <button
                type="button"
                aria-pressed={cameraMode === 'hall'}
                onClick={() => onRequestHallView?.()}
                style={{
                  border: 'none',
                  borderRadius: '999px',
                  padding: '4px 10px',
                  fontSize: '11px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  background: cameraMode === 'hall' ? '#f8fafc' : 'transparent',
                  color: cameraMode === 'hall' ? '#090a0f' : '#cbd5e1',
                }}
              >
                <Building2 size={11} />
                <span>Hall</span>
              </button>
            </div>
          )}

          {!is2DSeatView && (
            <div
              role="group"
              aria-label="Auditorium lighting mode"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '2px',
                padding: '3px',
                borderRadius: '999px',
                background: 'rgba(11, 11, 16, 0.85)',
                border: '1px solid rgba(255, 255, 255, 0.14)',
                backdropFilter: 'blur(8px)',
              }}
            >
              <button
                type="button"
                aria-pressed={lightingMode === 'dark'}
                onClick={() => setLightingMode('dark')}
                title="Showtime mode (house lights dimmed)"
                style={{
                  border: 'none',
                  borderRadius: '999px',
                  padding: '4px 9px',
                  fontSize: '11px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  background: lightingMode === 'dark' ? '#1e293b' : 'transparent',
                  color: lightingMode === 'dark' ? '#f8fafc' : '#cbd5e1',
                }}
              >
                <Moon size={11} />
                <span>Dark</span>
              </button>
              <button
                type="button"
                aria-pressed={lightingMode === 'light'}
                onClick={() => setLightingMode('light')}
                title="House lights ON (inspect rows, aisles & seats clearly)"
                style={{
                  border: 'none',
                  borderRadius: '999px',
                  padding: '4px 9px',
                  fontSize: '11px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  background: lightingMode === 'light' ? '#fde68a' : 'transparent',
                  color: lightingMode === 'light' ? '#090a0f' : '#cbd5e1',
                }}
              >
                <Sun size={11} />
                <span>Light</span>
              </button>
            </div>
          )}
        </div>

        {/* Top-Right In-Stage Selected Seat Chips + Reset Camera */}
        <div
          style={{
            position: 'absolute',
            top: '10px',
            right: '10px',
            display: 'flex',
            alignItems: 'center',
            gap: '5px',
            zIndex: 10,
          }}
        >
          {(selectedSeats.length > 0 ? selectedSeats.slice(0, 4) : [metrics.seatId]).map((sid) => {
            const isAct = sid === metrics.seatId;
            return (
              <button
                key={`hud_${sid}`}
                type="button"
                onClick={() => {
                  onSelectSeat?.(sid);
                  onRequestSeatView?.();
                }}
                title={`View from seat ${sid}`}
                style={{
                  borderRadius: '999px',
                  padding: '4px 9px',
                  fontSize: '11px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  border: isAct ? '1px solid #4ade80' : '1px solid rgba(255,255,255,0.18)',
                  background: isAct ? '#22c55e' : 'rgba(11,11,16,0.82)',
                  color: isAct ? '#052e16' : '#e2e8f0',
                  backdropFilter: 'blur(6px)',
                }}
              >
                {sid}
              </button>
            );
          })}

          {!is2DSeatView && (
            <>
              <button
                type="button"
                onClick={() => adjustStageZoom(-0.18)}
                title={
                  cameraMode === 'hall'
                    ? 'Zoom out hall view'
                    : `Zoom out to see seated viewer at ${metrics.seatId}`
                }
                aria-label="Zoom out stage"
                style={{
                  background:
                    cameraMode === 'seat' && lookOffset.zoom < 0.9
                      ? 'rgba(232,181,77,0.22)'
                      : 'rgba(11,11,16,0.82)',
                  color:
                    cameraMode === 'seat' && lookOffset.zoom < 0.9 ? '#fde68a' : '#cbd5e1',
                  border:
                    cameraMode === 'seat' && lookOffset.zoom < 0.9
                      ? '1px solid rgba(232,181,77,0.55)'
                      : '1px solid rgba(255,255,255,0.16)',
                  borderRadius: '999px',
                  width: '26px',
                  height: '26px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <ZoomOut size={12} />
              </button>

              <button
                type="button"
                onClick={() => adjustStageZoom(0.18)}
                title={
                  cameraMode === 'hall'
                    ? 'Zoom in hall view'
                    : `Zoom in to eye view at ${metrics.seatId}`
                }
                aria-label="Zoom in stage"
                style={{
                  background: 'rgba(11,11,16,0.82)',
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
                <ZoomIn size={12} />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => {
              setLookOffset({ yaw: 0, pitch: 0, zoom: 1 });
              setHallOrbit({ yaw: -0.44, pitch: 0.44, zoom: 1 });
            }}
            title="Reset 3D camera angle"
            aria-label="Reset 3D camera"
            style={{
              background: 'rgba(11,11,16,0.82)',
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

        {/* Bottom-Right In-Stage Trailer & Fullscreen Controls (seats.movies style) */}
        <div
          style={{
            position: 'absolute',
            bottom: '10px',
            right: '10px',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            zIndex: 10,
          }}
        >
          <button
            type="button"
            onClick={handlePlayTrailer}
            disabled={loadingTrailer}
            style={{
              background: playingTrailer ? '#e8b54d' : 'rgba(11,11,16,0.85)',
              color: playingTrailer ? '#0b0b0f' : '#f3f1ea',
              border: '1px solid rgba(232,181,77,0.45)',
              borderRadius: '999px',
              padding: '5px 11px',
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
            onClick={handleToggleFullscreen}
            title={isFullscreen ? 'Exit fullscreen' : 'Expand stage fullscreen'}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Expand stage fullscreen'}
            style={{
              background: 'rgba(11,11,16,0.85)',
              color: '#f3f1ea',
              border: '1px solid rgba(255,255,255,0.18)',
              borderRadius: '999px',
              width: '28px',
              height: '28px',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              backdropFilter: 'blur(6px)',
            }}
          >
            {isFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
          </button>
        </div>

        {/* Bottom Caption inside 2D / 3D stage */}
        <div
          style={{
            position: 'absolute',
            bottom: '10px',
            left: '10px',
            maxWidth: 'calc(100% - 160px)',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            background: 'rgba(11,11,15,0.78)',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: '999px',
            padding: '4px 10px',
            fontSize: '10.5px',
            color: '#cbd5e1',
            whiteSpace: 'nowrap',
            pointerEvents: 'none',
            zIndex: 5,
            backdropFilter: 'blur(6px)',
          }}
        >
          {cameraMode === 'hall'
            ? '3D Theatre • Drag to turn view, tap any seat to pick'
            : is2DSeatView
            ? `Your view from ${metrics.seatId} (2D Simple View)`
            : lookOffset.zoom < 0.9
            ? `Seated viewer in ${metrics.seatId} — scroll or tap + for eye view`
            : `Your view from ${metrics.seatId} — drag to look around`}
        </div>
      </div>

      {/* Score Ring + Comfort Verdict Strip (with quick seat switcher pills) */}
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
          flexWrap: 'wrap',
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
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          {selectedSeats.length > 0 ? (
            selectedSeats.map((sid) => {
              const isAct = sid === metrics.seatId;
              return (
                <button
                  key={`score_${sid}`}
                  type="button"
                  onClick={() => {
                    onSelectSeat?.(sid);
                    onRequestSeatView?.();
                  }}
                  style={{
                    borderRadius: '7px',
                    padding: '4px 10px',
                    fontSize: '11.5px',
                    fontWeight: 800,
                    cursor: 'pointer',
                    border: isAct ? '1px solid #4ade80' : '1px solid rgba(255,255,255,0.16)',
                    background: isAct ? '#22c55e' : 'rgba(255,255,255,0.06)',
                    color: isAct ? '#052e16' : '#e2e8f0',
                  }}
                >
                  {sid}
                </button>
              );
            })
          ) : (
            <span style={{ fontSize: '11px', color: '#cbd5e1', fontWeight: 700 }}>
              {metrics.viewScore}/100 View Score
            </span>
          )}
        </div>
      </div>

      {/* Simple Seat Comfort Info */}
      <div className="seat-telemetry-grid">
        <div style={{ background: '#16161c', padding: '8px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.06)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '10px', color: '#94a3b8' }}>
            <Compass size={11} />
            <span>Left / Right</span>
          </div>
          <div style={{ fontSize: '11.5px', fontWeight: 700, color: '#f3f1ea', marginTop: '3px' }}>{angleLabel}</div>
        </div>
        <div style={{ background: '#16161c', padding: '8px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.06)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '10px', color: '#94a3b8' }}>
            <Eye size={11} />
            <span>Eye Level</span>
          </div>
          <div style={{ fontSize: '11.5px', fontWeight: 700, color: '#f3f1ea', marginTop: '3px' }}>{tiltLabel}</div>
        </div>
        <div style={{ background: '#16161c', padding: '8px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.06)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '10px', color: '#94a3b8' }}>
            <Maximize2 size={11} />
            <span>Screen Size</span>
          </div>
          <div style={{ fontSize: '11.5px', fontWeight: 700, color: '#f3f1ea', marginTop: '3px' }}>
            {Math.round(metrics.screenScale * 100)}% Screen Fit
          </div>
        </div>
      </div>
    </div>
  );
}
