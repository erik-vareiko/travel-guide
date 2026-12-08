import type { Home } from './types';
import { store } from '../shared/util';

const KEY = 'tg-home';

let pending: string | null = null;

/**
 * Pull the invite token out of the address bar synchronously, before analytics or
 * anything else can read the URL. Runs on import and again on `hashchange`.
 */
export function takeInvite(): boolean {
  const m = location.hash.match(/[#&]h=([A-Za-z0-9_-]+)/);
  if (!m) return false;
  pending = m[1];
  history.replaceState(null, '', location.pathname + location.search);
  return true;
}
takeInvite();

/**
 * The home address never ships with the site: it arrives once in the invite link
 * (`#h=<base64url(deflate-raw(json))>`, made by `npm run link`), is kept in this
 * browser's localStorage and is removed from the address bar right away.
 */
export async function loadHome(): Promise<Home | null> {
  const token = pending;
  pending = null;
  if (token) {
    try {
      const home = await decode(token);
      store.set(KEY, home);
      return home;
    } catch (e) {
      console.warn('Invite link is damaged', e);
    }
  }
  return store.get<Home | null>(KEY, null);
}

export function forgetHome(): void {
  store.del(KEY);
}

async function decode(b64url: string): Promise<Home> {
  const b64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  const home = JSON.parse(await new Response(stream).text()) as Home;
  if (typeof home.lat !== 'number' || typeof home.lng !== 'number') throw new Error('bad home payload');
  return home;
}
