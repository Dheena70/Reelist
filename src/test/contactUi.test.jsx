import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import fs from 'node:fs';
import path from 'node:path';
import { CONTACT_EMAIL } from '../config/constants.js';
import ContactModal from '../components/ContactModal.jsx';
import ThankYouModal from '../components/ThankYouModal.jsx';
import Footer from '../components/Footer.jsx';

describe('Contact Email & Explore Entertainment Branding', () => {
  it('uses alonethilsh@gmail.com in CONTACT_EMAIL with clickable mailto links in ContactModal, ThankYouModal, and Footer', () => {
    expect(CONTACT_EMAIL).toBe('alonethilsh@gmail.com');

    render(<ContactModal onClose={vi.fn()} onSuccess={vi.fn()} />);
    const modalMailLink = screen.getByRole('link', { name: 'alonethilsh@gmail.com' });
    expect(modalMailLink.getAttribute('href')).toBe('mailto:alonethilsh@gmail.com');
    expect(screen.getByText('Reelist Support')).toBeDefined();

    render(
      <ThankYouModal
        submissionData={{
          name: 'Dheena',
          email: 'user@example.com',
          referenceCode: 'RL-654321',
          emailDelivered: true,
        }}
        onClose={vi.fn()}
        onReturnHome={vi.fn()}
      />
    );
    expect(screen.getByText('RL-654321')).toBeDefined();
    expect(screen.getByRole('button', { name: /Return to Explore/i })).toBeDefined();

    render(
      <Footer
        onOpenPrivacy={vi.fn()}
        onOpenTerms={vi.fn()}
        onOpenContact={vi.fn()}
        onSelectCity={vi.fn()}
        onSelectEvents={vi.fn()}
      />
    );
    expect(screen.getByText('ENTERTAINMENT')).toBeDefined();
    expect(screen.getByText('Reelist Experience')).toBeDefined();
    expect(screen.getByText(/HELP & SUPPORT/i)).toBeDefined();
    expect(screen.queryByText(/24\/7 SUPPORT/i)).toBeNull();
    expect(screen.queryByText(/List your Show/i)).toBeNull();
    expect(screen.queryByText(/not endorsed or certified/i)).toBeNull();
    expect(screen.getByRole('button', { name: /Contact Support/i })).toBeDefined();
    const mailLinks = screen.getAllByRole('link', { name: 'alonethilsh@gmail.com' });
    expect(mailLinks.length).toBeGreaterThanOrEqual(2);
  });

  it('uses Explore Entertainment branding across App.jsx, index.html, meta.js, and site.webmanifest while keeping Android TWA package ID intact', () => {
    const root = path.resolve(process.cwd());
    const appSrc = fs.readFileSync(path.join(root, 'src', 'App.jsx'), 'utf8');
    const htmlSrc = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    const manifest = JSON.parse(fs.readFileSync(path.join(root, 'public', 'site.webmanifest'), 'utf8'));
    const assetLinks = JSON.parse(fs.readFileSync(path.join(root, 'public', '.well-known', 'assetlinks.json'), 'utf8'));

    expect(appSrc).toContain('Explore Entertainment');
    expect(appSrc).not.toContain('Explore Cinema');
    expect(htmlSrc).toContain('Reelist — Entertainment Explorer');
    expect(htmlSrc).toContain('Loading Entertainment...');
    expect(manifest.name).toBe('Reelist — Entertainment Explorer & Tickets');
    expect(assetLinks[0].target.package_name).toBe('com.reelist.cinema');
  });
});
