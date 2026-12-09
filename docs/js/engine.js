// The brain: Leitner boxes, which cards come next, checking answers, XP and levels.

export const MAX_BOX = 5;
export const NEW_PER_SESSION = 7;
export const UNLOCK = 0.8;

export const LEVELS = [
  { name: 'Intern', xp: 0 },
  { name: 'Junior', xp: 300 },
  { name: 'Middle', xp: 1000 },
  { name: 'Senior', xp: 2500 },
  { name: 'Lead', xp: 5000 },
];

export const interval = box => 1 << (box - 1); // box 1 every session, 2 → every 2nd, 3 → 4th...

export function progressOf(state, id) {
  return state.cards[id] || { box: 0, correct: 0, wrong: 0, last: -1 };
}

export const isDue = (p, session) => p.box > 0 && session - p.last >= interval(p.box);

export function allCards(course) {
  return course.flatMap(m => m.cards);
}

/** Due cards first (hardest box first), then a few new ones in course order. */
export function buildQueue(course, state, session, moduleNumber = null) {
  const pool = moduleNumber == null ? allCards(course) : course.find(m => m.number === moduleNumber).cards;
  const due = [], fresh = [];
  for (const card of pool) {
    const p = progressOf(state, card.id);
    if (isDue(p, session)) due.push(card);
    else if (p.box === 0 && fresh.length < NEW_PER_SESSION) fresh.push(card);
  }
  due.sort((a, b) => progressOf(state, a.id).box - progressOf(state, b.id).box);
  return [...due.slice(0, 15), ...fresh];
}

export function countWaiting(course, state, session) {
  return buildQueue(course, state, session).length;
}

/** Moves the card between boxes. Returns {from, to}. */
export function grade(state, card, ok, session) {
  const p = { ...progressOf(state, card.id) };
  const from = p.box;
  if (ok) {
    p.correct++;
    p.box = Math.min(MAX_BOX, Math.max(p.box, 1) + 1);
  } else {
    p.wrong++;
    p.box = 1;
  }
  p.last = session;
  state.cards[card.id] = p;
  return { from, to: p.box };
}

/** A missed "mix" task sends the older linked topic back to box 1. Returns the linked card or null. */
export function sendLinkedBack(course, state, card, session) {
  if (!card.link) return null;
  const linked = allCards(course).find(c => c.id === card.link);
  if (!linked) return null;
  const p = progressOf(state, linked.id);
  if (p.box <= 1) return null;
  state.cards[linked.id] = { ...p, box: 1, last: session };
  return linked;
}

/** After a mistake: another task on the same topic, so you practise the idea, not the memory of one answer. */
export function findSibling(course, state, card, usedIds) {
  const mod = course.find(m => m.number === card.module);
  const candidates = mod.cards.filter(c => c.type !== 'THEORY' && c.id !== card.id && !usedIds.has(c.id));
  if (!candidates.length) return null;
  candidates.sort((a, b) => progressOf(state, a.id).box - progressOf(state, b.id).box);
  return candidates[0];
}

export function mastery(mod, state) {
  const tasks = mod.cards.filter(c => c.type !== 'THEORY');
  if (!tasks.length) return 0;
  return tasks.filter(c => progressOf(state, c.id).box >= 2).length / tasks.length;
}

export function levelFor(xp) {
  let i = 0;
  while (i + 1 < LEVELS.length && xp >= LEVELS[i + 1].xp) i++;
  const cur = LEVELS[i], next = LEVELS[i + 1];
  const progress = next ? (xp - cur.xp) / (next.xp - cur.xp) : 1;
  return { ...cur, index: i, next, progress };
}

// ── Checking answers ────────────────────────────────────

export const normalizeOutput = s => s.replace(/"/g, '').trim().replace(/\s+/g, ' ').toLowerCase();

export function check(card, answer) {
  switch (card.type) {
    case 'OUTPUT': return normalizeOutput(answer) === normalizeOutput(card.answer);
    case 'COMPILE': return (answer === 'y') === card.compilesBool;
    case 'CHOICE': return answer === card.correctIndex;
    case 'BUG': return card.bugLines.includes(answer);
    case 'PARSONS': return answer.length === card.parsonsLines.length
      && answer.every((line, i) => line.trim() === card.parsonsLines[i].trim());
    default: return false;
  }
}

export function xpFor(card, ok, hintsUsed) {
  if (!ok) return 0;
  if (card.type === 'THEORY') return 5;
  const base = card.type === 'WRITE' || card.type === 'PARSONS' ? 15 : 10;
  return base + (hintsUsed === 0 ? 5 : 0);
}
