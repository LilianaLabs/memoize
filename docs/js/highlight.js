// Paints one line of Java: keywords, types, strings, numbers, comments.

const KEYWORDS = new Set(['class', 'public', 'private', 'protected', 'static', 'final', 'void', 'new', 'return',
  'this', 'super', 'if', 'else', 'for', 'while', 'do', 'true', 'false', 'null', 'extends', 'implements',
  'abstract', 'interface', 'import', 'package', 'switch', 'case', 'default', 'break', 'continue', 'try',
  'catch', 'finally', 'throw', 'throws', 'enum']);
const TYPES = new Set(['int', 'double', 'boolean', 'char', 'long', 'float', 'byte', 'short', 'String']);

export const escapeHtml = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function highlight(line) {
  let out = '', i = 0;
  while (i < line.length) {
    const ch = line[i];
    if (ch === '/' && line[i + 1] === '/') {
      out += `<span class="t-com">${escapeHtml(line.slice(i))}</span>`;
      break;
    } else if (ch === '"') {
      let end = line.indexOf('"', i + 1);
      if (end < 0) end = line.length - 1;
      out += `<span class="t-str">${escapeHtml(line.slice(i, end + 1))}</span>`;
      i = end + 1;
    } else if (/[0-9]/.test(ch)) {
      let j = i;
      while (j < line.length && /[0-9.]/.test(line[j])) j++;
      out += `<span class="t-num">${line.slice(i, j)}</span>`;
      i = j;
    } else if (/[A-Za-z_$]/.test(ch)) {
      let j = i;
      while (j < line.length && /[A-Za-z0-9_$]/.test(line[j])) j++;
      const word = line.slice(i, j);
      const cls = KEYWORDS.has(word) ? 't-kw' : TYPES.has(word) ? 't-type' : /^[A-Z]/.test(word) ? 't-class' : 't-id';
      out += `<span class="${cls}">${word}</span>`;
      i = j;
    } else {
      out += escapeHtml(ch);
      i++;
    }
  }
  return out;
}
