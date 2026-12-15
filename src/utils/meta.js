/**
 * Dynamic SEO and Open Graph metadata manager for Reelist SPA.
 */

import { SITE_URL } from '../config/site.js';

const DEFAULT_TITLE = 'Reelist — Trending & Now Playing Movies in India';
const DEFAULT_DESC = 'Discover trending and now playing theatrical blockbusters across Tamil, Telugu, Hindi, Malayalam, Kannada & Global cinema with official 4K trailers.';
const DEFAULT_OG_IMAGE = `${SITE_URL}/og-image.png`;

function setMetaTag(selector, attribute, value) {
  if (typeof document === 'undefined' || !value) return;
  let element = document.querySelector(selector);
  if (!element) {
    element = document.createElement('meta');
    const [attrName, attrVal] = selector.replace('meta[', '').replace(']', '').split('=');
    element.setAttribute(attrName.trim(), attrVal.replace(/["']/g, '').trim());
    document.head.appendChild(element);
  }
  element.setAttribute(attribute, value);
}

export function updatePageMeta({
  title = DEFAULT_TITLE,
  description = DEFAULT_DESC,
  ogImage = DEFAULT_OG_IMAGE,
  path = '',
} = {}) {
  if (typeof document === 'undefined') return;

  const fullTitle = title.includes('Reelist') ? title : `${title} | Reelist`;
  document.title = fullTitle;

  // Standard Description
  setMetaTag('meta[name="description"]', 'content', description);

  const cleanUrl = path
    ? path.startsWith('/') || path.startsWith('#')
      ? `${SITE_URL}${path.startsWith('#') ? '/' + path : path}`
      : `${SITE_URL}/#${path.replace(/^[/#]+/, '')}`
    : `${SITE_URL}/`;

  // Canonical link sync
  const canonical = document.querySelector('link[rel="canonical"]');
  if (canonical) {
    canonical.setAttribute('href', cleanUrl);
  }

  // Open Graph
  setMetaTag('meta[property="og:title"]', 'content', fullTitle);
  setMetaTag('meta[property="og:description"]', 'content', description);
  setMetaTag('meta[property="og:image"]', 'content', ogImage);
  setMetaTag('meta[property="og:url"]', 'content', cleanUrl);

  // Twitter
  setMetaTag('meta[name="twitter:title"]', 'content', fullTitle);
  setMetaTag('meta[name="twitter:description"]', 'content', description);
  setMetaTag('meta[name="twitter:image"]', 'content', ogImage);
}
