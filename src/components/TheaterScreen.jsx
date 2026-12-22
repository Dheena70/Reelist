import { useState, useRef, useEffect, useCallback } from 'react';

const REELIST_LETTERS = ['R', 'E', 'E', 'L', 'I', 'S', 'T'];

const VERTEX_SHADER_SRC = `
  attribute vec2 a_pos;
  varying vec2 v_uv;
  void main() {
    v_uv = vec2((a_pos.x + 1.0) * 0.5, 1.0 - (a_pos.y + 1.0) * 0.5);
    gl_Position = vec4(a_pos, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER_SRC = `
  precision mediump float;
  uniform sampler2D u_tex;
  varying vec2 v_uv;
  void main() {
    vec4 c = texture2D(u_tex, v_uv);
    float maxRB = max(c.r, c.b);
    float greenDiff = c.g - maxRB;
    // Key out bright green screen (#00ff00) cleanly with smooth edge & red-velvet despill
    float alpha = 1.0 - smoothstep(0.08, 0.28, greenDiff);
    float despilledG = clamp(c.g, 0.0, maxRB * 0.9 + 0.04);
    vec3 rgb = mix(c.rgb, vec3(c.r, despilledG, c.b), smoothstep(0.04, 0.22, greenDiff));
    gl_FragColor = vec4(rgb * alpha, alpha);
  }
`;

function initChromaWebGL(canvas) {
  if (!canvas || typeof canvas.getContext !== 'function') return null;
  let gl = null;
  try {
    gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true });
  } catch {
    return null;
  }
  if (!gl) return null;

  const compile = (type, src) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  };

  const vs = compile(gl.VERTEX_SHADER, VERTEX_SHADER_SRC);
  const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SRC);
  if (!vs || !fs) return null;

  const program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;

  gl.useProgram(program);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
    gl.STATIC_DRAW
  );
  const loc = gl.getAttribLocation(program, 'a_pos');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  return { gl, tex };
}

function drawChroma2DFallback(canvas, video, helperCanvas) {
  let ctx = null;
  try {
    ctx = canvas.getContext('2d', { willReadFrequently: true });
  } catch {
    return false;
  }
  if (!ctx) return false;
  const w = canvas.width;
  const h = canvas.height;
  if (!w || !h) return false;

  helperCanvas.width = w;
  helperCanvas.height = h;
  const hCtx = helperCanvas.getContext('2d', { willReadFrequently: true });
  if (!hCtx) return false;

  hCtx.drawImage(video, 0, 0, w, h);
  const frame = hCtx.getImageData(0, 0, w, h);
  const d = frame.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    const maxRB = r > b ? r : b;
    const greenDiff = g - maxRB;
    if (greenDiff > 65) {
      d[i + 3] = 0;
    } else if (greenDiff > 20) {
      const t = (greenDiff - 20) / 45;
      d[i + 3] = Math.round(255 * (1 - t));
      d[i + 1] = Math.min(g, Math.round(maxRB * 0.92 + 10));
    }
  }
  ctx.putImageData(frame, 0, 0);
  return true;
}

export default function TheaterScreen({ onEnter }) {
  const [isOpen, setIsOpen] = useState(false);
  const [isZooming, setIsZooming] = useState(false);
  const [useCssFallback, setUseCssFallback] = useState(false);
  const [videoFrameReady, setVideoFrameReady] = useState(false);
  const soundPlayed = useRef(false);
  const enteredRef = useRef(false);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const timersRef = useRef([]);

  const finishIntro = useCallback(() => {
    if (enteredRef.current) return;
    enteredRef.current = true;
    timersRef.current.forEach((t) => clearTimeout(t));
    if (onEnter) onEnter();
  }, [onEnter]);

  // Web Audio synthesizer: velvet curtain sound + letter chimes + Text Zoom whoosh
  const playCinematicAudio = () => {
    if (soundPlayed.current) return;
    soundPlayed.current = true;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') ctx.resume();

      const now = ctx.currentTime;

      // 1. Luxurious velvet curtain traveler track (2.2s)
      const trackDur = 2.2;
      const bufSize = Math.floor(ctx.sampleRate * trackDur);
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        const p = i / bufSize;
        const env = Math.sin(p * Math.PI);
        data[i] = (Math.random() * 2 - 1) * env * 0.35;
      }
      const trackNoise = ctx.createBufferSource();
      trackNoise.buffer = buf;

      const trackFilter = ctx.createBiquadFilter();
      trackFilter.type = 'bandpass';
      trackFilter.frequency.setValueAtTime(600, now);
      trackFilter.frequency.exponentialRampToValueAtTime(240, now + trackDur);
      trackFilter.Q.setValueAtTime(2.0, now);

      const trackGain = ctx.createGain();
      trackGain.gain.setValueAtTime(0.01, now);
      trackGain.gain.linearRampToValueAtTime(0.4, now + 0.2);
      trackGain.gain.exponentialRampToValueAtTime(0.001, now + trackDur);

      trackNoise.connect(trackFilter);
      trackFilter.connect(trackGain);
      trackGain.connect(ctx.destination);

      trackNoise.start(now);
      trackNoise.stop(now + trackDur);

      // 2. Ascending harmonic zoom chimes for each REELIST letter
      const letterPitches = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 659.25];
      letterPitches.forEach((freq, i) => {
        const delay = 0.28 + i * 0.18;
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + delay);

        const oscGain = ctx.createGain();
        oscGain.gain.setValueAtTime(0.001, now + delay);
        oscGain.gain.linearRampToValueAtTime(0.2, now + delay + 0.02);
        oscGain.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.5);

        osc.connect(oscGain);
        oscGain.connect(ctx.destination);

        osc.start(now + delay);
        osc.stop(now + delay + 0.55);
      });

      // 3. Sub-bass impact & text-zoom whoosh
      const subOsc = ctx.createOscillator();
      subOsc.type = 'sine';
      subOsc.frequency.setValueAtTime(120, now + 1.9);
      subOsc.frequency.exponentialRampToValueAtTime(30, now + 2.45);

      const subGain = ctx.createGain();
      subGain.gain.setValueAtTime(0.001, now + 1.9);
      subGain.gain.linearRampToValueAtTime(0.35, now + 1.95);
      subGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.45);

      subOsc.connect(subGain);
      subGain.connect(ctx.destination);
      subOsc.start(now + 1.9);
      subOsc.stop(now + 2.5);

      const zoomDur = 0.5;
      const zoomOsc = ctx.createOscillator();
      zoomOsc.type = 'sawtooth';
      zoomOsc.frequency.setValueAtTime(140, now + 2.0);
      zoomOsc.frequency.exponentialRampToValueAtTime(880, now + 2.0 + zoomDur);

      const zoomFilter = ctx.createBiquadFilter();
      zoomFilter.type = 'bandpass';
      zoomFilter.frequency.setValueAtTime(400, now + 2.0);
      zoomFilter.frequency.exponentialRampToValueAtTime(2400, now + 2.0 + zoomDur);
      zoomFilter.Q.setValueAtTime(3.0, now + 2.0);

      const zoomGain = ctx.createGain();
      zoomGain.gain.setValueAtTime(0.001, now + 2.0);
      zoomGain.gain.linearRampToValueAtTime(0.35, now + 2.0 + 0.15);
      zoomGain.gain.exponentialRampToValueAtTime(0.001, now + 2.0 + zoomDur);

      zoomOsc.connect(zoomFilter);
      zoomFilter.connect(zoomGain);
      zoomGain.connect(ctx.destination);
      zoomOsc.start(now + 2.0);
      zoomOsc.stop(now + 2.0 + zoomDur);
    } catch {
      // Browser audio policy ignored safely
    }
  };

  // Chroma-key green-screen curtain video frames onto transparent WebGL/2D canvas
  useEffect(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return undefined;

    let rafId = 0;
    let disposed = false;
    let markedReady = false;
    const glCtx = initChromaWebGL(canvas);
    const helperCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;

    if (!glCtx) {
      // Check if 2D fallback canvas works (e.g. JSDOM/test has no canvas getContext)
      try {
        if (!canvas.getContext('2d', { willReadFrequently: true })) {
          setUseCssFallback(true);
          return undefined;
        }
      } catch {
        setUseCssFallback(true);
        return undefined;
      }
    }

    const renderFrame = () => {
      if (disposed) return;
      if (video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
        if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
        }
        if (glCtx) {
          const { gl, tex } = glCtx;
          gl.viewport(0, 0, canvas.width, canvas.height);
          gl.clearColor(0, 0, 0, 0);
          gl.clear(gl.COLOR_BUFFER_BIT);
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
          if (!markedReady) {
            markedReady = true;
            setVideoFrameReady(true);
          }
        } else if (helperCanvas && drawChroma2DFallback(canvas, video, helperCanvas)) {
          if (!markedReady) {
            markedReady = true;
            setVideoFrameReady(true);
          }
        }
      }
      if (!video.ended) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    const startPlayback = () => {
      if (disposed) return;
      try {
        video.playbackRate = 0.72;
        const p = video.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => {
            if (!disposed) setUseCssFallback(true);
          });
        }
      } catch {
        setUseCssFallback(true);
      }
      rafId = requestAnimationFrame(renderFrame);
    };

    const handleVideoError = () => {
      if (!disposed) setUseCssFallback(true);
    };

    video.addEventListener('error', handleVideoError);
    if (video.readyState >= 2) {
      startPlayback();
    } else {
      video.addEventListener('loadeddata', startPlayback, { once: true });
      startPlayback();
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      video.removeEventListener('error', handleVideoError);
      video.removeEventListener('loadeddata', startPlayback);
    };
  }, []);

  const handleOpenCurtain = useCallback(() => {
    if (isOpen) return;
    playCinematicAudio();
    setIsOpen(true);

    const video = videoRef.current;
    if (video && video.paused) {
      try {
        video.playbackRate = 0.72;
        video.play()?.catch?.(() => {});
      } catch {
        // Ignore playback errors safely
      }
    }

    const zoomTimer = setTimeout(() => {
      setIsZooming(true);
    }, 2050);

    const enterTimer = setTimeout(() => {
      finishIntro();
    }, 2600);

    timersRef.current.push(zoomTimer, enterTimer);
  }, [isOpen, finishIntro]);

  useEffect(() => {
    const openTimer = setTimeout(() => {
      handleOpenCurtain();
    }, 220);

    // Guaranteed safety exit so no user can ever remain on the intro screen
    const safetyTimer = setTimeout(() => {
      finishIntro();
    }, 3400);

    timersRef.current.push(openTimer, safetyTimer);

    return () => {
      timersRef.current.forEach((t) => clearTimeout(t));
      timersRef.current = [];
    };
  }, [handleOpenCurtain, finishIntro]);

  return (
    <div
      className={`theater-screen-wrapper ${isOpen ? 'theater-screen--open' : ''} ${
        isZooming ? 'theater-screen--zooming' : ''
      }`}
      onClick={handleOpenCurtain}
      onTouchStart={handleOpenCurtain}
      role="button"
      tabIndex={0}
      aria-label="Cinema Theater - Tap or click to open curtains and enter"
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') handleOpenCurtain();
      }}
    >
      <button
        type="button"
        className="theater-screen__skip-btn"
        onClick={(e) => {
          e.stopPropagation();
          finishIntro();
        }}
        aria-label="Skip cinema intro and enter website"
      >
        Skip Intro →
      </button>

      {/* Offscreen green-screen curtain video decoded for chroma keying */}
      <video
        ref={videoRef}
        src="/theater-curtain.mp4"
        muted
        playsInline
        preload="auto"
        className="curtain-source-video"
        aria-hidden="true"
      />

      <style>{`
        .curtain-source-video {
          position: absolute;
          width: 1px;
          height: 1px;
          opacity: 0;
          pointer-events: none;
        }

        .theater-screen__skip-btn {
          position: absolute;
          top: 18px;
          right: 20px;
          z-index: 100;
          background: rgba(0, 0, 0, 0.7);
          color: #ffd700;
          border: 1px solid rgba(255, 215, 0, 0.4);
          border-radius: 20px;
          padding: 6px 14px;
          font-family: var(--body, system-ui, sans-serif);
          font-size: 0.8rem;
          font-weight: 700;
          cursor: pointer;
          transition: all 0.2s ease;
        }
        .theater-screen__skip-btn:hover {
          background: #ffd700;
          color: #0b0b0f;
        }

        .theater-screen-wrapper {
          position: fixed;
          inset: 0;
          z-index: 99999;
          background: #060307;
          overflow: hidden;
          cursor: pointer;
          user-select: none;
          touch-action: manipulation;
          -webkit-tap-highlight-color: transparent;
          perspective: 1200px;
          transition: opacity 0.5s ease;
        }

        .theater-screen--zooming {
          opacity: 0;
          pointer-events: none;
        }

        .auditorium-ambient {
          position: absolute;
          inset: 0;
          background: radial-gradient(circle at 50% 42%, rgba(65, 16, 18, 0.65) 0%, #060408 72%);
          pointer-events: none;
        }

        .stage-reveal-screen {
          position: absolute;
          inset: 0;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          z-index: 10;
          pointer-events: none;
          overflow: hidden;
        }

        .stage-projector-glow {
          position: absolute;
          top: -80px;
          left: 50%;
          transform: translateX(-50%);
          width: 85vw;
          height: 100vh;
          background: radial-gradient(
            ellipse at 50% 35%,
            rgba(255, 225, 145, 0.28) 0%,
            rgba(255, 165, 45, 0.09) 48%,
            transparent 72%
          );
          opacity: 0;
          transition: opacity 1s ease 0.25s;
          mix-blend-mode: screen;
          pointer-events: none;
        }

        .theater-screen--open .stage-projector-glow {
          opacity: 1;
        }

        .stage-screen-canvas {
          position: relative;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          max-width: 94vw;
        }

        .reelist-text-zoom-title {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: clamp(0.2rem, 1vw, 1.2rem);
          transform-origin: center center;
          will-change: transform, opacity;
        }

        .reelist-char {
          display: inline-block;
          font-family: 'Plus Jakarta Sans', 'Inter', system-ui, sans-serif;
          font-size: clamp(3rem, 12vw, 9.5rem);
          font-weight: 900;
          line-height: 0.95;
          letter-spacing: -0.02em;
          opacity: 0;
          transform: scale(0);
          background:
            linear-gradient(
              135deg,
              rgba(255, 215, 0, 0.45) 0%,
              rgba(255, 100, 0, 0.3) 50%,
              rgba(180, 20, 50, 0.4) 100%
            ),
            linear-gradient(135deg, #2a0a0e 0%, #991b1b 25%, #f59e0b 55%, #ffffff 80%, #ffd700 100%);
          background-size: cover, 250% 250%;
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          -webkit-text-stroke: 1.5px rgba(255, 215, 0, 0.55);
          filter: drop-shadow(0 0 24px rgba(232, 181, 77, 0.45));
        }

        .theater-screen--open .reelist-char {
          animation:
            letterPureZoomIn 0.55s cubic-bezier(0.16, 0.9, 0.28, 1) forwards,
            moviePanInsideText 8s linear infinite;
        }

        @keyframes letterPureZoomIn {
          0% {
            opacity: 0;
            transform: scale(0) translateZ(-320px);
          }
          55% {
            opacity: 1;
            transform: scale(1.2) translateZ(40px);
          }
          75% {
            transform: scale(0.96);
          }
          100% {
            opacity: 1;
            transform: scale(1) translateZ(0);
          }
        }

        @keyframes moviePanInsideText {
          0% { background-position: center, 0% 50%; }
          50% { background-position: center, 100% 50%; }
          100% { background-position: center, 0% 50%; }
        }

        .theater-screen--zooming .reelist-text-zoom-title {
          transform: scale(20);
          opacity: 0;
          filter: blur(4px);
          transition: transform 0.55s cubic-bezier(0.2, 0, 0.2, 1), opacity 0.45s ease;
        }

        /* Chroma-keyed real video curtain layer */
        .curtain-video-canvas {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          object-fit: cover;
          z-index: 25;
          pointer-events: none;
        }

        /* Fallback red velvet panels only used when canvas/video playback is unavailable */
        .curtain-fallback-panel {
          position: absolute;
          top: 0;
          bottom: 0;
          width: 50.5%;
          z-index: 24;
          pointer-events: none;
          background:
            repeating-linear-gradient(
              90deg,
              #46070c 0px,
              #7a0e18 18px,
              #9d1825 32px,
              #5a0a11 52px
            );
          transition: transform 2s cubic-bezier(0.22, 0.61, 0.36, 1);
        }
        .curtain-fallback-panel--left { left: 0; }
        .curtain-fallback-panel--right { right: 0; }
        .theater-screen--open .curtain-fallback-panel--left { transform: translateX(-100%); }
        .theater-screen--open .curtain-fallback-panel--right { transform: translateX(100%); }

        .theater-top-pelmet {
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          z-index: 35;
          pointer-events: none;
          transition: transform 1.2s ease 1.1s, opacity 1.2s ease 1.1s;
        }

        .pelmet-red-header {
          height: 36px;
          background: linear-gradient(180deg, #4b0709 0%, #831116 65%, #5c0c10 100%);
          border-bottom: 2px solid #b8860b;
          box-shadow: 0 6px 25px rgba(0, 0, 0, 0.85);
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .pelmet-title-text {
          color: #ffd700;
          font-family: 'IBM Plex Mono', monospace;
          font-size: clamp(0.66rem, 1.6vw, 0.82rem);
          font-weight: 700;
          letter-spacing: 0.24em;
          text-transform: uppercase;
          text-shadow: 0 0 10px rgba(255, 215, 0, 0.75);
        }

        .gold-fringe-svg {
          width: 100%;
          height: 24px;
          display: block;
          filter: drop-shadow(0 4px 6px rgba(0, 0, 0, 0.7));
        }

        .theater-screen--open .theater-top-pelmet {
          transform: translateY(-100%);
          opacity: 0;
        }

        @media (max-width: 600px) {
          .reelist-char { font-size: clamp(2.3rem, 12vw, 3.6rem); letter-spacing: 0.02em; }
          .reelist-text-zoom-title { gap: clamp(2px, 1vw, 6px); }
          .pelmet-red-header { height: 30px; }
          .gold-fringe-svg { height: 18px; }
        }
      `}</style>

      {/* Auditorium Dark Glow */}
      <div className="auditorium-ambient" />

      {/* Stage Reveal Screen behind the transparent parted curtains: REELIST */}
      <div className="stage-reveal-screen">
        <div className="stage-projector-glow" />
        <div className="stage-screen-canvas">
          <div className="reelist-text-zoom-title" aria-label="REELIST">
            {REELIST_LETTERS.map((char, i) => (
              <span
                key={i}
                className="reelist-char"
                style={{
                  animationDelay: `${0.3 + i * 0.18}s`,
                }}
              >
                {char}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Chroma-keyed real curtain opening canvas */}
      <canvas ref={canvasRef} className="curtain-video-canvas" aria-hidden="true" />

      {/* Instant cover before video frame 0 draws, or full CSS fallback when canvas/video isn't supported */}
      {(useCssFallback || !videoFrameReady) && (
        <>
          <div className="curtain-fallback-panel curtain-fallback-panel--left" />
          <div className="curtain-fallback-panel curtain-fallback-panel--right" />
        </>
      )}

      {/* Top Cinema Pelmet */}
      <div className="theater-top-pelmet">
        <div className="pelmet-red-header">
          <span className="pelmet-title-text">★ ★ ★ REELIST PREMIERE CINEMA ★ ★ ★</span>
        </div>
        <svg className="gold-fringe-svg" viewBox="0 0 1200 28" preserveAspectRatio="none">
          <defs>
            <pattern id="tassel-unit" width="24" height="28" patternUnits="userSpaceOnUse">
              <line x1="4" y1="0" x2="4" y2="18" stroke="#ffd700" strokeWidth="2" strokeLinecap="round" />
              <line x1="8" y1="0" x2="8" y2="24" stroke="#e6b800" strokeWidth="2.5" strokeLinecap="round" />
              <line x1="12" y1="0" x2="12" y2="20" stroke="#ffd700" strokeWidth="2" strokeLinecap="round" />
              <line x1="16" y1="0" x2="16" y2="26" stroke="#d4af37" strokeWidth="3" strokeLinecap="round" />
              <line x1="20" y1="0" x2="20" y2="17" stroke="#ffd700" strokeWidth="2" strokeLinecap="round" />
              <circle cx="8" cy="24" r="2" fill="#ffd700" />
              <circle cx="16" cy="26" r="2.5" fill="#ffd700" />
            </pattern>
          </defs>
          <rect width="1200" height="28" fill="url(#tassel-unit)" />
        </svg>
      </div>
    </div>
  );
}
