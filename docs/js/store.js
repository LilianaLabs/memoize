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

/** Asks the browser not to clear our storage when space runs low. */
export function askToKeepData() {
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* ignore */ }
}
