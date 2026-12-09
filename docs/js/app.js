import { loadCourse } from './content.js';
import * as E from './engine.js';
import { loadState, saveState, resetState, addXp, touchStreak, currentStreak, dailyXp } from './store.js';
import { sound, setSound } from './sound.js';
import { highlight, escapeHtml } from './highlight.js';

const app = document.getElementById('app');
let course = [];
let state = loadState();
let run = null; // the current study session

const TYPE_LABEL = {
  THEORY: 'Theory', OUTPUT: 'Trace the output', COMPILE: 'Will it compile?', CHOICE: 'Choose',
  BUG: 'Find the bug', PARSONS: 'Build the code', WRITE: 'Write it',
};

// ── Small helpers ─────────────────────────────────────────

const $ = (sel, root = app) => root.querySelector(sel);
const $$ = (sel, root = app) => [...root.querySelectorAll(sel)];
const buzz = ms => { if (state.settings.vibration && navigator.vibrate) navigator.vibrate(ms); };
const save = () => saveState(state);

function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function codeBlock(code, { tappable = false, extraClass = '' } = {}) {
  const rows = code.split('\n').map((line, i) => {
    const n = i + 1;
    const body = highlight(line.replace(/\t/g, '    ')) || '&nbsp;';
    return tappable
      ? `<button class="code-row tappable" data-line="${n}"><span class="ln">${n}</span><span class="lc">${body}</span></button>`
      : `<div class="code-row"><span class="ln">${n}</span><span class="lc">${body}</span></div>`;
  }).join('');
  return `<div class="code ${extraClass}">${rows}</div>`;
}

/** Theory text: paragraphs, indented lines become code, "Trap:", "Pro tip:" and "RU:" get their own style. */
function richText(text) {
  const blocks = [];
  let code = [];
  const flushCode = () => {
    if (code.length) blocks.push(`<div class="inline-code">${code.map(l => `<div>${highlight(l) || '&nbsp;'}</div>`).join('')}</div>`);
    code = [];
  };
  for (const raw of text.split('\n')) {
    if (raw.startsWith('    ')) { code.push(raw.slice(4)); continue; }
    flushCode();
    const line = raw.trim();
    if (!line) continue;
    const safe = escapeHtml(line);
    if (line.startsWith('Trap:')) blocks.push(`<div class="callout trap"><b>⚠ Trap</b>${safe.slice(5)}</div>`);
    else if (line.startsWith('Pro tip:')) blocks.push(`<div class="callout tip"><b>💡 Pro tip</b>${safe.slice(8)}</div>`);
    else if (line.startsWith('RU:')) blocks.push(`<p class="ru">${safe.slice(3).trim()}</p>`);
    else blocks.push(`<p>${safe}</p>`);
  }
  flushCode();
  return blocks.join('');
}

function ring(fraction, size = 44, stroke = 5, cls = '') {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  const off = c * (1 - Math.max(0, Math.min(1, fraction)));
  return `<svg class="ring ${cls}" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="ring-bg" stroke-width="${stroke}"/>
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="ring-fg" stroke-width="${stroke}"
      stroke-dasharray="${c}" stroke-dashoffset="${off}" transform="rotate(-90 ${size / 2} ${size / 2})"/></svg>`;
}

const dots = box => Array.from({ length: E.MAX_BOX }, (_, i) => `<i class="${i < box ? 'on' : ''}"></i>`).join('');

function nav(active) {
  const item = (id, icon, label) =>
    `<button class="nav-item ${active === id ? 'active' : ''}" data-nav="${id}"><span>${icon}</span>${label}</button>`;
  return `<nav class="bottom-nav">${item('home', '◆', 'Learn')}${item('memory', '◎', 'Memory')}${item('settings', '⚙', 'Settings')}</nav>`;
}

function bindNav() {
  $$('[data-nav]').forEach(b => b.addEventListener('click', () => {
    sound.tap();
    ({ home: renderHome, memory: renderMemory, settings: renderSettings })[b.dataset.nav]();
  }));
}

function topStats() {
  const lvl = E.levelFor(state.xp);
  const streak = currentStreak(state);
  const goal = state.settings.dailyGoal;
  const day = dailyXp(state);
  return `<div class="topstats">
    <div class="stat streak ${streak ? 'lit' : ''}" title="Day streak"><span class="flame">🔥</span><b>${streak}</b></div>
    <div class="stat goal" title="Daily goal: ${day}/${goal} XP">${ring(day / goal, 34, 4)}<b>${Math.min(day, goal)}/${goal}</b></div>
    <div class="stat level"><span class="lvl-name">${lvl.name}</span>
      <div class="lvl-bar"><div style="width:${Math.round(lvl.progress * 100)}%"></div></div>
      <small>${state.xp} XP</small></div>
  </div>`;
}

// ── Home ──────────────────────────────────────────────────

function renderHome() {
  run = null;
  const next = state.session + 1;
  const waiting = E.countWaiting(course, state, next);
  const minutes = Math.max(1, Math.round(waiting * 0.6));
  const modules = course.map(mod => {
    const m = E.mastery(mod, state);
    const done = m >= E.UNLOCK;
    const started = mod.cards.some(c => E.progressOf(state, c.id).box > 0);
    const status = done ? 'done' : started ? 'active' : 'new';
    return `<button class="module ${status}" data-module="${mod.number}">
      <span class="mod-num">${done ? '✓' : mod.number}</span>
      <span class="mod-body"><b>${escapeHtml(mod.title)}</b><small>${escapeHtml(mod.subtitle)}</small>
        <span class="mod-bar"><span style="width:${Math.round(m * 100)}%"></span></span></span>
      <span class="mod-pct">${Math.round(m * 100)}%</span>
    </button>`;
  }).join('');

  app.innerHTML = `<div class="screen home">
    <header class="brand"><span class="logo">recall<span class="cursor">_</span></span>${topStats()}</header>
    <section class="hero">
      <p class="eyebrow">spaced repetition for my brain</p>
      <button class="primary big" data-act="start" ${waiting ? '' : 'disabled'}>
        ${waiting ? 'Continue' : 'All caught up ✓'}</button>
      <p class="hero-note">${waiting ? `${waiting} cards waiting · about ${minutes} min` : 'Cards come back on their own schedule.'}</p>
    </section>
    <h3 class="section-title">Your path</h3>
    <section class="path">${modules}
      <div class="module soon"><span class="mod-num">…</span><span class="mod-body"><b>Next up</b>
        <small>Overloading · Inheritance · Polymorphism · Interfaces · Exceptions · Programmer thinking</small></span></div>
    </section>
    ${nav('home')}
  </div>`;

  $('[data-act="start"]')?.addEventListener('click', () => { sound.tap(); startSession(null); });
  $$('[data-module]').forEach(b => b.addEventListener('click', () => { sound.tap(); renderModule(+b.dataset.module); }));
  bindNav();
}

function renderModule(number) {
  const mod = course.find(m => m.number === number);
  const theory = mod.cards.find(c => c.type === 'THEORY');
  const m = E.mastery(mod, state);
  const rows = mod.cards.filter(c => c.type !== 'THEORY').map(c => {
    const p = E.progressOf(state, c.id);
    return `<li><span class="dots">${dots(p.box)}</span><span>${escapeHtml(c.title)}</span><small>${TYPE_LABEL[c.type]}</small></li>`;
  }).join('');
  app.innerHTML = `<div class="screen module-screen">
    <header class="sub-head"><button class="icon-btn" data-act="back">←</button><span>Module ${mod.number}</span></header>
    <h1>${escapeHtml(mod.title)}</h1><p class="muted">${escapeHtml(mod.subtitle)}</p>
    <div class="mastery">${ring(m, 64, 6)}<div><b>${Math.round(m * 100)}% mastered</b><small>80% opens the badge</small></div></div>
    <div class="row-buttons">
      <button class="primary" data-act="practice">Practice this module</button>
      ${theory ? '<button class="ghost" data-act="theory">Read the theory</button>' : ''}
    </div>
    <ul class="task-list">${rows}</ul>
  </div>`;
  $('[data-act="back"]').addEventListener('click', renderHome);
  $('[data-act="practice"]').addEventListener('click', () => { sound.tap(); startSession(number); });
  $('[data-act="theory"]')?.addEventListener('click', () => renderTheory(theory, number));
}

function renderTheory(card, number) {
  app.innerHTML = `<div class="screen theory-screen">
    <header class="sub-head"><button class="icon-btn" data-act="back">←</button><span>Theory</span></header>
    <article class="card static"><h2>${escapeHtml(card.title)}</h2><div class="prompt">${richText(card.prompt)}</div></article>
  </div>`;
  $('[data-act="back"]').addEventListener('click', () => renderModule(number));
}

// ── Study session ─────────────────────────────────────────

function startSession(moduleNumber) {
  const session = state.session + 1;
  const queue = E.buildQueue(course, state, session, moduleNumber);
  if (!queue.length) { renderHome(); return; }
  state.session = session;
  const masteredBefore = course.filter(m => E.mastery(m, state) >= E.UNLOCK).map(m => m.number);
  run = {
    queue, index: 0, session, right: 0, answered: 0, xp: 0, retried: new Set(),
    used: new Set(queue.map(c => c.id)), masteredBefore, levelBefore: E.levelFor(state.xp).index,
  };
  save();
  renderCard();
}

function renderCard() {
  const card = run.queue[run.index];
  const p = E.progressOf(state, card.id);
  run.hintsUsed = 0;
  run.answer = null;
  const progress = run.index / run.queue.length;
  const boxChip = p.box === 0 ? '<span class="chip new">✦ new</span>' : `<span class="chip box">${dots(p.box)}</span>`;

  let answerArea = '';
  let code = card.code ? codeBlock(card.code, { tappable: card.type === 'BUG' && card.bugLines.length > 0 }) : '';
  switch (card.type) {
    case 'OUTPUT':
      answerArea = `<input class="out-input" placeholder="Type the output…" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done">`;
      break;
    case 'COMPILE':
      answerArea = `<div class="choices two">
        <button class="choice" data-val="y"><span class="key">Y</span>Compiles</button>
        <button class="choice" data-val="n"><span class="key">N</span>Does not compile</button></div>`;
      break;
    case 'CHOICE':
      answerArea = `<div class="choices">${card.options.map((o, i) =>
        `<button class="choice" data-val="${i}"><span class="key">${String.fromCharCode(97 + i)}</span><code>${escapeHtml(o)}</code></button>`).join('')}</div>`;
      break;
    case 'PARSONS':
      run.pool = shuffle(card.parsonsLines.map((text, i) => ({ text, i })));
      run.placed = [];
      answerArea = `<div class="parsons"><div class="p-target" aria-label="Your program"><span class="p-empty">Tap the lines below in the right order</span></div>
        <div class="p-pool"></div></div>`;
      break;
    case 'WRITE':
      answerArea = `<textarea class="editor" spellcheck="false" autocapitalize="off" autocorrect="off" placeholder="// write your code here…"></textarea>
        <p class="hint-line">On the phone? Write it on paper, then compare.</p>`;
      break;
    case 'BUG':
      if (!card.bugLines.length) answerArea = '<p class="hint-line">Find it, then compare with the fix.</p>';
      break;
    default:
      break;
  }

  const mainLabel = card.type === 'THEORY' ? 'Got it' : card.type === 'WRITE' ? 'Compare' : 'Check';
  const ready = card.type === 'THEORY' || card.type === 'WRITE' || (card.type === 'BUG' && !card.bugLines.length);

  app.innerHTML = `<div class="screen study">
    <header class="s-top">
      <button class="icon-btn" data-act="quit" aria-label="Finish">✕</button>
      <div class="s-bar"><div class="s-fill" style="width:${progress * 100}%"></div></div>
      <span class="s-count">${run.index + 1}/${run.queue.length}</span>
    </header>
    <main class="card enter">
      <div class="chips"><span class="chip mod">M${card.module} · ${escapeHtml(card.moduleTitle)}</span>
        <span class="chip type">${TYPE_LABEL[card.type]}</span>${boxChip}</div>
      <h2>${escapeHtml(card.title)}</h2>
      <div class="prompt">${card.type === 'THEORY' ? richText(card.prompt) : `<p>${escapeHtml(card.prompt)}</p>`}</div>
      ${code}
      <div class="answer">${answerArea}</div>
      <div class="hints"></div>
    </main>
    <footer class="s-actions">
      ${card.hints.length ? `<button class="ghost" data-act="hint">💡 Hint <small>${card.hints.length}</small></button>` : '<span></span>'}
      ${card.type === 'THEORY' ? '<button class="ghost" data-act="later">Later</button>' : ''}
      <button class="primary" data-act="check" ${ready ? '' : 'disabled'}>${mainLabel}</button>
    </footer>
    <div class="sheet" aria-live="polite"></div>
  </div>`;

  requestAnimationFrame(() => { const f = $('.s-fill'); if (f) f.style.width = `${progress * 100}%`; });
  bindCard(card);
}

function bindCard(card) {
  const checkBtn = $('[data-act="check"]');
  const setAnswer = value => { run.answer = value; checkBtn.disabled = value == null || value === ''; };

  $('[data-act="quit"]').addEventListener('click', () => finishSession());
  $('[data-act="hint"]')?.addEventListener('click', e => {
    if (run.hintsUsed >= card.hints.length) return;
    const text = card.hints[run.hintsUsed];
    run.hintsUsed++;
    sound.hint();
    $('.hints').insertAdjacentHTML('beforeend', `<div class="hint pop"><b>Hint ${run.hintsUsed}</b>${escapeHtml(text)}</div>`);
    const left = card.hints.length - run.hintsUsed;
    e.currentTarget.innerHTML = left ? `💡 Hint <small>${left}</small>` : '💡 No more hints';
    if (!left) e.currentTarget.disabled = true;
  });
  $('[data-act="later"]')?.addEventListener('click', () => submit(card, false));

  if (card.type === 'OUTPUT') {
    const input = $('.out-input');
    input.addEventListener('input', () => setAnswer(input.value.trim()));
    input.addEventListener('keydown', e => { if (e.key === 'Enter' && !checkBtn.disabled) checkBtn.click(); });
    setTimeout(() => input.focus({ preventScroll: true }), 300);
  }
  if (card.type === 'COMPILE' || card.type === 'CHOICE') {
    $$('.choice').forEach(btn => btn.addEventListener('click', () => {
      $$('.choice').forEach(b => b.classList.remove('selected'));
      btn.classList.add('selected');
      sound.select();
      setAnswer(card.type === 'CHOICE' ? +btn.dataset.val : btn.dataset.val);
    }));
  }
  if (card.type === 'BUG' && card.bugLines.length) {
    $$('.code-row.tappable').forEach(row => row.addEventListener('click', () => {
      $$('.code-row.tappable').forEach(r => r.classList.remove('selected'));
      row.classList.add('selected');
      sound.select();
      setAnswer(+row.dataset.line);
    }));
  }
  if (card.type === 'PARSONS') drawParsons(setAnswer);

  checkBtn.addEventListener('click', () => {
    if (card.type === 'THEORY') submit(card, true);
    else if (card.type === 'WRITE' || (card.type === 'BUG' && !card.bugLines.length)) showSelfCheck(card);
    else submit(card, E.check(card, run.answer));
  });
}

function drawParsons(setAnswer) {
  const target = $('.p-target'), pool = $('.p-pool');
  const line = (item, where, idx) => `<button class="p-line" data-where="${where}" data-idx="${idx}">${highlight(where === 'placed' ? item.text : item.text.trim())}</button>`;
  target.innerHTML = run.placed.length
    ? run.placed.map((it, i) => line(it, 'placed', i)).join('')
    : '<span class="p-empty">Tap the lines below in the right order</span>';
  pool.innerHTML = run.pool.map((it, i) => line(it, 'pool', i)).join('');
  $$('.p-line').forEach(b => b.addEventListener('click', () => {
    sound.tap();
    const idx = +b.dataset.idx;
    if (b.dataset.where === 'pool') run.placed.push(run.pool.splice(idx, 1)[0]);
    else run.pool.push(run.placed.splice(idx, 1)[0]);
    drawParsons(setAnswer);
  }));
  setAnswer(run.pool.length === 0 ? run.placed.map(it => it.text) : null);
}

/** Write / find-the-bug without line numbers: show the solution, you decide honestly. */
function showSelfCheck(card) {
  lockCard();
  const codeToShow = card.type === 'WRITE' ? card.solution : card.fix;
  const checklist = card.checks.length
    ? `<ul class="checklist">${card.checks.map(c => `<li>${escapeHtml(c)}</li>`).join('')}</ul>` : '';
  openSheet('neutral', `<div class="sheet-head"><span class="badge">⇄</span><b>Compare with your code</b></div>
    <div class="sheet-body">${codeToShow ? codeBlock(codeToShow, { extraClass: 'small' }) : ''}${checklist}
      ${card.explain ? `<div class="why"><b>Why</b>${escapeHtml(card.explain)}</div>` : ''}</div>
    <div class="row-buttons"><button class="ghost" data-act="no">Not yet</button><button class="primary" data-act="yes">I got it ✓</button></div>`);
  $('[data-act="yes"]').addEventListener('click', () => submit(card, true, { skipSheetReveal: true }));
  $('[data-act="no"]').addEventListener('click', () => submit(card, false, { skipSheetReveal: true }));
}

function lockCard() {
  $$('.choice, .code-row.tappable, .p-line, .out-input, .editor, [data-act="hint"], [data-act="check"], [data-act="later"]')
    .forEach(el => { el.disabled = true; });
}

function submit(card, ok, { skipSheetReveal = false } = {}) {
  lockCard();
  const move = E.grade(state, card, ok, run.session);
  const gained = E.xpFor(card, ok, run.hintsUsed);
  if (gained) addXp(state, gained);
  run.xp += gained;
  if (card.type !== 'THEORY') { run.answered++; if (ok) run.right++; }

  let extra = '';
  if (!ok && card.type !== 'THEORY') {
    const linked = E.sendLinkedBack(course, state, card, run.session);
    if (linked) extra += `<p class="linked">↺ The older topic “${escapeHtml(linked.title)}” goes back to box 1.</p>`;
    // Duolingo-style: the mistake comes back at the end, and a different task on the same idea comes soon.
    if (!run.retried.has(card.id)) {
      run.retried.add(card.id);
      run.queue.push(card);
      const sib = E.findSibling(course, state, card, run.used);
      if (sib) {
        run.used.add(sib.id);
        run.queue.splice(run.index + 2, 0, sib);
        extra += '<p class="linked">↻ You will get another task on this idea in a moment.</p>';
      }
    }
  }
  save();

  // visual feedback on the card
  if (card.type === 'CHOICE' || card.type === 'COMPILE') {
    const right = card.type === 'CHOICE' ? String(card.correctIndex) : (card.compilesBool ? 'y' : 'n');
    $$('.choice').forEach(b => {
      if (b.dataset.val === right) b.classList.add('right');
      else if (b.classList.contains('selected')) b.classList.add('wrong');
    });
  }
  if (card.type === 'BUG' && card.bugLines.length) {
    $$('.code-row.tappable').forEach(r => {
      if (card.bugLines.includes(+r.dataset.line)) r.classList.add('right');
      else if (r.classList.contains('selected')) r.classList.add('wrong');
    });
  }
  if (card.type === 'OUTPUT') $('.out-input').classList.add(ok ? 'right' : 'wrong');

  if (card.type === 'THEORY') { sound.tap(); next(); return; }

  if (ok) { sound.correct(); buzz(15); } else { sound.wrong(); buzz([30, 40, 30]); }
  const when = move.to <= 1 ? 'comes back next session' : `back in ${E.interval(move.to)} sessions`;
  const moveLine = `<p class="move">${move.from === 0 ? 'new' : 'box ' + move.from} → <b>box ${move.to}</b> <span class="dots">${dots(move.to)}</span> · ${when}</p>`;

  let reveal = '';
  if (!skipSheetReveal) {
    if (!ok) reveal += `<p class="solution">${solutionText(card)}</p>`;
    if (card.type === 'BUG' && card.fix) reveal += `<p class="label">The fix</p>${codeBlock(card.fix, { extraClass: 'small' })}`;
    if (card.type === 'PARSONS' && !ok) reveal += codeBlock(card.parsonsLines.join('\n'), { extraClass: 'small' });
    if (card.explain) reveal += `<div class="why"><b>Why</b>${escapeHtml(card.explain)}</div>`;
  }
  const head = ok
    ? `<span class="badge">✓</span><b>${pick(['Correct!', 'Nice!', 'Exactly.', 'Clean.'])}</b>${gained ? `<span class="xp">+${gained} XP</span>` : ''}`
    : `<span class="badge">✕</span><b>Not quite</b>`;
  openSheet(ok ? 'ok' : 'bad', `<div class="sheet-head">${head}</div>
    <div class="sheet-body">${reveal}${moveLine}${extra}</div>
    <button class="primary wide" data-act="next">Continue</button>`);
  $('[data-act="next"]').addEventListener('click', () => { sound.tap(); next(); });
}

const pick = list => list[Math.floor(Math.random() * list.length)];

function solutionText(card) {
  switch (card.type) {
    case 'OUTPUT': return `It prints: <code>${escapeHtml(card.answer)}</code>`;
    case 'COMPILE': return card.compilesBool ? 'It compiles.' : 'It does not compile.';
    case 'CHOICE': return `Right answer: <code>${escapeHtml(card.options[card.correctIndex])}</code>`;
    case 'BUG': return `The bug is on line ${card.bugLines.join(' / ')}.`;
    case 'PARSONS': return 'The right order:';
    default: return '';
  }
}

function openSheet(kind, html) {
  const sheet = $('.sheet');
  sheet.className = `sheet ${kind}`;
  sheet.innerHTML = html;
  requestAnimationFrame(() => sheet.classList.add('open'));
  setTimeout(() => sheet.querySelector('.primary')?.focus({ preventScroll: true }), 250);
}

function next() {
  run.index++;
  if (run.index >= run.queue.length) finishSession();
  else renderCard();
}

// ── End of session ────────────────────────────────────────

function finishSession() {
  if (!run) { renderHome(); return; }
  const r = run;
  const grew = r.answered > 0 ? touchStreak(state) : false;
  const newlyMastered = course.filter(m => E.mastery(m, state) >= E.UNLOCK && !r.masteredBefore.includes(m.number));
  newlyMastered.forEach(m => { if (!state.badges.includes(m.number)) state.badges.push(m.number); });
  const lvl = E.levelFor(state.xp);
  save();

  const acc = r.answered ? r.right / r.answered : 0;
  const levelUp = lvl.index > r.levelBefore;
  const badges = newlyMastered.map(m => `<div class="badge-pop">🏅 <b>${escapeHtml(m.title)}</b> mastered</div>`).join('');

  app.innerHTML = `<div class="screen summary">
    <canvas class="confetti"></canvas>
    <p class="eyebrow">session ${r.session} complete</p>
    <div class="big-xp">+<span data-count="${r.xp}">0</span> XP</div>
    <div class="summary-grid">
      <div class="tile">${ring(acc, 72, 7)}<b>${Math.round(acc * 100)}%</b><small>${r.right} of ${r.answered} right</small></div>
      <div class="tile"><span class="flame big ${grew ? 'grow' : ''}">🔥</span><b>${currentStreak(state)}</b><small>day streak</small></div>
      <div class="tile"><span class="lvl-name">${lvl.name}</span><div class="lvl-bar wide"><div style="width:${Math.round(lvl.progress * 100)}%"></div></div>
        <small>${lvl.next ? `${lvl.next.xp - state.xp} XP to ${lvl.next.name}` : 'top level'}</small></div>
    </div>
    ${levelUp ? `<div class="badge-pop level">⬆ Level up: <b>${lvl.name}</b></div>` : ''}
    ${badges}
    <p class="muted center">${r.answered && r.right < r.answered ? 'Mistakes are not failures here: those cards simply come back sooner.' : 'Every card you answered moved up a box.'}</p>
    <button class="primary big" data-act="home">Continue</button>
  </div>`;
  run = null;

  if (levelUp) sound.levelup(); else sound.complete();
  buzz([20, 60, 20]);
  countUp($('[data-count]'));
  if (acc >= 0.8 || newlyMastered.length || levelUp) confetti($('.confetti'));
  $('[data-act="home"]').addEventListener('click', () => { sound.tap(); renderHome(); });
}

function countUp(el) {
  const target = +el.dataset.count, start = performance.now();
  const step = t => {
    const k = Math.min(1, (t - start) / 900);
    el.textContent = Math.round(target * (1 - Math.pow(1 - k, 3)));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function confetti(canvas) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const ctx = canvas.getContext('2d');
  const W = canvas.width = canvas.offsetWidth * devicePixelRatio;
  const H = canvas.height = canvas.offsetHeight * devicePixelRatio;
  const colors = ['#0ABAB5', '#A6E22E', '#7FE0DC', '#E0E8E6'];
  const parts = Array.from({ length: 90 }, () => ({
    x: W / 2, y: H * 0.3, vx: (Math.random() - 0.5) * 18 * devicePixelRatio, vy: (-Math.random() * 16 - 4) * devicePixelRatio,
    s: (3 + Math.random() * 4) * devicePixelRatio, c: colors[Math.floor(Math.random() * colors.length)], r: Math.random() * 6,
  }));
  const start = performance.now();
  const frame = t => {
    ctx.clearRect(0, 0, W, H);
    parts.forEach(p => {
      p.vy += 0.5 * devicePixelRatio; p.x += p.vx; p.y += p.vy; p.vx *= 0.98; p.r += 0.2;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c;
      ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); ctx.restore();
    });
    if (t - start < 1800) requestAnimationFrame(frame); else ctx.clearRect(0, 0, W, H);
  };
  requestAnimationFrame(frame);
}

// ── Memory & settings ─────────────────────────────────────

function renderMemory() {
  const cards = E.allCards(course);
  const progress = cards.map(c => ({ c, p: E.progressOf(state, c.id) }));
  const seen = progress.filter(x => x.p.box > 0).length;
  const notes = ['', 'trouble zone', 'warming up', 'getting there', 'almost yours', 'mastered'];
  const boxes = [1, 2, 3, 4, 5].map(b => {
    const n = progress.filter(x => x.p.box === b).length;
    return `<div class="box-row"><span>box ${b}</span><div class="bar"><div style="width:${seen ? (n / seen) * 100 : 0}%"></div></div><b>${n}</b><small>${notes[b]}</small></div>`;
  }).join('');
  let right = 0, all = 0;
  progress.forEach(({ c, p }) => { if (c.type !== 'THEORY') { right += p.correct; all += p.correct + p.wrong; } });
  const hardest = progress.filter(x => x.p.wrong > 0).sort((a, b) => b.p.wrong - a.p.wrong).slice(0, 5)
    .map(({ c, p }) => `<li><span class="wrong-n">✕ ${p.wrong}</span>${escapeHtml(c.title)}<small>M${c.module}</small></li>`).join('');

  app.innerHTML = `<div class="screen memory">
    <header class="sub-head plain"><span>My memory</span></header>
    <div class="card static"><h3>Leitner boxes</h3>${boxes}<p class="muted">${cards.length - seen} cards you have not met yet</p></div>
    <div class="card static acc">${ring(all ? right / all : 0, 72, 7)}<div><b>${all ? Math.round((right / all) * 100) : 0}% accuracy</b><small>${right} right of ${all} answers</small></div></div>
    <div class="card static"><h3>Hardest cards</h3>${hardest ? `<ul class="hard">${hardest}</ul>` : '<p class="muted">No mistakes yet.</p>'}</div>
    ${nav('memory')}
  </div>`;
  bindNav();
}

function renderSettings() {
  const s = state.settings;
  const toggle = (key, label, note) => `<label class="toggle"><span><b>${label}</b><small>${note}</small></span>
    <input type="checkbox" data-set="${key}" ${s[key] ? 'checked' : ''}><i></i></label>`;
  app.innerHTML = `<div class="screen settings">
    <header class="sub-head plain"><span>Settings</span></header>
    <div class="card static">
      ${toggle('sound', 'Sound', 'Soft tones for right and wrong answers')}
      ${toggle('vibration', 'Vibration', 'On Android phones')}
      <label class="select"><span><b>Daily goal</b><small>XP per day</small></span>
        <select data-goal>${[30, 50, 100, 150].map(g => `<option ${g === s.dailyGoal ? 'selected' : ''}>${g}</option>`).join('')}</select></label>
    </div>
    <div class="card static">
      <h3>Install on your phone</h3>
      <p class="muted">iPhone: open in Safari → Share → Add to Home Screen.<br>Android: Chrome menu → Install app.</p>
    </div>
    <div class="card static">
      <h3>About</h3>
      <p class="muted">Recall v0.2. A Java trainer I made for myself, built with AI as my teacher. Your progress stays only on this device.</p>
      <button class="ghost danger" data-act="reset">Reset all progress</button>
    </div>
    ${nav('settings')}
  </div>`;
  $$('[data-set]').forEach(i => i.addEventListener('change', () => {
    s[i.dataset.set] = i.checked;
    setSound(s.sound);
    save();
    sound.tap();
  }));
  $('[data-goal]').addEventListener('change', e => { s.dailyGoal = +e.target.value; save(); });
  $('[data-act="reset"]').addEventListener('click', () => {
    if (confirm('Delete all progress on this device? This cannot be undone.')) { state = resetState(); renderHome(); }
  });
  bindNav();
}

// ── Keyboard shortcuts (laptop) ───────────────────────────

document.addEventListener('keydown', e => {
  if (!run || e.target.matches('textarea, input')) return;
  const sheetBtn = $('.sheet.open [data-act="next"]');
  if (e.key === 'Enter') {
    if (sheetBtn) { e.preventDefault(); sheetBtn.click(); return; }
    const btn = $('[data-act="check"]');
    if (btn && !btn.disabled) { e.preventDefault(); btn.click(); }
  }
  const letters = { y: 0, n: 1, a: 0, b: 1, c: 2, d: 3 };
  if (e.key in letters) $$('.choice')[letters[e.key]]?.click();
});

// ── Start ─────────────────────────────────────────────────

async function init() {
  setSound(state.settings.sound);
  try {
    course = await loadCourse();
    renderHome();
  } catch (err) {
    app.innerHTML = `<div class="screen"><p class="muted">Could not load the course. ${escapeHtml(String(err))}</p></div>`;
  }
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => { /* offline mode is optional */ });
  }
}

init();
