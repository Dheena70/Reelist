import React from 'react';
import { Eye, Compass, Maximize2, Sparkles } from 'lucide-react';
import { computeSeatViewMetrics } from '../utils/seatLayout.js';
import { backdropUrl, posterUrl } from '../api/tmdb.js';

const COMFORT_COLORS = {
  sweet: { bg: 'rgba(16, 185, 129, 0.16)', border: 'rgba(16, 185, 129, 0.45)', text: '#34d399' },
  good: { bg: 'rgba(232, 181, 77, 0.14)', border: 'rgba(232, 181, 77, 0.4)', text: '#e8b54d' },
  balcony: { bg: 'rgba(56, 189, 248, 0.14)', border: 'rgba(56, 189, 248, 0.4)', text: '#38bdf8' },
  close: { bg: 'rgba(245, 158, 11, 0.16)', border: 'rgba(245, 158, 11, 0.45)', text: '#fbbf24' },
  angled: { bg: 'rgba(224, 90, 79, 0.16)', border: 'rgba(224, 90, 79, 0.45)', text: '#f87171' },
};

export default function ScreenSeatPreview({ seatId = 'E6', movie }) {
  const metrics = computeSeatViewMetrics(seatId);
  const badgeStyle = COMFORT_COLORS[metrics.comfortLevel] || COMFORT_COLORS.good;

  const screenImage =
    backdropUrl(movie?.backdrop_path, 'w780') ||
    posterUrl(movie?.poster_path, 'w500') ||
    null;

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
        padding: '1rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.85rem',
      }}
    >
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
          <Eye size={15} color="#e8b54d" />
          <span style={{ fontSize: '12px', fontWeight: 800, letterSpacing: '0.06em', textTransform: 'uppercase', color: '#f3f1ea' }}>
            Screen View From Seat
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

      {/* 3D Auditorium Perspective Stage */}
      <div
        style={{
          position: 'relative',
          height: '205px',
          borderRadius: '10px',
          overflow: 'hidden',
          background: 'radial-gradient(ellipse at 50% 20%, rgba(232, 181, 77, 0.12), #060609 75%)',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          perspective: '520px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {/* Subtle Auditorium Side Walls */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            background: 'linear-gradient(90deg, rgba(0,0,0,0.65) 0%, transparent 18%, transparent 82%, rgba(0,0,0,0.65) 100%)',
            pointerEvents: 'none',
            zIndex: 2,
          }}
        />

        {/* Dynamic Perspective Cinema Screen */}
        <div
          style={{
            width: '74%',
            aspectRatio: '21 / 9',
            borderRadius: '6px',
            overflow: 'hidden',
            border: '2px solid rgba(255, 255, 255, 0.35)',
            boxShadow: '0 0 38px rgba(232, 181, 77, 0.25), 0 12px 30px rgba(0, 0, 0, 0.85)',
            transform: `translate3d(${metrics.translateXPercent}%, -8px, 0) rotateY(${metrics.rotateYDeg}deg) rotateX(${metrics.rotateXDeg}deg) scale(${metrics.screenScale})`,
            transition: 'transform 0.32s cubic-bezier(0.16, 1, 0.3, 1)',
            background: '#14141b',
            position: 'relative',
            zIndex: 1,
          }}
        >
          {screenImage ? (
            <img
              src={screenImage}
              alt={`${movie?.title || 'Movie'} screen preview`}
              style={{ width: '100%', height: '100%', objectFit: 'cover', filter: 'brightness(0.95) contrast(1.06)' }}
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
                background: 'linear-gradient(135deg, #1e1e26 0%, #0f172a 100%)',
                color: '#f3f1ea',
                padding: '8px',
                textAlign: 'center',
              }}
            >
              <span style={{ fontSize: '12px', fontWeight: 800, color: '#e8b54d' }}>
                {movie?.title || '4K LASER PROJECTION'}
              </span>
              <span style={{ fontSize: '10px', color: '#94a3b8', marginTop: '2px' }}>
                Dolby Atmos • 21:9 CinemaScope
              </span>
            </div>
          )}
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              background: 'linear-gradient(180deg, rgba(255,255,255,0.06) 0%, transparent 40%, rgba(0,0,0,0.35) 100%)',
              pointerEvents: 'none',
            }}
          />
        </div>

        {/* Foreground Silhouette Seats Row (depth cue based on row) */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            height: metrics.comfortLevel === 'close' ? '14px' : metrics.comfortLevel === 'balcony' ? '40px' : '26px',
            background: 'linear-gradient(180deg, transparent 0%, #040406 60%)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'flex-end',
            gap: '8px',
            paddingBottom: '4px',
            zIndex: 3,
            transition: 'height 0.25s ease',
          }}
        >
          {metrics.comfortLevel !== 'close' &&
            Array.from({ length: 9 }).map((_, idx) => (
              <div
                key={idx}
                style={{
                  width: '22px',
                  height: metrics.comfortLevel === 'balcony' ? '18px' : '12px',
                  borderRadius: '6px 6px 0 0',
                  background: '#16161c',
                  borderTop: '1px solid rgba(255,255,255,0.08)',
                }}
              />
            ))}
        </div>
      </div>

      {/* Verdict Pill */}
      <div
        style={{
          padding: '8px 12px',
          borderRadius: '8px',
          background: badgeStyle.bg,
          border: `1px solid ${badgeStyle.border}`,
          color: badgeStyle.text,
          fontSize: '12px',
          fontWeight: 700,
          display: 'flex',
          alignItems: 'center',
          gap: '7px',
        }}
      >
        <Sparkles size={14} />
        <span>{metrics.comfortLabel}</span>
      </div>

      {/* Geometry Telemetry Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          gap: '8px',
        }}
      >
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

      <p style={{ margin: 0, fontSize: '11px', color: '#94a3b8', lineHeight: 1.4 }}>
        Tap or hover any seat on the chart to preview its real-time angle and screen height before reserving.
      </p>
    </div>
  );
}
