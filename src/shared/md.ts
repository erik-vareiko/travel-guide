import { esc } from './util';

/** Inline markdown: **bold**, *italic*, [text](https://…). Everything else is escaped. */
function inline(s: string): string {
  return esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/(^|[^*])\*([^*\s][^*]*?)\*/g, '$1<i>$2</i>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, (_, t: string, u: string) => `<a href="${u.replace(/"/g, '&quot;')}" target="_blank" rel="noopener">${t}</a>`);
}

/**
 * Splits a markdown text into sections at `## ` headings and renders each body:
 * paragraphs, `-`/`1.` lists, `###` subheadings and `|` tables. Enough for our own guides.
 */
export function mdSections(md: string): [string, string][] {
  const out: [string, string][] = [];
  let title = '';
  let lines: string[] = [];
  const flush = () => { if (title || lines.some((l) => l.trim())) out.push([title, block(lines)]); };
  for (const line of md.split('\n')) {
    const h = line.match(/^##\s+(.+)/);
    if (h && !line.startsWith('###')) { flush(); title = h[1].trim(); lines = []; }
    else if (!/^#\s/.test(line)) lines.push(line);
  }
  flush();
  return out.filter(([t]) => t);
}

function block(lines: string[]): string {
  const html: string[] = [];
  let list = null as { tag: 'ul' | 'ol'; items: string[] } | null;
  let para: string[] = [];
  let table: string[][] = [];
  const endPara = () => { if (para.length) html.push(`<p>${inline(para.join(' '))}</p>`); para = []; };
  const endList = () => { if (list) html.push(`<${list.tag}>${list.items.map((i) => `<li>${inline(i)}</li>`).join('')}</${list.tag}>`); list = null; };
  const endTable = () => {
    if (table.length) {
      const [head, ...rows] = table;
      html.push(`<div class="tbl"><table><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
    }
    table = [];
  };
  const endAll = () => { endPara(); endList(); endTable(); };
  for (const raw of lines) {
    const l = raw.trim();
    if (!l || /^-{3,}$/.test(l)) { endAll(); continue; }
    if (l.startsWith('|')) {
      endPara(); endList();
      const cells = l.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      if (!cells.every((c) => /^:?-{2,}:?$/.test(c))) table.push(cells);
      continue;
    }
    endTable();
    const h3 = l.match(/^#{3,}\s+(.+)/);
    if (h3) { endAll(); html.push(`<h4>${inline(h3[1])}</h4>`); continue; }
    const li = l.match(/^(?:[-*]|(\d+)\.)\s+(.+)/);
    if (li) {
      endPara();
      const tag = li[1] ? 'ol' : 'ul';
      if (list && list.tag !== tag) endList();
      if (!list) list = { tag, items: [] };
      list.items.push(li[2]);
      continue;
    }
    if (l.startsWith('>')) { endAll(); html.push(`<div class="warn"><span>${inline(l.replace(/^>\s*/, ''))}</span></div>`); continue; }
    if (list) { list.items[list.items.length - 1] += ' ' + l; continue; }
    para.push(l);
  }
  endAll();
  return html.join('');
}
