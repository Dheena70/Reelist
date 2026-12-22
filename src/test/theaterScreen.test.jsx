import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import fs from 'node:fs';
import path from 'node:path';
import TheaterScreen from '../components/TheaterScreen.jsx';

describe('TheaterScreen Post-Login Cinematic Logo Reveal', () => {
  it('bundles reelist-intro.mp4, removes old curtain/pelmet logo, and plays the video on login', () => {
    const newVideoPath = path.resolve(process.cwd(), 'public', 'reelist-intro.mp4');
    const oldVideoPath = path.resolve(process.cwd(), 'public', 'theater-curtain.mp4');
    expect(fs.existsSync(newVideoPath)).toBe(true);
    expect(fs.existsSync(oldVideoPath)).toBe(false);

    const onEnter = vi.fn();
    const { container } = render(<TheaterScreen onEnter={onEnter} />);

    // Old pelmet & CSS/HTML REELIST text zoom logo are removed
    expect(screen.queryByText(/REELIST PREMIERE CINEMA/i)).toBeNull();
    expect(container.querySelector('.curtain-fallback-panel')).toBeNull();

    // Renders the full cinematic reveal video directly
    const video = container.querySelector('video.reelist-intro-video');
    expect(video).toBeDefined();
    expect(video.getAttribute('src')).toBe('/reelist-intro.mp4');

    // Skip button enters immediately
    fireEvent.click(screen.getByRole('button', { name: /Skip cinema intro/i }));
    expect(onEnter).toHaveBeenCalledTimes(1);
  });
});
