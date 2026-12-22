import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import fs from 'node:fs';
import path from 'node:path';
import TheaterScreen from '../components/TheaterScreen.jsx';

describe('TheaterScreen Post-Login Curtain Video Reveal', () => {
  it('bundles the trimmed curtain video and renders REELIST reveal behind the chroma-key canvas', () => {
    const videoPath = path.resolve(process.cwd(), 'public', 'theater-curtain.mp4');
    expect(fs.existsSync(videoPath)).toBe(true);

    const onEnter = vi.fn();
    const { container } = render(<TheaterScreen onEnter={onEnter} />);

    // Reveals bold REELIST letters on stage behind the parted curtains
    const stageHeading = screen.getByLabelText('REELIST');
    expect(stageHeading).toBeDefined();
    expect(stageHeading.textContent).toBe('REELIST');

    // Includes the uploaded curtain video and transparent canvas
    const video = container.querySelector('video.curtain-source-video');
    expect(video).toBeDefined();
    expect(video.getAttribute('src')).toBe('/theater-curtain.mp4');
    expect(container.querySelector('canvas.curtain-video-canvas')).toBeDefined();

    // Skip button enters immediately
    fireEvent.click(screen.getByRole('button', { name: /Skip cinema intro/i }));
    expect(onEnter).toHaveBeenCalledTimes(1);
  });
});
