// Reads the course from the same text files the Java console app uses (docs/content/*.txt).
// Format: "MODULE n | title | subtitle | package", cards start with "@TYPE id" and end with "@END".
// "key: value" is one line, "key:" alone starts a block of lines.

const KEYS = new Set(['title', 'text', 'prompt', 'code', 'answer', 'compiles', 'option', 'correct', 'hint',
  'explain', 'fix', 'solution', 'check', 'link', 'line', 'lines', 'skill', 'input', 'setup']);
const KEY_LINE = /^([a-z]+):\s?(.*)$/;
const LISTS = { option: 'options', hint: 'hints', check: 'checks' };

const DEFAULT_PROMPT = {
  OUTPUT: 'What will this code print?',
  COMPILE: 'Will this code compile?',
  CHOICE: 'Choose the right answer.',
  BUG: 'Tap the line with the bug.',
  PARSONS: 'Put the lines in the right order.',
  WRITE: 'Write the code.',
};

export async function loadCourse(base = 'content/') {
  const files = await (await fetch(base + 'index.json', { cache: 'no-cache' })).json();
  const texts = await Promise.all(files.map(f => fetch(base + f, { cache: 'no-cache' }).then(r => r.text())));
  const modules = [];
  texts.forEach(t => parseModule(t, modules));
  modules.sort((a, b) => a.number - b.number);
  return modules;
}

export function parseModule(text, modules) {
  let mod = null, card = null, blockKey = null, block = [];
  const flush = () => {
    if (blockKey) {
      while (block.length && !block[block.length - 1].trim()) block.pop();
      setValue(card, blockKey, block.join('\n'));
    }
    blockKey = null;
    block = [];
  };
  for (const line of text.replace(/\r/g, '').split('\n')) {
    if (!card) {
      if (line.startsWith('MODULE ')) {
        const p = line.split('|').map(s => s.trim());
        mod = { number: parseInt(p[0].replace('MODULE', ''), 10), title: p[1] || '', subtitle: p[2] || '', pkg: (p[3] || '').trim(), cards: [] };
        modules.push(mod);
      } else if (line.startsWith('@') && mod) {
        const head = line.slice(1).trim().split(/\s+/);
        card = newCard(head[0], head[1] || head[0], mod);
      }
      continue;
    }
    if (line.trim() === '@END') {
      flush();
      finalize(card);
      mod.cards.push(card);
      card = null;
      continue;
    }
    const m = line.match(KEY_LINE);
    if (m && KEYS.has(m[1])) {
      flush();
      const value = m[2].trim();
      if (value) setValue(card, m[1], value);
      else blockKey = m[1];
    } else if (blockKey) {
      block.push(line);
    }
  }
}

function newCard(type, id, mod) {
  return {
    type, id, module: mod.number, moduleTitle: mod.title,
    title: '', prompt: '', code: '', answer: '', compiles: '', correct: '', explain: '', fix: '',
    solution: '', link: '', line: '', lines: '', skill: '', options: [], hints: [], checks: [],
  };
}

function setValue(card, key, value) {
  if (LISTS[key]) card[LISTS[key]].push(value);
  else card[key === 'text' ? 'prompt' : key] = value;
}

function finalize(c) {
  if (!c.prompt) c.prompt = DEFAULT_PROMPT[c.type] || '';
  c.bugLines = c.line ? c.line.split(',').map(s => parseInt(s.trim(), 10)) : [];
  c.compilesBool = c.compiles.trim().toLowerCase().startsWith('y');
  c.correctIndex = c.correct ? c.correct.trim().toLowerCase().charCodeAt(0) - 97 : -1;
  c.parsonsLines = c.lines ? c.lines.split('\n').filter(l => l.trim()) : [];
}
