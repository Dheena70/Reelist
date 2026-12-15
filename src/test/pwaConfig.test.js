import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(process.cwd());

describe('PWA & Play Store (TWA) Configuration', () => {
  it('site.webmanifest defines standalone display, icons with separated any/maskable purposes, and shortcuts', () => {
    const raw = fs.readFileSync(path.join(ROOT, 'public', 'site.webmanifest'), 'utf8');
    const manifest = JSON.parse(raw);

    expect(manifest.short_name).toBe('Reelist');
    expect(manifest.start_url).toBe('/');
    expect(manifest.display).toBe('standalone');
    expect(manifest.theme_color).toBe('#0b0b0f');

    const icon512Any = manifest.icons.find((i) => i.sizes === '512x512' && i.purpose === 'any');
    const icon512Maskable = manifest.icons.find((i) => i.sizes === '512x512' && i.purpose === 'maskable');
    expect(icon512Any).toBeDefined();
    expect(icon512Maskable).toBeDefined();
    expect(manifest.icons.some((i) => String(i.purpose || '').includes('any maskable'))).toBe(false);
  });

  it('public/sw.js skips /api/ routes and uses network-first for navigation', () => {
    const sw = fs.readFileSync(path.join(ROOT, 'public', 'sw.js'), 'utf8');
    expect(sw).toContain("url.pathname.startsWith('/api/')");
    expect(sw).toContain("url.pathname.startsWith('/.well-known/')");
    expect(sw).toContain("request.mode === 'navigate'");
  });

  it('assetlinks.json and twa-manifest.json share consistent Android package ID', () => {
    const assetLinks = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'public', '.well-known', 'assetlinks.json'), 'utf8')
    );
    const twa = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'android-twa', 'twa-manifest.json'), 'utf8')
    );

    expect(Array.isArray(assetLinks)).toBe(true);
    expect(assetLinks[0].target.namespace).toBe('android_app');
    expect(assetLinks[0].target.package_name).toBe(twa.packageId);
    expect(twa.host).toBe('reelist-ufzq.vercel.app');
    expect(twa.fallbackType).toBe('customtabs');
  });

  it('vercel.json serves /.well-known/assetlinks.json as JSON and allows worker-src self', () => {
    const vercel = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
    const cspHeader = vercel.headers[0].headers.find((h) => h.key === 'Content-Security-Policy');
    expect(cspHeader.value).toContain("worker-src 'self'");

    const assetLinksRule = vercel.headers.find((r) => r.source === '/.well-known/assetlinks.json');
    expect(assetLinksRule).toBeDefined();
    expect(assetLinksRule.headers.some((h) => h.key === 'Content-Type' && h.value.includes('application/json'))).toBe(true);

    const swRule = vercel.headers.find((r) => r.source === '/sw.js');
    expect(swRule).toBeDefined();
  });
});
