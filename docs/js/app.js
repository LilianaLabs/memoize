// Memoize: an IDE-style Java trainer. Project tree = course, files = tasks, Run console = feedback.
import { loadCourse } from './content.js';
import * as E from './engine.js';
import { loadState, saveState, resetState, addXp, touchStreak, currentStreak, dailyXp, saveBackup, readBackup, daysSinceBackup, askToKeepData, makeSyncLink, readSyncLink, inAppBrowser, storageWorks } from './store.js';
import { sound, setSound } from './sound.js';
import { highlight, escapeHtml } from './highlight.js';

const app = document.getElementById('app');
let course = [];
let state = loadState();
let run = null;                         // the current session
let view = { kind: 'welcome' };         // what the editor shows
let tabs = [{ key: 'welcome', label: 'Welcome.md', icon: 'md' }];
let consoleLines = [];
const expanded = new Set();
let treeOpen = false;

const TYPE_LABEL = {
  THEORY: 'Theory', OUTPUT: 'Trace the output', COMPILE: 'Will it compile?', CHOICE: 'Choose',
  BUG: 'Find the bug', PARSONS: 'Build the code', WRITE: 'Write it',
};
const PKG = {}; // module number → package name, filled from the course files

// ── helpers ───────────────────────────────────────────────

const $ = (s, r = app) => r.querySelector(s);
const $$ = (s, r = app) => [...r.querySelectorAll(s)];
const save = () => saveState(state);
const buzz = ms => { if (state.settings.vibration && navigator.vibrate) navigator.vibrate(ms); };
const pkgName = n => PKG[n] || `module${n}`;
const fileName = card => card.type === 'THEORY' ? 'README.md'
  : card.title.replace(/\(.*?\)/g, '').replace(/[^A-Za-z0-9 ]/g, ' ').trim().split(/\s+/)
    .map(w => w[0].toUpperCase() + w.slice(1)).join('') + '.java';
const dots = box => `<span class="dots">${Array.from({ length: E.MAX_BOX }, (_, i) => `<i class="${i < box ? 'on' : ''}"></i>`).join('')}</span>`;

function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

function ring(fraction, size = 22, stroke = 3) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, off = c * (1 - Math.max(0, Math.min(1, fraction)));
  return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="ring-bg" stroke-width="${stroke}"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="ring-fg" stroke-width="${stroke}" stroke-dasharray="${c}" stroke-dashoffset="${off}" transform="rotate(-90 ${size / 2} ${size / 2})"/></svg>`;
}

function wrapText(text, width) {
  const out = [];
  let cur = '';
  for (const w of text.split(/\s+/)) {
    if (cur && (cur + ' ' + w).length > width) { out.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w;
  }
  if (cur) out.push(cur);
  return out;
}

/** Theory text as a README: paragraphs, code, Trap / Pro tip callouts, Russian summary. */
function readme(text) {
  const blocks = [];
  let code = [];
  const flush = () => {
    if (code.length) blocks.push(`<pre class="md-code">${code.map(l => highlight(l) || ' ').join('\n')}</pre>`);
    code = [];
  };
  for (const raw of text.split('\n')) {
    if (raw.startsWith('    ')) { code.push(raw.slice(4)); continue; }
    flush();
    const line = raw.trim();
    if (!line) continue;
    const safe = escapeHtml(line);
    if (line.startsWith('Trap:')) blocks.push(`<div class="md-callout trap"><b>⚠ Trap</b>${safe.slice(5)}</div>`);
    else if (line.startsWith('Pro tip:')) blocks.push(`<div class="md-callout tip"><b>💡 Pro tip</b>${safe.slice(8)}</div>`);
    else if (line.startsWith('RU:')) blocks.push(`<p class="md-ru">${safe.slice(3).trim()}</p>`);
    else blocks.push(`<p>${safe}</p>`);
  }
  flush();
  return blocks.join('');
}

// ── console ───────────────────────────────────────────────

function log(html, cls = '', delay = 0) {
  const add = () => {
    consoleLines.push({ html, cls });
    const box = $('.console');
    if (box) {
      box.insertAdjacentHTML('beforeend', `<div class="cl ${cls} fresh">${html}</div>`);
      box.scrollTop = box.scrollHeight;
    }
  };
  if (delay) setTimeout(add, delay); else add();
}
const clearConsole = () => { consoleLines = []; const b = $('.console'); if (b) b.innerHTML = ''; };

// ── shell ─────────────────────────────────────────────────

function render() {
  const lvl = E.levelFor(state.xp);
  const goal = state.settings.dailyGoal, day = dailyXp(state), streak = currentStreak(state);
  const card = view.kind === 'task' ? run.queue[run.index] : null;
  const primary = primaryAction();

  app.innerHTML = `<div class="ide view-${view.kind} ${treeOpen ? 'tree-open' : ''}">
    <header class="titlebar">
      <button class="tb-btn menu" data-act="tree" aria-label="Project">☰</button>
      <span class="lights"><i></i><i></i><i></i></span>
      <button class="project" data-act="home"><span class="badge">M</span>memoize</button>
      <span class="branch">⎇ main</span>
      <span class="spacer"></span>
      <span class="chip streak ${streak ? 'lit' : ''}" title="Day streak">🔥 <b>${streak}</b></span>
      <span class="chip goal" title="Daily goal">${ring(day / goal)}<b>${Math.min(day, goal)}</b>/${goal}</span>
      <span class="chip level hide-sm" title="${state.xp} XP"><span class="lvl">${lvl.name}</span><span class="lvl-bar"><i style="width:${Math.round(lvl.progress * 100)}%"></i></span><b class="xp-count">${state.xp}</b> XP</span>
      <button class="run-btn" data-act="primary" ${primary.disabled ? 'disabled' : ''}>${primary.label}</button>
    </header>
    <div class="body">
      <aside class="tree">${treeHtml()}</aside>
      <div class="scrim" data-act="tree"></div>
      <section class="center">
        <nav class="tabs">${tabs.map(t => `<button class="tab ${t.key === activeKey() ? 'active' : ''}" data-tab="${t.key}"><span class="fi ${t.icon}">${t.icon === 'md' ? '≡' : t.icon === 'cfg' ? '⚙' : 'J'}</span>${escapeHtml(t.label)}${t.key !== 'welcome' ? '<span class="x" data-close="' + t.key + '">✕</span>' : ''}</button>`).join('')}</nav>
        <div class="editor">${mainHtml()}</div>
        <div class="dock">${dockHtml()}</div>
        <section class="tool">
          <div class="tool-head"><span class="tool-tab">▶ Run</span>${card ? `<span class="tool-file">${escapeHtml(fileName(card))}</span>` : ''}<span class="spacer"></span>
            ${card && card.hints.length ? `<button class="tool-btn" data-act="hint" ${hintsLeft() ? '' : 'disabled'}>💡 Hint${hintsLeft() ? ` <small>${hintsLeft()}</small>` : ''}</button>` : ''}
            ${card && card.explain && run.phase === 'done' ? '<button class="tool-btn" data-act="why">❓ Why</button>' : ''}
            ${card && card.type !== 'THEORY' ? '<button class="tool-btn hide-sm" data-act="theory">📖 Theory</button>' : ''}
          </div>
          <div class="console">${consoleLines.map(l => `<div class="cl ${l.cls}">${l.html}</div>`).join('')}</div>
        </section>
      </section>
    </div>
    <footer class="status">${statusHtml(card)}</footer>
  </div>`;
  bind();
  const c = $('.console'); if (c) c.scrollTop = c.scrollHeight;
  syncHistory();
}

// ── Back: the phone's swipe-back and the browser's Back button return to the previous screen ──

let restoring = false;
const screenKey = () => view.kind === 'theory' ? `theory${view.card.module}` : activeKey();

function syncHistory() {
  if (restoring) return;
  const key = screenKey();
  if (history.state && history.state.screen === key) return;
  if (!history.state) history.replaceState({ screen: key }, ''); else history.pushState({ screen: key }, '');
}

window.addEventListener('popstate', e => {
  const key = (e.state && e.state.screen) || 'welcome';
  restoring = true;
  treeOpen = false;
  if (key.startsWith('mod')) showModule(+key.slice(3));
  else if (key.startsWith('theory')) showReadme(+key.slice(6));
  else if (key === 'task' && run) { view = { kind: 'task' }; render(); }
  else if (key === 'memory' || key === 'settings') act(key);
  else showWelcome();
  restoring = false;
  history.replaceState({ screen: screenKey() }, '');
});

function activeKey() {
  if (view.kind === 'task') return 'task';
  if (view.kind === 'module') return `mod${view.number}`;
  return view.kind;
}

function openTab(key, label, icon) {
  if (!tabs.find(t => t.key === key)) tabs.push({ key, label, icon });
  else Object.assign(tabs.find(t => t.key === key), { label, icon });
  if (tabs.length > 5) tabs.splice(1, 1);
}

function treeHtml() {
  const mods = course.map(mod => {
    const m = E.mastery(mod, state);
    const open = expanded.has(mod.number) || (view.kind === 'task' && run.queue[run.index].module === mod.number) || (view.kind === 'module' && view.number === mod.number);
    const files = open ? mod.cards.map(c => {
      const p = E.progressOf(state, c.id);
      const cur = view.kind === 'task' && run.queue[run.index].id === c.id;
      const st = p.box === 0 ? '' : p.box === 1 ? 'wrong' : 'done';
      return `<button class="node file ${st} ${cur ? 'active' : ''}" data-card="${c.id}"><span class="fi ${c.type === 'THEORY' ? 'md' : 'java'}">${c.type === 'THEORY' ? '≡' : 'J'}</span><span class="nm">${escapeHtml(fileName(c))}</span>${p.box ? dots(p.box) : '<small>new</small>'}</button>`;
    }).join('') : '';
    return `<button class="node pkg ${view.kind === 'module' && view.number === mod.number ? 'active' : ''}" data-module="${mod.number}">
      <span class="arrow">${open ? '▾' : '▸'}</span><span class="pk">▣</span><span class="nm">${pkgName(mod.number)}</span>
      <small class="${m >= E.UNLOCK ? 'ok' : ''}">${m >= E.UNLOCK ? '✓' : Math.round(m * 100) + '%'}</small></button>${files}`;
  }).join('');
  return `<h4>Project</h4>
    <button class="node root" data-act="home"><span class="arrow">▾</span><span class="pk">📁</span><span class="nm">src</span></button>
    ${mods}
    <div class="node soon"><span class="arrow">▸</span><span class="pk">▣</span><span class="nm">thinking</span><small>soon</small></div>
    <h4>Tools</h4>
    <button class="node" data-act="memory"><span class="arrow"></span><span class="pk">◎</span><span class="nm">Memory.md</span></button>
    <button class="node" data-act="settings"><span class="arrow"></span><span class="pk">⚙</span><span class="nm">settings.json</span></button>`;
}

function statusHtml(card) {
  const streak = currentStreak(state);
  if (card) {
    const p = E.progressOf(state, card.id);
    const pct = run.index / run.queue.length;
    return `<span class="path">${pkgName(card.module)} / <b>${escapeHtml(fileName(card))}</b></span>
      ${p.box ? dots(p.box) : '<span class="new">new</span>'}
      <span class="spacer"></span>
      <span class="sess"><span class="sbar"><i style="width:${pct * 100}%"></i></span>${run.index + 1}/${run.queue.length}</span>
      <span class="hide-sm">🔥 ${streak}</span><span class="hide-sm">${state.xp} XP</span><span class="hide-sm">Java 25</span>`;
  }
  return `<span class="path">memoize / <b>${view.kind === 'welcome' ? 'Welcome.md' : view.kind}</b></span><span class="spacer"></span>
    <span class="hide-sm">UTF-8</span><span>Java 25</span>`;
}

// ── views ─────────────────────────────────────────────────

function mainHtml() {
  switch (view.kind) {
    case 'welcome': return welcomeHtml();
    case 'module': return moduleHtml(view.number);
    case 'task': return taskHtml();
    case 'report': return view.html;
    case 'memory': return memoryHtml();
    case 'settings': return settingsHtml();
    case 'theory': return `<article class="page">${readme(view.card.prompt)}</article>`;
    default: return '';
  }
}

// Hand-drawn style decorations (inline SVG, no images to download)
const scribble = (cls = '') => `<svg class="scribble ${cls}" viewBox="0 0 120 70" aria-hidden="true"><path d="M6 52 C 26 10, 58 6, 66 30 C 72 48, 50 56, 46 40 C 42 24, 74 14, 104 22"/><path d="M92 12 L106 22 L92 32"/></svg>`;
const sticker = text => `<svg class="sticker" viewBox="0 0 120 120" aria-hidden="true"><defs><path id="st-c" d="M60,60 m-45,0 a45,45 0 1,1 90,0 a45,45 0 1,1 -90,0"/></defs><circle cx="60" cy="60" r="58" class="st-bg"/><g class="st-spin"><text class="st-text"><textPath href="#st-c" textLength="280" lengthAdjust="spacingAndGlyphs">${text}</textPath></text></g><path class="st-mark" d="M42 66 C 50 46, 70 44, 76 58 M70 48 L78 58 L66 62"/></svg>`;

/** A loud note when progress is likely to vanish: an app's mini browser or blocked storage. */
function storageWarning() {
  const app = inAppBrowser();
  if (!storageWorks()) {
    return `<div class="save-warn"><b>⚠ Progress can't be saved here</b><p>This browser blocks storage (private mode?). Open Memoize in a normal Safari or Chrome tab, then add it to your Home Screen.</p></div>`;
  }
  if (app) {
    return `<div class="save-warn"><b>⚠ You're inside ${app}</b><p>Its mini browser can forget your progress when you close it. Tap <b>•••</b> → <b>Open in browser</b>, then Share → <b>Add to Home Screen</b>.</p>
      <button class="ghost-btn" data-act="copyurl">Copy link</button></div>`;
  }
  return '';
}

function welcomeHtml() {
  const waiting = E.countWaiting(course, state, state.session + 1);
  const lvl = E.levelFor(state.xp);
  const day = dailyXp(state), goal = state.settings.dailyGoal;
  const hard = E.allCards(course).map(c => ({ c, p: E.progressOf(state, c.id) })).filter(x => x.p.wrong > 0)
    .sort((a, b) => b.p.wrong - a.p.wrong).slice(0, 4);
  const mods = course.map(mod => {
    const m = E.mastery(mod, state);
    const done = m >= E.UNLOCK;
    return `<button class="mod-tile ${done ? 'done' : m > 0 ? 'active' : ''}" data-module="${mod.number}">
      <span class="mt-top"><span class="mt-pkg">${pkgName(mod.number)}</span><span class="mt-num">${String(mod.number).padStart(2, '0')}</span></span>
      <span class="mt-title">${escapeHtml(mod.title)}</span>
      <span class="mt-bottom"><span class="bar"><i style="width:${m * 100}%"></i></span><b>${done ? '✓' : Math.round(m * 100) + '%'}</b></span>
    </button>`;
  }).join('');
  return `<article class="page welcome">
    ${storageWarning()}
    <section class="hero">
      <div class="hero-pills"><span class="pill">v0.5</span><span class="pill">java core</span><span class="pill solid">spaced repetition</span></div>
      <h1 class="mega">MEMOIZE<span class="cursor">_</span></h1>
      <p class="hero-sub">java you <em>won't</em> forget</p>
      <div class="hero-cta">
        <button class="big-run" data-act="start" ${waiting ? '' : 'disabled'}>▶ ${waiting ? 'Run session' : 'All caught up'}</button>
        ${scribble()}
        <span class="cta-note">${waiting ? `<b>${waiting}</b> files waiting<br>about ${Math.max(1, Math.round(waiting * 0.6))} min` : 'cards come back<br>on their own schedule'}</span>
      </div>
      ${sticker('JAVA YOU WON&#39;T FORGET • JAVA YOU WON&#39;T FORGET • ')}
    </section>
    <section class="bento">
      <div class="tile t-ink"><span class="k">streak</span><b class="huge">${currentStreak(state)}</b><small>🔥 days in a row</small></div>
      <div class="tile t-paper"><span class="k">today</span><b class="huge">${day}<small>/${goal}</small></b><span class="bar dark"><i style="width:${Math.min(1, day / goal) * 100}%"></i></span><small>XP daily goal</small></div>
      <div class="tile t-cobalt"><span class="k">level</span><b class="huge lvl">${lvl.name}</b><span class="bar"><i style="width:${lvl.progress * 100}%"></i></span><small>${lvl.next ? `${lvl.next.xp - state.xp} XP to ${lvl.next.name}` : 'top level'}</small></div>
    </section>
    <section class="how">
      <div class="how-item"><b class="how-k auto">✔ auto-checked</b><p>Trace the output, does it compile, choose, find the bug, build the code: Memoize checks your answer.</p></div>
      <div class="how-item"><b class="how-k self">✋ self-check</b><p>Write the code: you compare it with a model solution and a checklist, so be honest with yourself. Automatic tests are on the roadmap.</p></div>
      <div class="how-item"><b class="how-k lang">EN + RU</b><p>Code and interface in English, explanations in Russian: Java and tech English at the same time.</p></div>
    </section>
    <h2 class="sec">src/ <small>${course.length} packages</small></h2>
    <div class="mod-grid">${mods}</div>
    ${hard.length ? `<h2 class="sec">known bugs <small>your hardest files</small></h2><ul class="bugs">${hard.map(({ c, p }) => `<li><span class="err">✘ ${p.wrong}</span> ${pkgName(c.module)}/${escapeHtml(fileName(c))}</li>`).join('')}</ul>` : ''}
    <p class="kbd"><kbd>Enter</kbd> run / next · <kbd>1</kbd>–<kbd>4</kbd> choose · <kbd>y</kbd>/<kbd>n</kbd> compiles · <kbd>?</kbd> hint</p>
  </article>`;
}

function moduleHtml(number) {
  const mod = course.find(m => m.number === number);
  const m = E.mastery(mod, state);
  const rows = mod.cards.map(c => {
    const p = E.progressOf(state, c.id);
    return `<li data-card="${c.id}" role="button" title="Open ${escapeHtml(fileName(c))}"><span class="fi ${c.type === 'THEORY' ? 'md' : 'java'}">${c.type === 'THEORY' ? '≡' : 'J'}</span><span class="nm">${escapeHtml(fileName(c))}</span><small>${TYPE_LABEL[c.type]}</small>${p.box ? dots(p.box) : '<small class="new">new</small>'}</li>`;
  }).join('');
  return `<article class="page">
    <p class="crumb">package ${pkgName(number)};</p>
    <h1>${escapeHtml(mod.title)}</h1>
    <p class="tagline">${escapeHtml(mod.subtitle)}</p>
    <div class="cta"><button class="big-run" data-act="practice">▶ Run ${pkgName(number)}</button>
      <button class="ghost-btn" data-act="readme">📖 Open README</button>
      <span>${Math.round(m * 100)}% mastered · 80% earns the ✓</span></div>
    <ul class="files">${rows}</ul>
  </article>`;
}

function taskHtml() {
  const card = run.queue[run.index];
  if (card.type === 'THEORY') {
    return `<article class="page"><p class="crumb">${pkgName(card.module)} / README.md</p><h1>${escapeHtml(card.title)}</h1>${readme(card.prompt)}</article>`;
  }
  let n = 0;
  const row = (html, cls = '', attrs = '') => `<div class="row ${cls}" ${attrs}><span class="gut">${++n}</span><span class="lc">${html}</span></div>`;
  let html = row('<span class="doc">/**</span>');
  html += row(`<span class="doc"> * Task: <b>${TYPE_LABEL[card.type]}</b> · ${escapeHtml(card.title)}</span>`);
  wrapText(card.prompt, window.innerWidth < 761 ? 34 : 58).forEach(l => { html += row(`<span class="doc"> * ${escapeHtml(l)}</span>`); });
  html += row('<span class="doc"> */</span>');

  const first = n + 1;
  if (card.code) {
    card.code.split('\n').forEach((line, i) => {
      const body = highlight(line.replace(/\t/g, '    ')) || ' ';
      if (card.type === 'BUG' && card.bugLines.length) {
        const st = run.bugPick === i + 1 ? 'picked' : '';
        const res = run.phase === 'done' ? (card.bugLines.includes(i + 1) ? 'right' : run.bugPick === i + 1 ? 'wrong' : '') : '';
        html += row(body, `tap ${st} ${res}`, `data-line="${i + 1}"`);
      } else html += row(body);
    });
  }
  if (card.type === 'OUTPUT') {
    html += row('');
    const cls = run.phase === 'done' ? (run.lastOk ? 'right' : 'wrong') : '';
    html += row(`<span class="t-com">// output: </span><input class="ans ${cls}" id="ans" value="${escapeHtml(run.answer || '')}" ${run.phase === 'done' ? 'disabled' : ''} autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go" placeholder="what does it print?">`, 'cur');
  }
  if (card.type === 'PARSONS') {
    html += row('<span class="t-com">// tap the lines below in the right order</span>');
    run.placed.forEach((it, i) => { html += row(highlight(it.text), `placed ${run.phase === 'done' ? (run.lastOk ? 'right' : 'wrong') : ''}`, `data-placed="${i}"`); });
    if (run.phase !== 'done') html += row('<span class="caret">▍</span>', 'cur');
  }
  if (card.type === 'WRITE') {
    return `<div class="code-view">${html}</div><textarea class="write" id="write" spellcheck="false" autocapitalize="off" autocorrect="off" placeholder="// write your code here…" ${run.phase === 'done' ? 'disabled' : ''}>${escapeHtml(run.written || '')}</textarea>`;
  }
  return `<div class="code-view" style="--first:${first}">${html}</div>`;
}

function dockHtml() {
  if (view.kind !== 'task') return '';
  const card = run.queue[run.index];
  if (run.phase === 'self') {
    return `<div class="dock-row"><span class="dock-label">Be honest with yourself:</span><button class="opt" data-act="no">✘ Not yet</button><button class="opt good" data-act="yes">✔ I got it</button></div>`;
  }
  if (run.phase === 'done') {
    // keep the options on screen after the answer: the right one green, your wrong pick red
    if (card.type === 'CHOICE' || card.type === 'COMPILE') {
      const right = card.type === 'CHOICE' ? card.correctIndex : (card.compilesBool ? 'y' : 'n');
      const opts = card.type === 'CHOICE'
        ? card.options.map((o, i) => [i, `<span class="key">${i + 1}</span><code>${escapeHtml(o)}</code>`])
        : [['y', '✔ Compiles'], ['n', '✘ Compile error']];
      const cls = v => (v === right ? 'right' : v === run.answer ? 'wrong' : 'faded');
      return `<div class="${card.type === 'CHOICE' ? 'dock-col' : 'dock-row'}">${opts.map(([v, html]) => `<div class="opt ${cls(v)}">${html}</div>`).join('')}</div>`;
    }
    return '';
  }
  switch (card.type) {
    case 'THEORY':
      return `<div class="dock-row"><button class="opt" data-act="later">Show again later</button><button class="opt good" data-act="primary">✔ Got it</button></div>`;
    case 'COMPILE':
      return `<div class="dock-row">${[['y', '✔ Compiles'], ['n', '✘ Compile error']].map(([v, l]) => `<button class="opt ${run.answer === v ? 'sel' : ''}" data-val="${v}">${l}</button>`).join('')}</div>`;
    case 'CHOICE':
      return `<div class="dock-col">${card.options.map((o, i) => `<button class="opt ${run.answer === i ? 'sel' : ''}" data-val="${i}"><span class="key">${i + 1}</span><code>${escapeHtml(o)}</code></button>`).join('')}</div>`;
    case 'PARSONS':
      return `<div class="dock-col pool">${run.pool.map((it, i) => `<button class="opt line" data-pool="${i}"><code>${highlight(it.text.trim())}</code></button>`).join('') || '<span class="dock-label">All lines placed. Press Run.</span>'}</div>`;
    case 'BUG':
      return card.bugLines.length ? '<div class="dock-row"><span class="dock-label">👆 Tap the line with the bug in the editor, then Run.</span></div>' : '';
    case 'WRITE':
      return '<div class="dock-row"><span class="dock-label">✋ Self-check task: write it, then press Run to compare with a model solution.</span></div>';
    default: return '';
  }
}

function memoryHtml() {
  const cards = E.allCards(course).map(c => ({ c, p: E.progressOf(state, c.id) }));
  const seen = cards.filter(x => x.p.box > 0).length;
  const notes = ['', 'trouble zone', 'warming up', 'getting there', 'almost yours', 'mastered'];
  let right = 0, all = 0;
  cards.forEach(({ c, p }) => { if (c.type !== 'THEORY') { right += p.correct; all += p.correct + p.wrong; } });
  const boxes = [1, 2, 3, 4, 5].map(b => {
    const k = cards.filter(x => x.p.box === b).length;
    return `<div class="box-row"><span>box ${b}</span><span class="bar"><i style="width:${seen ? k / seen * 100 : 0}%"></i></span><b>${k}</b><small>${notes[b]}</small></div>`;
  }).join('');
  return `<article class="page"><h1>Memory.md</h1>
    <h2>## Leitner boxes</h2>${boxes}<p class="tagline">${cards.length - seen} files you have not opened yet</p>
    <h2>## Accuracy</h2><p class="acc">${ring(all ? right / all : 0, 48, 5)} <b>${all ? Math.round(right / all * 100) : 0}%</b> <span class="tagline">${right} right of ${all} answers</span></p>
    <h2>## How it works</h2>
    <p>Box 1 every session, box 2 every 2nd, box 3 every 4th, box 4 every 8th, box 5 every 16th. Right answer: one box up. Wrong: back to box 1, plus another task on the same idea later in the session.</p></article>`;
}

function backupNote() {
  const d = daysSinceBackup(state);
  return d === Infinity ? 'No backup yet.' : d === 0 ? 'Last backup: today ✓' : `Last backup: ${d} day${d === 1 ? '' : 's'} ago.`;
}

function settingsHtml() {
  const s = state.settings;
  const t = (k, label, note) => `<label class="set"><span><code>"${k}"</code>: ${label}<small>${note}</small></span><input type="checkbox" data-set="${k}" ${s[k] ? 'checked' : ''}><i></i></label>`;
  return `<article class="page"><h1>settings.json</h1>
    ${t('sound', 'sound', 'Short interface sounds (Kenney, CC0)')}
    ${t('vibration', 'vibration', 'On Android phones')}
    <label class="set"><span><code>"dailyGoal"</code>: XP per day</span><select data-goal>${[30, 50, 100, 150].map(g => `<option ${g === s.dailyGoal ? 'selected' : ''}>${g}</option>`).join('')}</select></label>
    <h2>## Backup &amp; sync</h2><p>Progress lives only in this browser. Pack it into a sync link (boxes and XP, nothing personal) and keep it in Telegram Saved Messages. On another device: copy the link, then Paste sync link.</p>
    <p class="tagline">${backupNote()}</p>
    <div class="cta"><button class="ghost-btn" data-act="synccopy">🔗 Copy sync link</button> <button class="ghost-btn" data-act="syncpaste">⇥ Paste sync link</button></div>
    <p class="tagline">Or as a file: <button class="link-btn" data-act="backup">save file</button> · <button class="link-btn" data-act="restore">load file</button></p>
    <input type="file" accept=".json,application/json" data-restore hidden>
    <h2>## Install on your phone</h2><p>iPhone: Safari → Share → Add to Home Screen. Android: Chrome menu → Install app.</p>
    <h2>## About</h2><p>Memoize v0.5. A Java trainer I made for myself, built with AI as my teacher. Progress stays only on this device, until you save a backup.</p>
    <button class="ghost-btn danger" data-act="reset">Reset all progress</button></article>`;
}

// ── actions ───────────────────────────────────────────────

function primaryAction() {
  if (view.kind !== 'task') {
    const waiting = E.countWaiting(course, state, state.session + 1);
    if (view.kind === 'module') return { label: `▶ Run<span class="rb-pkg"> ${pkgName(view.number)}</span>`, disabled: false };
    return { label: '▶ Run', disabled: !waiting };
  }
  const card = run.queue[run.index];
  if (run.phase === 'done') return { label: run.index + 1 < run.queue.length ? 'Next ▶' : 'Finish ▶', disabled: false };
  if (run.phase === 'self') return { label: '▶ Run', disabled: true };
  if (card.type === 'THEORY') return { label: '✔ Got it', disabled: false };
  if (card.type === 'WRITE') return { label: '▶ Run', disabled: false };
  const ready = card.type === 'OUTPUT' ? !!(run.answer || '').trim()
    : card.type === 'BUG' ? (card.bugLines.length ? run.bugPick != null : true)
      : card.type === 'PARSONS' ? run.pool.length === 0 : run.answer != null;
  return { label: '▶ Run', disabled: !ready };
}

/** Asks first, then replaces the progress on this device with a backup (file or sync link). */
function applyBackup(b) {
  const seen = Object.keys(b.state.cards).length;
  if (confirm(`Load progress from ${b.exported} (${seen} file${seen === 1 ? '' : 's'} practised, ${b.state.xp} XP)? It replaces the progress on this device.`)) {
    state = b.state; saveState(state); log('<span class="ok">✔ progress loaded</span>'); showWelcome();
  }
}

async function copySyncLink() {
  const url = await makeSyncLink(state);
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ title: 'Memoize progress', url }); log('<span class="ok">✔ sync link sent</span>'); render(); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(url); log('<span class="ok">✔ sync link copied: paste it into Telegram Saved Messages</span>'); }
  catch (e) { prompt('Copy this sync link:', url); }
  render();
}

async function pasteSyncLink() {
  let text = '';
  try { text = await navigator.clipboard.readText(); } catch (e) { /* no clipboard access: ask instead */ }
  if (!text.includes('#sync=')) text = prompt('Paste your Memoize sync link:') || '';
  if (!text) return;
  try {
    const b = await readSyncLink(text);
    if (!b) throw new Error('This is not a Memoize sync link.');
    applyBackup(b);
  } catch (e) { alert(e.message); }
}

/** Opened through a sync link? Offer to load it, then clean the address bar. */
async function loadFromAddress() {
  if (!location.hash.startsWith('#sync=')) return;
  const hash = location.hash;
  history.replaceState(null, '', location.pathname + location.search);
  try { const b = await readSyncLink(hash); if (b) applyBackup(b); } catch (e) { alert(e.message); }
}

function bind() {
  $$('[data-act]').forEach(el => el.addEventListener('click', e => { e.stopPropagation(); act(el.dataset.act, el); }));
  $$('[data-restore]').forEach(el => el.addEventListener('change', async () => {
    const f = el.files[0];
    if (!f) return;
    try { applyBackup(readBackup(await f.text())); } catch (e) { alert(e.message); }
    el.value = '';
  }));
  $$('[data-tab]').forEach(el => el.addEventListener('click', () => openFromTab(el.dataset.tab)));
  $$('[data-close]').forEach(el => el.addEventListener('click', e => { e.stopPropagation(); closeTab(el.dataset.close); }));
  $$('[data-module]').forEach(el => el.addEventListener('click', () => {
    const n = +el.dataset.module;
    if (expanded.has(n) && view.kind === 'module' && view.number === n) expanded.delete(n); else expanded.add(n);
    sound.tap();
    showModule(n);
  }));
  $$('[data-card]').forEach(el => el.addEventListener('click', () => { sound.tap(); startSession(null, el.dataset.card); }));
  $$('[data-val]').forEach(el => el.addEventListener('click', () => {
    const card = run.queue[run.index];
    run.answer = card.type === 'CHOICE' ? +el.dataset.val : el.dataset.val;
    sound.select();
    render();
  }));
  $$('.row.tap').forEach(el => el.addEventListener('click', () => {
    if (run.phase !== 'ask') return;
    run.bugPick = +el.dataset.line;
    sound.select();
    render();
  }));
  $$('[data-pool]').forEach(el => el.addEventListener('click', () => {
    run.placed.push(run.pool.splice(+el.dataset.pool, 1)[0]); sound.select(); render();
  }));
  $$('[data-placed]').forEach(el => el.addEventListener('click', () => {
    if (run.phase !== 'ask') return;
    run.pool.push(run.placed.splice(+el.dataset.placed, 1)[0]); sound.tap(); render();
  }));
  const ans = $('#ans');
  if (ans) {
    ans.addEventListener('input', () => {
      run.answer = ans.value;
      const b = $('[data-act="primary"]'); if (b) b.disabled = !ans.value.trim();
    });
    ans.addEventListener('keydown', e => { if (e.key === 'Enter' && ans.value.trim()) { e.preventDefault(); act('primary'); } });
    if (run.phase === 'ask' && matchMedia('(min-width: 761px)').matches) setTimeout(() => ans.focus({ preventScroll: true }), 50);
  }
  const w = $('#write');
  if (w) {
    w.addEventListener('input', () => { run.written = w.value; });
    w.addEventListener('keydown', e => {
      if (e.key === 'Tab') { e.preventDefault(); const s = w.selectionStart; w.setRangeText('    ', s, w.selectionEnd, 'end'); run.written = w.value; }
    });
  }
  $$('[data-set]').forEach(i => i.addEventListener('change', () => { state.settings[i.dataset.set] = i.checked; setSound(state.settings.sound); save(); sound.tap(); }));
  $('[data-goal]')?.addEventListener('change', e => { state.settings.dailyGoal = +e.target.value; save(); render(); });
}

function act(name) {
  switch (name) {
    case 'tree': treeOpen = !treeOpen; render(); break;
    case 'home': treeOpen = false; showWelcome(); break;
    case 'start': sound.tap(); startSession(null); break;
    case 'practice': sound.tap(); startSession(view.number); break;
    case 'readme': showReadme(view.number); break;
    case 'backmod': showModule(view.backTo); break;
    case 'memory': treeOpen = false; view = { kind: 'memory' }; openTab('memory', 'Memory.md', 'md'); render(); break;
    case 'settings': treeOpen = false; view = { kind: 'settings' }; openTab('settings', 'settings.json', 'cfg'); render(); break;
    case 'reset':
      if (confirm('Delete all progress on this device? This cannot be undone.')) { state = resetState(); showWelcome(); }
      break;
    case 'backup':
      saveBackup(state).then(r => { if (r !== 'cancelled') { log('<span class="ok">✔ progress saved to a file</span>'); render(); } });
      break;
    case 'synccopy': copySyncLink(); break;
    case 'copyurl':
      navigator.clipboard.writeText(location.origin + location.pathname)
        .then(() => log('<span class="ok">✔ link copied: paste it into Safari or Chrome</span>'))
        .catch(() => prompt('Copy this link and open it in Safari or Chrome:', location.origin + location.pathname));
      break;
    case 'syncpaste': pasteSyncLink(); break;
    case 'restore': document.querySelector('[data-restore]').click(); break;
    case 'hint': showHint(); break;
    case 'why': {
      const card = run.queue[run.index];
      log(`<div class="why"><b>why</b>${escapeHtml(card.explain)}</div>`);
      break;
    }
    case 'theory': {
      const card = run.queue[run.index];
      const th = course.find(m => m.number === card.module).cards.find(c => c.type === 'THEORY');
      if (th) log(`<div class="why theory"><b>${pkgName(card.module)}/README.md</b>${readme(th.prompt)}</div>`);
      break;
    }
    case 'later': submit(false); break;
    case 'yes': finishSelfCheck(true); break;
    case 'no': finishSelfCheck(false); break;
    case 'primary': primary(); break;
    default: break;
  }
}

function primary() {
  if (view.kind !== 'task') {
    if (view.kind === 'module') startSession(view.number); else startSession(null);
    return;
  }
  const card = run.queue[run.index];
  if (run.phase === 'done') { sound.tap(); next(); return; }
  if (run.phase !== 'ask' || primaryAction().disabled) return;
  if (card.type === 'THEORY') { submit(true); return; }
  if (card.type === 'WRITE' || (card.type === 'BUG' && !card.bugLines.length)) { startSelfCheck(card); return; }
  const answer = card.type === 'BUG' ? run.bugPick : card.type === 'PARSONS' ? run.placed.map(i => i.text) : run.answer;
  submit(E.check(card, answer));
}

function openFromTab(key) {
  if (key === 'welcome') showWelcome();
  else if (key === 'task' && run) { view = { kind: 'task' }; render(); }
  else if (key.startsWith('mod')) showModule(+key.slice(3));
  else if (key === 'memory' || key === 'settings') act(key);
  else if (key === 'report' && view.kind !== 'report') { /* report is shown once */ }
  else render();
}

function closeTab(key) {
  tabs = tabs.filter(t => t.key !== key);
  if (activeKey() === key) showWelcome(); else render();
}

function showWelcome() { view = { kind: 'welcome' }; render(); }
function showModule(n) { treeOpen = false; view = { kind: 'module', number: n }; openTab(`mod${n}`, `${pkgName(n)}/`, 'cfg'); render(); }

function showReadme(n) {
  const mod = course.find(m => m.number === n);
  const th = mod && mod.cards.find(c => c.type === 'THEORY');
  if (th) { view = { kind: 'theory', card: th }; openTab('theory', `${pkgName(n)}/README.md`, 'md'); render(); }
  else showModule(n);
}

function showHint() {
  const card = run.queue[run.index];
  if (run.hintsUsed >= card.hints.length) return;
  log(`<span class="hint">💡 hint ${run.hintsUsed + 1}/${card.hints.length}:</span> ${escapeHtml(card.hints[run.hintsUsed])}`);
  run.hintsUsed++;
  sound.hint();
  render();
}
const hintsLeft = () => (run && view.kind === 'task') ? run.queue[run.index].hints.length - run.hintsUsed : 0;

// ── session ───────────────────────────────────────────────

function startSession(moduleNumber, onlyCardId = null) {
  const session = state.session + 1;
  let queue;
  if (onlyCardId) queue = [E.allCards(course).find(c => c.id === onlyCardId)];
  else queue = E.buildQueue(course, state, session, moduleNumber);
  if (!queue.length || !queue[0]) { log('<span class="muted">Nothing to run right now: all files are fresh in your memory.</span>'); render(); return; }
  state.session = session;
  treeOpen = false;
  run = {
    queue, index: 0, session, right: 0, answered: 0, xp: 0, retried: new Set(), used: new Set(queue.map(c => c.id)),
    fromModule: onlyCardId ? queue[0].module : null, // opened one file from a package page: return there after
    masteredBefore: course.filter(m => E.mastery(m, state) >= E.UNLOCK).map(m => m.number), levelBefore: E.levelFor(state.xp).index,
  };
  save();
  loadCard();
}

function loadCard() {
  const card = run.queue[run.index];
  Object.assign(run, { phase: 'ask', answer: null, bugPick: null, hintsUsed: 0, lastOk: null, written: '' });
  if (card.type === 'PARSONS') { run.pool = shuffle(card.parsonsLines.map((text, i) => ({ text, i }))); run.placed = []; }
  view = { kind: 'task' };
  openTab('task', fileName(card), card.type === 'THEORY' ? 'md' : 'java');
  clearConsole();
  log(`<span class="muted">$ java ${pkgName(card.module)}.${escapeHtml(fileName(card).replace(/\.(java|md)$/, ''))}</span>`);
  log(`<span class="muted">${card.type === 'THEORY' ? 'Read the README, then press ✔ Got it.' : hintText(card)}</span>`);
  render();
  $('.editor')?.scrollTo(0, 0);
}

function hintText(card) {
  return {
    OUTPUT: 'Trace the code in your head. Type the output, press Enter.',
    COMPILE: 'Will javac accept this? Choose below, then Run.',
    CHOICE: 'Choose one option below, then Run.',
    BUG: card.bugLines.length ? 'Tap the line with the bug, then Run.' : 'Find the bug, then Run to compare.',
    PARSONS: 'Tap the lines in order. Tap a placed line to take it back.',
    WRITE: 'Self-check task. Write the code in the editor. Run shows a model solution and a checklist to compare.',
  }[card.type];
}

function startSelfCheck(card) {
  run.phase = 'self';
  const code = card.type === 'WRITE' ? card.solution : card.fix;
  log(`<span class="info">» model solution</span>`);
  log(`<pre class="out-code">${code.split('\n').map(l => highlight(l) || ' ').join('\n')}</pre>`);
  if (card.checks.length) card.checks.forEach(c => log(`<span class="check">▸ ${escapeHtml(c)}</span>`));
  if (card.explain) log(`<div class="why"><b>why</b>${escapeHtml(card.explain)}</div>`);
  sound.tap();
  render();
}

function finishSelfCheck(ok) { submit(ok, true); }

function submit(ok, selfChecked = false) {
  const card = run.queue[run.index];
  const move = E.grade(state, card, ok, run.session);
  const gained = E.xpFor(card, ok, run.hintsUsed);
  if (gained) addXp(state, gained);
  run.xp += gained;
  run.lastOk = ok;
  if (card.type !== 'THEORY') {
    run.answered++; if (ok) run.right++;
    if (touchStreak(state)) run.streakGrew = true; // counts today even if the session is left halfway
  }

  if (card.type === 'THEORY') { save(); sound.tap(); next(); return; }
  run.phase = 'done';

  const ms = (0.2 + Math.random() * 0.6).toFixed(1);
  if (ok) {
    sound.correct(); buzz(15);
    log(`<span class="ok big">✔ BUILD SUCCESSFUL</span> <span class="muted">in ${ms}s</span> <span class="xp-pill">+${gained} XP</span>`);
  } else {
    sound.wrong(); buzz([30, 40, 30]);
    log(`<span class="err big">✘ BUILD FAILED</span>`);
    if (!selfChecked) log(`<span class="err">${failText(card)}</span>`);
    if (card.type === 'BUG' && card.fix) log(`<pre class="out-code">${card.fix.split('\n').map(l => highlight(l) || ' ').join('\n')}</pre>`);
    if (card.type === 'PARSONS') log(`<pre class="out-code">${card.parsonsLines.map(l => highlight(l) || ' ').join('\n')}</pre>`);
    if (card.explain && !selfChecked) log(`<div class="why"><b>why</b>${escapeHtml(card.explain)}</div>`);
    const linked = E.sendLinkedBack(course, state, card, run.session);
    if (linked) log(`<span class="info">↺ older file ${pkgName(linked.module)}/${escapeHtml(fileName(linked))} goes back to box 1</span>`);
    if (!run.retried.has(card.id)) {
      run.retried.add(card.id);
      const sib = E.findSibling(course, state, card, run.used);
      if (sib) { run.used.add(sib.id); run.queue.splice(run.index + 1, 0, sib); log('<span class="info">↻ another task on this idea is next</span>'); }
      run.queue.push(card); // and this one comes back at the end of the session
    }
  }
  if (ok && card.type === 'BUG' && card.fix) log(`<pre class="out-code">${card.fix.split('\n').map(l => highlight(l) || ' ').join('\n')}</pre>`);
  const when = move.to <= 1 ? 'next session' : `in ${E.interval(move.to)} sessions`;
  log(`<span class="muted">box ${move.from === 0 ? 'new' : move.from} → ${move.to}</span> ${dots(move.to)} <span class="muted">· back ${when}</span>`);
  save();
  render();
  if (ok) { const x = $('.xp-count'); x?.classList.add('bump'); }
}

function failText(card) {
  switch (card.type) {
    case 'OUTPUT': return `expected output: ${escapeHtml(card.answer)}   ·   yours: ${escapeHtml((run.answer || '').trim())}`;
    case 'COMPILE': return card.compilesBool ? 'It compiles fine.' : 'error: this code does not compile.';
    case 'CHOICE': return `expected: ${escapeHtml(card.options[card.correctIndex])}`;
    case 'BUG': return `the bug is on line ${card.bugLines.join(' / ')} of the code`;
    case 'PARSONS': return 'wrong order. The right one:';
    default: return '';
  }
}

function next() {
  run.index++;
  if (run.index >= run.queue.length) finishSession(); else loadCard();
}

function finishSession() {
  const r = run;
  const grew = !!r.streakGrew;
  const newly = course.filter(m => E.mastery(m, state) >= E.UNLOCK && !r.masteredBefore.includes(m.number));
  newly.forEach(m => { if (!state.badges.includes(m.number)) state.badges.push(m.number); });
  const lvl = E.levelFor(state.xp);
  const levelUp = lvl.index > r.levelBefore;
  save();
  const acc = r.answered ? r.right / r.answered : 0;
  run = null;
  tabs = tabs.filter(t => t.key !== 'task');
  openTab('report', 'BuildReport.md', 'md');
  view = {
    kind: 'report', backTo: r.fromModule, html: `<article class="page report">
    <section class="hero ${acc >= 0.8 ? 'win' : ''}">
      <div class="hero-pills"><span class="pill">session ${r.session}</span><span class="pill lime">${r.right}/${r.answered} passed</span></div>
      <h1 class="mega small">${r.answered ? (acc >= 0.8 ? 'BUILD<br>SUCCESSFUL' : 'BUILD<br>FINISHED') : 'SESSION<br>CLOSED'}</h1>
      <div class="big-xp">+<span data-count="${r.xp}">0</span> XP</div>
      ${sticker(acc >= 0.8 ? 'CLEAN BUILD • NICE WORK • ' : 'BUGS COME BACK SOONER • ')}
    </section>
    <section class="bento">
      <div class="tile t-paper"><span class="k">tests passed</span><b class="huge">${r.right}<small>/${r.answered}</small></b><span class="bar dark"><i style="width:${acc * 100}%"></i></span><small>${Math.round(acc * 100)}% accuracy</small></div>
      <div class="tile t-ink"><span class="k">streak</span><b class="huge">${currentStreak(state)}</b><small>🔥 ${grew ? 'streak +1 today' : 'days in a row'}</small></div>
      <div class="tile t-cobalt"><span class="k">level</span><b class="huge lvl">${lvl.name}</b><span class="bar"><i style="width:${lvl.progress * 100}%"></i></span><small>${lvl.next ? `${lvl.next.xp - state.xp} XP to ${lvl.next.name}` : 'top level'}</small></div>
    </section>
    ${levelUp ? `<div class="banner">⬆ Promoted to <b>${lvl.name}</b></div>` : ''}
    ${newly.map(m => `<div class="banner ok">✓ package <b>${pkgName(m.number)}</b> mastered</div>`).join('')}
    <p class="tagline">${r.answered && r.right < r.answered ? 'Failed files are not failures: they simply come back sooner.' : 'Every file you ran moved up a box.'}</p>
    <div class="cta">${r.fromModule ? `<button class="big-run" data-act="backmod">Back to ${pkgName(r.fromModule)}/ ▶</button>` : '<button class="big-run" data-act="home">Continue ▶</button>'}</div>
  </article>`,
  };
  clearConsole();
  log(`<span class="ok">Process finished with exit code 0</span>`);
  render();
  if (levelUp) sound.levelup(); else sound.complete();
  buzz([20, 60, 20]);
  const el = $('[data-count]');
  if (el) {
    const target = +el.dataset.count, t0 = performance.now();
    const step = t => { const k = Math.min(1, (t - t0) / 900); el.textContent = Math.round(target * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
}

// ── keyboard ──────────────────────────────────────────────

document.addEventListener('keydown', e => {
  if (e.target.matches('textarea, input, select')) return;
  if (e.key === 'Enter') { e.preventDefault(); act('primary'); return; }
  if (!run || view.kind !== 'task' || run.phase !== 'ask') return;
  const card = run.queue[run.index];
  if (e.key === '?') { showHint(); return; }
  if (card.type === 'CHOICE' && /^[1-4]$/.test(e.key) && +e.key <= card.options.length) { run.answer = +e.key - 1; sound.select(); render(); }
  if (card.type === 'COMPILE' && (e.key === 'y' || e.key === 'n')) { run.answer = e.key; sound.select(); render(); }
});

// ── start ─────────────────────────────────────────────────

async function init() {
  setSound(state.settings.sound);
  try {
    course = await loadCourse();
    for (const m of course) if (m.pkg) PKG[m.number] = m.pkg;
    log('<span class="muted">Memoize v0.5 · course loaded: ' + course.length + ' packages, ' + E.allCards(course).length + ' files</span>');
    const practised = Object.keys(state.cards).length;
    if (practised >= 10 && daysSinceBackup(state) >= 7) {
      log(`<span class="info">⚠ ${state.lastBackup ? 'your last backup is ' + daysSinceBackup(state) + ' days old' : 'no backup of your progress yet'}: settings.json → Copy sync link</span>`);
    }
    askToKeepData();
    if (inAppBrowser() || !storageWorks()) log('<span class="err">⚠ progress may not be saved in this browser: see the note on Welcome.md</span>');
    render();
    loadFromAddress();
  } catch (err) {
    app.innerHTML = `<p style="padding:20px">Could not load the course. ${escapeHtml(String(err))}</p>`;
  }
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => { });
}

init();
