import fs from 'node:fs';

const FONTS_DIR = new URL('./fonts/', import.meta.url);

export const C = {
  bg: '#f0f0ec',
  bg2: '#e4e5df',
  surface: '#ffffff',
  ink: '#0b0b0c',
  ink2: '#1c1d20',
  ink3: '#2a2b2f',
  muted: '#6b6e73',
  mutedDark: '#8a8d93',
  accent: '#c6ff3a',
  accent2: '#b2e62e',
  line: 'rgba(11,11,12,0.12)',
  lineDark: 'rgba(240,240,236,0.14)',
};

export const EASE = 'cubic-bezier(0.22,1,0.36,1)';

const metrics = JSON.parse(fs.readFileSync(new URL('metrics.json', FONTS_DIR), 'utf8'));
const FONT_FILES = {
  sans400: 'Geist-Regular',
  sans500: 'Geist-Medium',
  mono400: 'GeistMono-Regular',
  mono500: 'GeistMono-Medium',
};
const fontData = Object.fromEntries(
  Object.entries(FONT_FILES).map(([k, f]) => [k, fs.readFileSync(new URL(`${f}.woff2`, FONTS_DIR)).toString('base64')]),
);

export const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function measure(text, font = 'sans400', size = 16, tracking = 0) {
  const m = metrics[FONT_FILES[font]];
  let w = 0;
  for (const ch of text) w += (m.adv[ch] ?? m.adv['n']) / m.upm * size;
  return w + tracking * size * Math.max(0, [...text].length - 1);
}

export function wrap(text, font, size, maxW) {
  const lines = [];
  let cur = '';
  for (const word of text.split(' ')) {
    const next = cur ? `${cur} ${word}` : word;
    if (cur && measure(next, font, size) > maxW) { lines.push(cur); cur = word; } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines;
}

function fontCss(used) {
  const face = (k, fam, weight) => used.has(k)
    ? `@font-face{font-family:'${fam}';font-weight:${weight};src:url(data:font/woff2;base64,${fontData[k]}) format('woff2')}`
    : '';
  return face('sans400', 'G', 400) + face('sans500', 'G', 500) + face('mono400', 'M', 400) + face('mono500', 'M', 500);
}

const BASE_CSS = `
.s4{font-family:'G',Helvetica,Arial,sans-serif;font-weight:400}
.s5{font-family:'G',Helvetica,Arial,sans-serif;font-weight:500}
.m4{font-family:'M',ui-monospace,monospace;font-weight:400}
.m5{font-family:'M',ui-monospace,monospace;font-weight:500}
.fb{transform-box:fill-box}
@keyframes rise{from{opacity:0;transform:translateY(18px)}}
@keyframes fade{from{opacity:0}}
@keyframes pop{from{opacity:0;transform:scale(.4)}}
@keyframes wipe{from{transform:scaleX(0)}}
@keyframes vis{0%,100%{opacity:1}}
@keyframes blink{0%,49%{opacity:1}50%,100%{opacity:0}}
@keyframes pulse{0%,100%{opacity:1}50%{opacity:.25}}
@keyframes party{0%,12%{opacity:0}4%,8%{opacity:1}}
@keyframes nudge{0%,60%,100%{transform:translateX(0)}75%{transform:translateX(5px)}}
@keyframes drift{from{transform:scale(1.0)}to{transform:scale(1.045)}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}.sc{display:none}}
`;

export function svg(w, h, body, { css = '', fonts = ['sans400', 'sans500', 'mono400', 'mono500'], defs = '', title = '' } = {}) {
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" fill="none" role="img"${title ? ` aria-label="${esc(title)}"` : ''}>
${title ? `<title>${esc(title)}</title>` : ''}<defs><style>${fontCss(new Set(fonts))}${BASE_CSS}${css}</style>${defs}</defs>
${body}
</svg>
`;
}

export const anim = (name, dur, delay = 0, extra = 'both') =>
  `animation:${name} ${dur}s ${EASE} ${delay.toFixed(3)}s ${extra}`;

export function text(str, { x = 0, y = 0, cls = 's4', size = 16, fill = C.ink, tracking = 0, anchor = 'start', style = '', extra = '' } = {}) {
  const ls = tracking ? ` letter-spacing="${(tracking * size).toFixed(2)}"` : '';
  const an = anchor !== 'start' ? ` text-anchor="${anchor}"` : '';
  const st = style ? ` style="${style}"` : '';
  return `<text x="${x}" y="${y}" class="${cls}" font-size="${size}" fill="${fill}"${ls}${an}${st}${extra}>${esc(str)}</text>`;
}

// Titre découpé mot par mot, apparition en stagger comme le SplitText du site.
export function splitTitle(lines, { x, y, size, lh, cls = 's5', fill = C.ink, delay = 0, step = 0.06, highlight = null, hlFill = C.accent, hlText = C.ink, anchor = 'start', maxW = 0 }) {
  const font = cls === 's5' ? 'sans500' : 'sans400';
  const tracking = -0.035;
  const space = measure(' ', font, size) * 0.82;
  const wordW = w => measure(w, font, size, tracking);
  let marks = '';
  let words = '';
  let i = 0;
  lines.forEach((line, li) => {
    const ws = line.split(' ');
    const lineW = ws.reduce((a, w) => a + wordW(w), 0) + space * (ws.length - 1);
    let cx = anchor === 'middle' ? x - lineW / 2 : x;
    const ly = y + li * lh;
    let hl = null;
    const flush = () => {
      if (!hl) return;
      marks += `<rect x="${(hl.x - 8).toFixed(1)}" y="${(ly - size * 0.8).toFixed(1)}" width="${(hl.end - hl.x + 16).toFixed(1)}" height="${(size * 1.02).toFixed(1)}" rx="${(size * 0.14).toFixed(1)}" fill="${hlFill}" class="fb" style="transform-origin:left;animation:wipe .8s cubic-bezier(0.22,1,0.36,1) ${(hl.d + 0.3).toFixed(3)}s both"/>`;
      hl = null;
    };
    for (const word of ws) {
      const w = wordW(word);
      const d = delay + i * step;
      const isHl = highlight && highlight.has(word.replace(/[.,!?:]/g, ''));
      if (isHl) { if (!hl) hl = { x: cx, d }; hl.end = cx + w; } else flush();
      words += `<text x="${cx.toFixed(1)}" y="${ly}" class="${cls}" font-size="${size}" fill="${isHl ? hlText : fill}" letter-spacing="${(tracking * size).toFixed(2)}" style="animation:rise .9s cubic-bezier(0.22,1,0.36,1) ${d.toFixed(3)}s both">${esc(word)}</text>`;
      cx += w + space;
      i++;
    }
    flush();
  });
  return { svg: marks + words, count: i, end: delay + i * step };
}

const SCRAMBLE = '#%&@$*+=<>/\\|_-01';
function scrambled(str, seed) {
  let s = seed * 9301 + 49297;
  return [...str].map(ch => {
    if (ch === ' ') return ' ';
    s = (s * 9301 + 49297) % 233280;
    return SCRAMBLE[Math.floor(s / 233280 * SCRAMBLE.length)];
  }).join('');
}

// Label mono avec effet ScrambleText (caractères aléatoires puis texte final).
export function monoLabel(str, { x, y, size = 11, fill = C.ink, delay = 0, anchor = 'start', cls = 'm5', tracking = 0.08 } = {}) {
  const up = str.toUpperCase();
  const frames = 4;
  const fd = 0.07;
  let out = '';
  for (let f = 0; f < frames; f++) {
    out += text(scrambled(up, f + up.length), { x, y, size, cls: `${cls} sc`, fill, anchor, tracking, extra: ' opacity="0"', style: `animation:vis ${fd}s steps(1) ${(delay + f * fd).toFixed(3)}s 1` });
  }
  out += text(up, { x, y, size, cls, fill, anchor, tracking, style: `animation:fade .01s linear ${(delay + frames * fd).toFixed(3)}s backwards` });
  return out;
}

export function pill(label, { x, y, h = 26, size = 10.5, fill = 'none', stroke = C.line, color = C.ink, delay = 0 } = {}) {
  const w = measure(label.toUpperCase(), 'mono500', size, 0.06) + 24;
  const g = `<g class="fb" style="${anim('rise', 0.7, delay)}"><rect x="${x}" y="${y}" width="${w.toFixed(1)}" height="${h}" rx="${h / 2}" fill="${fill}" stroke="${stroke}"/>${text(label.toUpperCase(), { x: (x + w / 2).toFixed(1), y: y + h / 2 + size * 0.36, size, cls: 'm5', fill: color, anchor: 'middle', tracking: 0.06 })}</g>`;
  return { svg: g, w };
}

// Pictogramme en matrice de points (comme les illustrations des services du site).
export function dotMatrix(rows, { x, y, step = 13, r = 4, on = C.accent, off = C.ink3, delay = 0, blinkSeed = 1 } = {}) {
  let out = '';
  let s = blinkSeed;
  rows.forEach((row, ry) => {
    [...row].forEach((ch, rx) => {
      const cx = x + rx * step;
      const cy = y + ry * step;
      if (ch === '#') {
        s = (s * 9301 + 49297) % 233280;
        const blink = s / 233280 < 0.12;
        const d = delay + (rx + ry) * 0.035;
        out += `<rect x="${cx - r}" y="${cy - r}" width="${r * 2}" height="${r * 2}" rx="1.5" fill="${on}" class="fb" style="animation:pop .45s ${EASE} ${d.toFixed(3)}s backwards${blink ? `, pulse 1.6s ease-in-out ${(d + 1 + (s % 10) / 10).toFixed(2)}s infinite` : ''}"/>`;
      } else {
        out += `<circle cx="${cx}" cy="${cy}" r="1.6" fill="${off}"/>`;
      }
    });
  });
  return out;
}

export function iconPath(slug) {
  const raw = fs.readFileSync(new URL(`./icons/${slug}.svg`, import.meta.url), 'utf8');
  return raw.match(/<path d="([^"]+)"/)[1];
}

const LOGO_D = fs.readFileSync(new URL('./logo.txt', import.meta.url), 'utf8').trim();
// Logo Codealuxz, tracé d'origine en 600x600.
export const logo = (x, y, size, fill = C.ink, style = '') =>
  `<g transform="translate(${x} ${y}) scale(${size / 600})"${style ? ` style="${style}"` : ''}><g transform="translate(0 600) scale(.1 -.1)"><path d="${LOGO_D}" fill="${fill}"/></g></g>`;
