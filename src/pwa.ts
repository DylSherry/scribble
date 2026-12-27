/**
 * The parts every installable web app needs: version, updates, sharing and installing.
 * Nothing here draws anything, so it works with any framework and any design.
 */
import { registerSW } from 'virtual:pwa-register';
import { newer } from './version';

export const VERSION = __VERSION__;

/** Call once at the start. Makes the app work offline, and swaps in new versions while it's in the background, never mid-use.
 *  Swapping reloads the page: pass canReload to hold it back while something is open or still saving. */
export function startPwa(canReload: () => boolean = () => true) {
  let waiting = false;
  const update = registerSW({
    immediate: true,
    onNeedRefresh: () => { if (document.hidden && canReload()) update(true); else waiting = true; },
    // An app that stays open for days still finds new versions.
    onRegisteredSW: (_url, reg) => document.addEventListener('visibilitychange', () => { if (!document.hidden && navigator.onLine) reg?.update().catch(() => {}); }),
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && waiting && canReload()) { waiting = false; update(true); } });
}

/** The newer version that's online, or null when this one is the latest. Throws an Error with a message to show. */
export async function findUpdate(): Promise<string | null> {
  let v: unknown;
  try {
    const r = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store', signal: AbortSignal.timeout(15000) });
    if (r.ok) v = (await r.json() as { version?: unknown }).version;
  } catch { /* reported below */ }
  if (typeof v !== 'string' || !/^\d+\.\d+\.\d+$/.test(v)) throw new Error(navigator.onLine ? "Couldn't check for updates. Please try again." : "You're offline. Connect to the internet and try again.");
  return newer(v, VERSION) ? v : null;
}

const until = (w: ServiceWorker, states: ServiceWorkerState[]) => new Promise<void>((done, fail) => {
  const t = setTimeout(() => fail(new Error()), 60000);
  const look = () => { if (states.includes(w.state)) { clearTimeout(t); done(); } else if (w.state === 'redundant') { clearTimeout(t); fail(new Error()); } };
  w.addEventListener('statechange', look);
  look();
});

/** Downloads the whole new version, then reloads into it. If it fails, this version keeps working. Save anything half-typed before calling it. */
export async function installUpdate(): Promise<void> {
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    await reg!.update();
    const w = reg!.installing ?? reg!.waiting;
    if (w) {
      await until(w, ['installed', 'activating', 'activated']);
      w.postMessage({ type: 'SKIP_WAITING' });
      await until(w, ['activated']);
      // On a first visit nothing controls the page yet, so a new version activates by itself and only a reload is left.
    } else if (!reg!.active || navigator.serviceWorker.controller === reg!.active) throw new Error();
  } catch { throw new Error("The update didn't download. Nothing was lost. Try again in a few minutes."); }
  location.reload();
}

/** Opens the phone's share menu with the app's plain address, or copies it. If it returns 'failed', show the address instead. */
export async function shareApp(title: string, text = ''): Promise<'shared' | 'copied' | 'cancelled' | 'failed'> {
  const url = appUrl();
  try {
    if (navigator.share) { await navigator.share({ title, text, url }); return 'shared'; }
    await navigator.clipboard.writeText(url);
    return 'copied';
  } catch (e) { return (e as Error).name === 'AbortError' ? 'cancelled' : 'failed'; }
}
export const appUrl = () => new URL('./', location.href).href;

/** True in an iPhone or iPad browser tab. The Home Screen app keeps separate data, so people should install before they save anything. */
export const inIosBrowser = () => (navigator as { standalone?: boolean }).standalone === false;
