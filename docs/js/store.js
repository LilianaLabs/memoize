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
