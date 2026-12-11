// Your progress lives only on this device (localStorage). Nothing is sent anywhere.

const KEY = 'recall.v1'; // kept from the old name, so saved progress survives the rename

const fresh = () => ({
  version: 1,
  session: 0,
  cards: {},
  xp: 0,
  streak: { count: 0, lastDay: null },
  daily: { day: null, xp: 0 },
  settings: { sound: true, vibration: true, dailyGoal: 50 },
  badges: [],
});

export function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && saved.version === 1) {
      const base = fresh();
      return { ...base, ...saved, settings: { ...base.settings, ...saved.settings } };
    }
  } catch (e) { /* private mode or broken data: start fresh */ }
  return fresh();
}

export function saveState(state) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage blocked */ }
}

export function resetState() {
  try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
  return fresh();
}

export const today = () => new Date().toLocaleDateString('en-CA'); // 2026-12-07

export function dailyXp(state) {
  return state.daily.day === today() ? state.daily.xp : 0;
}

export function addXp(state, amount) {
  state.xp += amount;
  if (state.daily.day !== today()) state.daily = { day: today(), xp: 0 };
  state.daily.xp += amount;
}

/** Called when a session ends with at least one answer. Returns true if the streak grew today. */
export function touchStreak(state) {
  const t = today();
  if (state.streak.lastDay === t) return false;
  const y = new Date(); y.setDate(y.getDate() - 1);
  const yesterday = y.toLocaleDateString('en-CA');
  state.streak.count = state.streak.lastDay === yesterday ? state.streak.count + 1 : 1;
  state.streak.lastDay = t;
  return true;
}

export function currentStreak(state) {
  const t = new Date(); const y = new Date(); y.setDate(t.getDate() - 1);
  const ok = [t.toLocaleDateString('en-CA'), y.toLocaleDateString('en-CA')];
  return ok.includes(state.streak.lastDay) ? state.streak.count : 0;
}

// ── backup: progress as a small JSON file (card ids, boxes, XP; nothing personal) ──

export function backupFile(state) {
  state.lastBackup = today();
  saveState(state);
  const body = JSON.stringify({ app: 'memoize', exported: today(), state }, null, 1);
  return new File([body], `memoize-progress-${today()}.json`, { type: 'application/json' });
}

/** Saves the backup: the share sheet on phones (Files, Telegram…), a download elsewhere. */
export async function saveBackup(state) {
  const file = backupFile(state);
  if (navigator.canShare && navigator.canShare({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ files: [file], title: 'Memoize progress' }); return 'shared'; }
    catch (e) { if (e.name === 'AbortError') return 'cancelled'; }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  return 'downloaded';
}

/** Reads a backup file. Returns { state, exported } or throws with a readable message. */
export function readBackup(text) {
  let data;
  try { data = JSON.parse(text); } catch (e) { throw new Error('This is not a Memoize progress file.'); }
  const s = data && data.app === 'memoize' ? data.state : null;
  if (!s || s.version !== 1 || typeof s.cards !== 'object') throw new Error('This is not a Memoize progress file.');
  const base = fresh();
  return { state: { ...base, ...s, settings: { ...base.settings, ...s.settings } }, exported: data.exported || '?' };
}

export function daysSinceBackup(state) {
  if (!state.lastBackup) return Infinity;
  return Math.round((new Date(today()) - new Date(state.lastBackup)) / 86400000);
}

// ── sync link: the whole progress packed into the part of the link after "#".
// Browsers never send that part to the server, so it goes only where you paste it.

const SYNC = '#sync=';

async function pipe(bytes, stream) {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
}
const toB64 = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

export async function makeSyncLink(state) {
  state.lastBackup = today();
  saveState(state);
  const json = new TextEncoder().encode(JSON.stringify({ app: 'memoize', exported: today(), state }));
  const packed = typeof CompressionStream === 'function' ? 'z' + toB64(await pipe(json, new CompressionStream('deflate-raw'))) : 'j' + toB64(json);
  return location.origin + location.pathname + SYNC + packed;
}

/** Finds a sync link in any text (a pasted link or the page address). Returns { state, exported } or null. */
export async function readSyncLink(text) {
  const at = String(text || '').indexOf(SYNC);
  if (at < 0) return null;
  const packed = text.slice(at + SYNC.length).trim();
  let bytes;
  try {
    bytes = fromB64(packed.slice(1));
    if (packed[0] === 'z') bytes = await pipe(bytes, new DecompressionStream('deflate-raw'));
  } catch (e) { throw new Error('This sync link is broken or cut short. Copy the whole link again.'); }
  return readBackup(new TextDecoder().decode(bytes));
}

// ── where are we running? Some places forget everything when you close them ──

/** Instagram, Facebook, Telegram, TikTok… open links in their own mini browser, which often loses saved data. */
export function inAppBrowser() {
  const ua = navigator.userAgent || '';
  if (/Instagram/i.test(ua)) return 'Instagram';
  if (/FBAN|FBAV|FB_IAB/i.test(ua)) return 'Facebook';
  if (/musical_ly|TikTok|BytedanceWebview/i.test(ua)) return 'TikTok';
  if (/Telegram/i.test(ua) || window.TelegramWebviewProxy || window.TelegramWebview) return 'Telegram';
  if (/\bLine\//i.test(ua)) return 'LINE';
  return null;
}

/** False in private mode or when the browser blocks storage: then progress cannot be kept at all. */
export function storageWorks() {
  try {
    const k = 'memoize.test';
    localStorage.setItem(k, '1');
    const ok = localStorage.getItem(k) === '1';
    localStorage.removeItem(k);
    return ok;
  } catch (e) { return false; }
}

/** Asks the browser not to clear our storage when space runs low. */
export function askToKeepData() {
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* ignore */ }
}
