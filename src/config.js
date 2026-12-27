const requestedMode = (import.meta.env.VITE_AUTH_MODE || 'api').toLowerCase();

// Demo mode is a development aid only. Production builds always talk to the real API.
export const IS_DEMO_MODE = requestedMode === 'demo' && import.meta.env.DEV;

if (requestedMode === 'demo' && !import.meta.env.DEV) {
  console.error('[config] VITE_AUTH_MODE=demo is ignored in production builds; using the real API.');
}

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

if (!import.meta.env.VITE_API_BASE_URL && !IS_DEMO_MODE) {
  console.warn('[config] VITE_API_BASE_URL is not set; falling back to same-origin "/api". See .env.example.');
}

export const APP_NAME = import.meta.env.VITE_APP_NAME || 'ResearchBridge';

// Client-side cooldown is UX only; the backend must enforce its own rate limit.
export const RESEND_COOLDOWN_SECONDS = 60;

// Support contact shown on the Bookmarks › Support page. Leave unset to show an empty state.
export const SUPPORT_EMAIL = (import.meta.env.VITE_SUPPORT_EMAIL || '').trim();

// Name of the agreement that governs proposals (e.g. a supply agreement). When set, the proposal form states that
// general terms in descriptions or attached files have no effect under it. Leave unset until the agreement is confirmed.
export const HBS_AGREEMENT_NAME = (import.meta.env.VITE_HBS_AGREEMENT_NAME || '').trim();
