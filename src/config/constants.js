// Application-wide configuration and contact constants
import { DEFAULT_CONTACT_EMAIL } from './contactDefaults.js';

export const CONTACT_EMAIL = (import.meta.env?.VITE_CONTACT_EMAIL || DEFAULT_CONTACT_EMAIL).trim();
