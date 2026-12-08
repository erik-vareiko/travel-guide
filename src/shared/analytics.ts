import type { CaptureResult, PostHog } from 'posthog-js';

/**
 * PostHog project API keys are public and write-only: they ship in frontend code and can only
 * send events. Each trip passes its own key to initAnalytics; an empty key means analytics off.
 */
let KEY = '';
const HOST = isLocalHost() ? `${location.origin}/__ph` : 'https://eu.i.posthog.com';
function isLocalHost(): boolean { return ['localhost', '127.0.0.1'].includes(location.hostname); }
/** Local dev never talks to PostHog: requests go to a dead path on the dev server, events are logged. */
const isLocal = isLocalHost();

let ph: PostHog | null = null;
let wanted = false;
/** Events fired before the SDK chunk has loaded. */
const queue: [string, Record<string, unknown> | undefined][] = [];

/** Drop URL fragments from captured properties. */
const noHash = (v: unknown): unknown => (typeof v === 'string' && /^https?:\/\//.test(v) ? v.split('#')[0] : v);

function scrub(cr: CaptureResult): CaptureResult {
  const p = cr.properties;
  for (const k of Object.keys(p)) p[k] = noHash(p[k]);
  for (const k of ['$lat', '$lng', 'lat', 'lng']) delete p[k];
  if (isLocal) console.debug('[send]', cr.event, JSON.stringify(p));
  return cr;
}

/**
 * Must run after the Tokyo page has pulled its invite token out of the address bar, so the
 * recorder never sees it. Elements with `ph-no-capture` (home box, taxi card, home marker,
 * hotel card) are blocked in recordings; `.ph-mask` text (distances from home) and inputs are masked.
 */
export function initAnalytics(key: string, base: Record<string, unknown>): void {
  KEY = key;
  if (!KEY || !('fetch' in window)) return;
  wanted = true;
  // Loaded as a separate chunk so the map is not delayed by the SDK.
  void import('posthog-js').then(({ default: posthog }) => {
    posthog.init(KEY, {
      api_host: HOST,
      persistence: 'localStorage',
      autocapture: false,
      capture_pageview: false,
      capture_pageleave: true,
      disable_surveys: true,
      disable_web_experiments: true,
      capture_exceptions: true,
      mask_all_element_attributes: true,
      session_recording: { maskAllInputs: true, blockClass: 'ph-no-capture', blockSelector: '.ph-no-capture', maskTextSelector: '.ph-mask' },
      before_send: scrub,
    });
    posthog.register({ ...base, env: isLocal ? 'dev' : 'prod' });
    ph = posthog;
    posthog.capture('$pageview');
    for (const [e, p] of queue.splice(0)) posthog.capture(e, p);
    onReady?.();
  });
}

let onReady: (() => void) | null = null;
/** Called once the SDK is up (used to render the opt-out toggle with the real state). */
export const whenReady = (fn: () => void): void => { if (ph) fn(); else onReady = fn; };

export function track(event: string, props?: Record<string, unknown>): void {
  if (isLocal) console.debug('[track]', event, props ?? '');
  if (ph) ph.capture(event, props);
  else if (wanted && queue.length < 100) queue.push([event, props]);
}

export function setProps(props: Record<string, unknown>): void {
  ph?.register(props);
}

export const analyticsAvailable = (): boolean => !!KEY;
export const isOptedOut = (): boolean => !!ph?.has_opted_out_capturing();

export function setOptOut(out: boolean): void {
  if (!ph) return;
  if (out) {
    ph.capture('analytics_opt_out');
    ph.opt_out_capturing();
    ph.stopSessionRecording();
  } else {
    ph.opt_in_capturing();
    ph.startSessionRecording();
  }
}

/** Debounce helper for search/converter typing. */
export function debounced<A extends unknown[]>(fn: (...a: A) => void, ms: number): (...a: A) => void {
  let t = 0;
  return (...a: A) => {
    clearTimeout(t);
    t = window.setTimeout(() => fn(...a), ms);
  };
}
