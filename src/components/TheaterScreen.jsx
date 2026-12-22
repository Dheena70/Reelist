import { useState, useRef, useEffect, useCallback } from 'react';

export default function TheaterScreen({ onEnter }) {
  const [isFadingOut, setIsFadingOut] = useState(false);
  const soundPlayed = useRef(false);
  const enteredRef = useRef(false);
  const videoRef = useRef(null);
  const timersRef = useRef([]);

  const finishIntro = useCallback(() => {
    if (enteredRef.current) return;
    enteredRef.current = true;
    timersRef.current.forEach((t) => clearTimeout(t));
    setIsFadingOut(true);
    const exitTimer = setTimeout(() => {
      if (onEnter) onEnter();
    }, 320);
    timersRef.current.push(exitTimer);
  }, [onEnter]);

  const enterImmediately = useCallback(() => {
    if (enteredRef.current) return;
    enteredRef.current = true;
    timersRef.current.forEach((t) => clearTimeout(t));
    if (onEnter) onEnter();
  }, [onEnter]);

  // Soft Web Audio cinema curtain + chime backdrop synced with the reveal video
  const playIntroSound = () => {
    if (soundPlayed.current) return;
    soundPlayed.current = true;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') ctx.resume();

      const now = ctx.currentTime;
      const trackDur = 1.8;
      const bufSize = Math.floor(ctx.sampleRate * trackDur);
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        const p = i / bufSize;
        data[i] = (Math.random() * 2 - 1) * Math.sin(p * Math.PI) * 0.25;
      }

      const trackNoise = ctx.createBufferSource();
      trackNoise.buffer = buf;

      const trackFilter = ctx.createBiquadFilter();
      trackFilter.type = 'bandpass';
      trackFilter.frequency.setValueAtTime(520, now);
      trackFilter.frequency.exponentialRampToValueAtTime(220, now + trackDur);
      trackFilter.Q.setValueAtTime(2.0, now);

      const trackGain = ctx.createGain();
      trackGain.gain.setValueAtTime(0.01, now);
      trackGain.gain.linearRampToValueAtTime(0.32, now + 0.2);
      trackGain.gain.exponentialRampToValueAtTime(0.001, now + trackDur);

      trackNoise.connect(trackFilter);
      trackFilter.connect(trackGain);
      trackGain.connect(ctx.destination);
      trackNoise.start(now);
      trackNoise.stop(now + trackDur);

      const notes = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 659.25];
      notes.forEach((freq, i) => {
        const delay = 1.45 + i * 0.48;
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + delay);

        const oscGain = ctx.createGain();
        oscGain.gain.setValueAtTime(0.001, now + delay);
        oscGain.gain.linearRampToValueAtTime(0.16, now + delay + 0.03);
        oscGain.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.45);

        osc.connect(oscGain);
        oscGain.connect(ctx.destination);
        osc.start(now + delay);
        osc.stop(now + delay + 0.5);
      });
    } catch {
      // Audio policy ignored safely
    }
  };

  const startPlayback = useCallback(() => {
    playIntroSound();
    const video = videoRef.current;
    if (video && video.paused) {
      try {
        video.play()?.catch?.(() => {});
      } catch {
        // Autoplay restriction handled cleanly
      }
    }
  }, []);

  useEffect(() => {
    startPlayback();

    // Guaranteed safety exit so users never get stuck if video stalls on slow connections
    const safetyTimer = setTimeout(() => {
      finishIntro();
    }, 8600);
    timersRef.current.push(safetyTimer);

    return () => {
      timersRef.current.forEach((t) => clearTimeout(t));
      timersRef.current = [];
    };
  }, [startPlayback, finishIntro]);

  return (
    <div
      className={`theater-screen-wrapper ${isFadingOut ? 'theater-screen--fading' : ''}`}
      onClick={startPlayback}
      onTouchStart={startPlayback}
      role="region"
      aria-label="Reelist Cinema Intro"
      onKeyDown={(e) => {
        if (e.key === 'Escape') enterImmediately();
      }}
    >
      <button
        type="button"
        className="theater-screen__skip-btn"
        onClick={(e) => {
          e.stopPropagation();
          enterImmediately();
        }}
        aria-label="Skip cinema intro and enter website"
      >
        Skip Intro →
      </button>

      <video
        ref={videoRef}
        src="/reelist-intro.mp4"
        autoPlay
        muted
        playsInline
        preload="auto"
        onEnded={finishIntro}
        onError={enterImmediately}
        className="reelist-intro-video"
        aria-label="Reelist cinematic logo reveal"
      />

      <style>{`
        .theater-screen-wrapper {
          position: fixed;
          inset: 0;
          z-index: 99999;
          background: radial-gradient(circle at 50% 45%, #1a060c 0%, #050208 75%);
          display: flex;
          align-items: center;
          justify-content: center;
          overflow: hidden;
          user-select: none;
          touch-action: manipulation;
          -webkit-tap-highlight-color: transparent;
          opacity: 1;
          transition: opacity 0.35s ease;
        }

        .theater-screen--fading {
          opacity: 0;
          pointer-events: none;
        }

        .reelist-intro-video {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
          background: #000;
        }

        /* On portrait mobile screens, keep the entire REELIST title visible edge-to-edge */
        @media (max-aspect-ratio: 1/1) {
          .reelist-intro-video {
            width: 100%;
            height: auto;
            max-height: 100%;
            object-fit: contain;
          }
        }

        .theater-screen__skip-btn {
          position: absolute;
          top: 18px;
          right: 20px;
          z-index: 100;
          background: rgba(0, 0, 0, 0.72);
          color: #ffd700;
          border: 1px solid rgba(255, 215, 0, 0.42);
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
      `}</style>
    </div>
  );
}
