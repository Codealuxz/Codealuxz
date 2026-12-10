import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { C, EASE, svg, text, splitTitle, monoLabel, pill, dotMatrix, iconPath, logo, measure, wrap, anim } from './lib.mjs';
import { PROJECTS, FEATURED, STACK } from './content.mjs';
import { PIXEL_FONT } from './pixelfont.mjs';

const OUT = new URL('../assets/', import.meta.url);
const LOGIN = 'Codealuxz';
const W = 1000;
const HALF = 490;
const THIRD = 320;

const THEMES = {
  dark: { bg: C.ink, fg: '#fff', muted: C.mutedDark, line: C.lineDark, stroke: 'none', tile: C.ink2, accentFg: C.accent },
  light: { bg: C.bg, fg: C.ink, muted: C.muted, line: C.line, stroke: C.line, tile: C.ink, accentFg: C.ink },
  lime: { bg: C.accent, fg: C.ink, muted: '#3e4f10', line: 'rgba(11,11,12,0.18)', stroke: 'none', tile: C.ink, accentFg: C.ink },
};

const write = (name, content) => {
  fs.writeFileSync(new URL(name, OUT), content);
  console.log(`${name.padEnd(30)} ${(content.length / 1024).toFixed(1)} Ko`);
};

const frame = (w, h, t) => `<rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="22" fill="${t.bg}" stroke="${t.stroke}"/>`;

const paragraph = (str, { x, y, size = 18, lh = 28, maxW, fill, delay = 0, anchor = 'start' }) => {
  const lines = wrap(str, 'sans400', size, maxW);
  return { svg: lines.map((l, i) => text(l, { x, y: y + i * lh, size, fill, anchor, style: anim('rise', 0.9, delay + i * 0.06) })).join(''), h: lines.length * lh };
};

function tagRow(tags, { x, y, maxW, t, delay = 0, size = 10.5, gap = 8 }) {
  let tx = x, ty = y;
  const out = tags.map((tg, i) => {
    const w = measure(tg.toUpperCase(), 'mono500', size, 0.06) + 24;
    if (tx + w > x + maxW) { tx = x; ty += 34; }
    const r = pill(tg, { x: tx, y: ty, stroke: t.line, color: t.fg, size, delay: delay + i * 0.05 });
    tx += r.w + gap;
    return r.svg;
  }).join('');
  return { svg: out, bottom: ty + 26 };
}

const arrowBadge = (cx, cy, t, i = 0, r = 18) => {
  const bg = t === THEMES.lime ? C.ink : C.accent;
  const fg = t === THEMES.lime ? C.accent : C.ink;
  return `<g style="${anim('pop', 0.6, 0.5)}" class="fb"><circle cx="${cx}" cy="${cy}" r="${r}" fill="${bg}"/><path d="M${cx - 6} ${cy + 6} L${cx + 6} ${cy - 6} M${cx - 4} ${cy - 6} H${cx + 6} V${cy + 4}" stroke="${fg}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none" class="fb" style="animation:nudge 2.4s ${EASE} ${1 + i * 0.2}s infinite"/></g>`;
};

// ---------- Données GitHub ----------

function token() {
  if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN;
  return execFileSync('gh', ['auth', 'token'], { encoding: 'utf8' }).trim();
}

async function fetchStats() {
  const query = `query($login:String!){user(login:$login){
    repositories(ownerAffiliations:OWNER,privacy:PUBLIC,isFork:false,first:100){totalCount nodes{languages(first:10,orderBy:{field:SIZE,direction:DESC}){edges{size node{name}}}}}
    contributionsCollection{contributionCalendar{totalContributions weeks{contributionDays{contributionCount date contributionLevel}}}}}}`;
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `bearer ${token()}`, 'Content-Type': 'application/json', 'User-Agent': 'profile-readme-build' },
    body: JSON.stringify({ query, variables: { login: LOGIN } }),
  });
  if (!res.ok) throw new Error(`GitHub GraphQL ${res.status}`);
  const json = await res.json();
  if (json.errors) throw new Error(JSON.stringify(json.errors));
  const u = json.data.user;
  const cal = u.contributionsCollection.contributionCalendar;
  const days = cal.weeks.flatMap(w => w.contributionDays);
  let best = 0, run = 0;
  for (const d of days) { run = d.contributionCount ? run + 1 : 0; best = Math.max(best, run); }
  const langs = {};
  for (const r of u.repositories.nodes) for (const e of r.languages.edges) langs[e.node.name] = (langs[e.node.name] || 0) + e.size;
  const total = Object.values(langs).reduce((a, b) => a + b, 0) || 1;
  const top = Object.entries(langs).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, size]) => ({ name, pct: size / total }));
  return { weeks: cal.weeks, total: cal.totalContributions, activeDays: days.filter(d => d.contributionCount > 0).length, best, repos: u.repositories.totalCount, top };
}

const stamp = () => {
  const n = new Date();
  return `${String(n.getUTCDate()).padStart(2, '0')}.${String(n.getUTCMonth() + 1).padStart(2, '0')}.${n.getUTCFullYear()}`;
};

function odometer(value, { x, y, size = 56, fill = '#fff', delay = 0, id = 'od' }) {
  const digits = String(value).split('');
  const lh = size * 1.1;
  const w = measure('0', 'sans500', size);
  let out = '';
  digits.forEach((dg, i) => {
    const cx = x + i * w;
    let col = '';
    for (let n = 0; n <= 9; n++) col += text(String(n), { x: cx.toFixed(1), y: y + n * lh, size, cls: 's5', fill });
    out += `<clipPath id="${id}${i}"><rect x="${cx - 2}" y="${y - size * 0.86}" width="${w + 4}" height="${size * 1.04}"/></clipPath><g clip-path="url(#${id}${i})"><g style="transform:translateY(-${(+dg * lh).toFixed(1)}px);animation:roll 1.6s ${EASE} ${(delay + (digits.length - i) * 0.12).toFixed(2)}s backwards">${col}</g></g>`;
  });
  return { svg: out, w: digits.length * w };
}
const ROLL_CSS = '@keyframes roll{from{transform:translateY(0)}}';

const LV_DARK = { NONE: C.ink2, FIRST_QUARTILE: '#3d5216', SECOND_QUARTILE: '#6c9420', THIRD_QUARTILE: '#9fd12d', FOURTH_QUARTILE: C.accent };
function contribGrid(s, { x, y, cell = 13, step = 17.2, levels = LV_DARK, weeks = 52, delay = 0.4, round = 3 }) {
  let out = '';
  const ws = s.weeks.slice(-weeks);
  ws.forEach((w, wi) => {
    for (const d of w.contributionDays) {
      const dow = new Date(`${d.date}T00:00:00Z`).getUTCDay();
      out += `<rect x="${(x + wi * step).toFixed(1)}" y="${(y + dow * step).toFixed(1)}" width="${cell}" height="${cell}" rx="${round}" fill="${levels[d.contributionLevel] || levels.NONE}" class="fb" style="animation:pop .5s ${EASE} ${(delay + wi * 0.022 + dow * 0.01).toFixed(3)}s backwards"/>`;
    }
  });
  const today = ws.at(-1).contributionDays.at(-1);
  const tdow = new Date(`${today.date}T00:00:00Z`).getUTCDay();
  out += `<rect x="${(x + (ws.length - 1) * step - 2).toFixed(1)}" y="${(y + tdow * step - 2).toFixed(1)}" width="${cell + 4}" height="${cell + 4}" rx="${round + 1}" stroke="${levels === LV_DARK ? C.accent : C.ink}" stroke-width="1.5" style="animation:blink 1s steps(1) 2s infinite"/>`;
  return out;
}

// ---------- Blocs ----------

function equalizer({ x, y, cols = 22, rows = 7, step = 13, seed = 7, off = C.ink3, top = '#fff', on = C.accent, id = 'eq' }) {
  let out = '';
  let s = seed;
  const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  for (let c = 0; c < cols; c++) {
    const cx = x + c * step;
    const lv = Array.from({ length: 6 }, () => 1 + Math.floor(rnd() * rows));
    lv.push(lv[0]);
    const hs = lv.map(v => v * step).join(';');
    const ys = lv.map(v => y + rows * step - v * step).join(';');
    const dur = (1.1 + rnd() * 1.1).toFixed(2);
    out += `<clipPath id="${id}${c}"><rect x="${cx - 6}" y="${y}" width="12" height="${rows * step}"><animate attributeName="height" values="${hs}" dur="${dur}s" repeatCount="indefinite" calcMode="discrete"/><animate attributeName="y" values="${ys}" dur="${dur}s" repeatCount="indefinite" calcMode="discrete"/></rect></clipPath>`;
    let dim = '', lit = '';
    for (let r = 0; r < rows; r++) {
      const cy = y + r * step + step / 2;
      dim += `<rect x="${cx - 4}" y="${cy - 4}" width="8" height="8" rx="1.5" fill="${off}"/>`;
      lit += `<rect x="${cx - 4}" y="${cy - 4}" width="8" height="8" rx="1.5" fill="${r < Math.ceil(rows / 4) ? top : on}"/>`;
    }
    out += `${dim}<g clip-path="url(#${id}${c})">${lit}</g>`;
  }
  return out;
}

const spotiImg = () => fs.readFileSync(new URL(FEATURED.image, OUT)).toString('base64');

function marquee(file, words, { theme = 'lime', h = 56, size = 15, speed = 60, standalone = true } = {}) {
  const t = THEMES[theme];
  const unit = words.map(w => `${w.toUpperCase()}  ·  `).join('');
  const uw = measure(unit, 'mono500', size, 0.08);
  const css = `@keyframes mq{to{transform:translateX(-${uw.toFixed(1)}px)}}`;
  const row = `<g style="animation:mq ${(uw / speed).toFixed(1)}s linear infinite">${[0, 1, 2].map(k => text(unit, { x: (k * uw).toFixed(1), y: h / 2 + size * 0.36, size, cls: 'm5', fill: t.fg, tracking: 0.08 })).join('')}</g>`;
  if (!standalone) return { row, css };
  const body = `<clipPath id="c"><rect width="${W}" height="${h}" rx="${h / 2}"/></clipPath><g clip-path="url(#c)"><rect width="${W}" height="${h}" fill="${t.bg}"/>${row}</g>`;
  write(file, svg(W, h, body, { css, fonts: ['mono500'], title: words.join(', ') }));
}

// ---------- Intro ----------

function pixelHero(file, stats) {
  const h = 520, word = 'CODEALUXZ';
  const step = 15.6, cell = 12;
  const cols = word.length * 6 - 1;
  const x0 = (W - cols * step) / 2 + (step - cell) / 2;
  const y0 = 150;
  let grid = '', lit = '';
  let s = 11;
  const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  for (let r = -2; r < 9; r++) for (let c = -1; c <= cols; c++) {
    grid += `<rect x="${(x0 + c * step + cell / 2 - 1.5).toFixed(1)}" y="${(y0 + r * step + cell / 2 - 1.5).toFixed(1)}" width="3" height="3" fill="${C.ink3}"/>`;
  }
  [...word].forEach((ch, li) => {
    PIXEL_FONT[ch].forEach((row, r) => [...row].forEach((v, c) => {
      if (v !== '#') return;
      const x = x0 + (li * 6 + c) * step, y = y0 + r * step;
      const d = 0.3 + li * 0.09 + rnd() * 0.5;
      const sparkle = rnd() < 0.08;
      lit += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${cell}" height="${cell}" rx="2" fill="${C.accent}" class="fb" style="animation:drop .7s ${EASE} ${d.toFixed(2)}s backwards${sparkle ? `, flashW ${(2.5 + rnd() * 3).toFixed(1)}s steps(1) ${(d + 1.5).toFixed(2)}s infinite` : ''}"/>`;
    }));
  });
  const sub = splitTitle(["Je conçois des sites, des apps et des jeux web", "qui marquent les esprits."], { x: W / 2, y: 340, size: 30, lh: 38, fill: '#fff', delay: 1.4, anchor: 'middle', highlight: new Set(['marquent', 'les', 'esprits']) });
  const mq = marquee(null, ['Insert coin', 'Sites', 'Apps web', 'Jeux web', 'Design', 'Motion', '3D', 'Teuf garantie'], { theme: 'lime', h: 48, size: 13, standalone: false });
  const body = `<clipPath id="c"><rect width="${W}" height="${h}" rx="22"/></clipPath><g clip-path="url(#c)">
<rect width="${W}" height="${h}" fill="${C.ink}"/>
${monoLabel('(00) Player 1 · Codealuxz', { x: 52, y: 56, fill: '#fff', delay: 0.1 })}
${monoLabel(`Score ${stats.total} · Lvl 99`, { x: W - 52, y: 56, fill: C.accent, anchor: 'end', delay: 0.2 })}
${grid}${lit}
${sub.svg}
<g transform="translate(0 ${h - 48})"><rect width="${W}" height="48" fill="${C.accent}"/>${mq.row}</g>
</g>`;
  const css = `${mq.css}@keyframes drop{from{opacity:0;transform:translateY(-60px)}}@keyframes flashW{0%,90%{fill:${C.accent}}91%,100%{fill:#fff}}`;
  write(file, svg(W, h, body, { css, title: 'CODEALUXZ' }));
}

// ---------- Tuiles bento ----------

function bentoAbout(file) {
  const t = THEMES.light, h = 330, pad = 32;
  const st = splitTitle(['Morgan, alias', 'Codealuxz.'], { x: pad, y: 118, size: 44, lh: 48, delay: 0.2, highlight: new Set(['Codealuxz']) });
  const para = paragraph('Développeur web full-stack et designer en France. Du design à la mise en ligne, tout est fait maison et auto-hébergé.', { x: pad, y: 196, size: 15.5, lh: 23, maxW: HALF - pad * 2, fill: t.muted, delay: 0.6 });
  const tags = tagRow(['Full-stack', 'Design', 'Motion', '3D'], { x: pad, y: h - pad - 26, maxW: 420, t, delay: 0.8 });
  const body = `${frame(HALF, h, t)}${monoLabel('(01) À propos', { x: pad, y: 46, fill: t.fg })}${logo(HALF - pad - 30, 26, 30, C.ink, anim('pop', 0.6, 0.3))}${st.svg}${para.svg}${tags.svg}`;
  write(file, svg(HALF, h, body, { title: 'Morgan, alias Codealuxz' }));
}

function bentoPlaying(file) {
  const h = 330, pad = 28;
  const body = `${frame(HALF, h, THEMES.dark)}
<clipPath id="art"><rect x="${pad}" y="${pad}" width="${HALF - pad * 2}" height="150" rx="14"/></clipPath>
<g clip-path="url(#art)"><image href="data:image/jpeg;base64,${spotiImg()}" x="${pad}" y="${pad}" width="${HALF - pad * 2}" height="150" preserveAspectRatio="xMidYMin slice" class="fb" style="transform-origin:center;animation:drift 8s ease-in-out infinite alternate"/></g>
<g style="${anim('rise', 0.7, 0.6)}"><rect x="${pad + 12}" y="${pad + 12}" width="118" height="30" rx="15" fill="${C.accent}"/><circle cx="${pad + 28}" cy="${pad + 27}" r="4" fill="${C.ink}" style="animation:pulse 1.2s ease-in-out infinite"/>${text('EN LECTURE', { x: pad + 40, y: pad + 31, size: 10, cls: 'm5', fill: C.ink, tracking: 0.08 })}</g>
${monoLabel('01 — Projet phare', { x: pad, y: 214, fill: C.mutedDark, size: 10 })}
${splitTitle(['SpotiRust'], { x: pad, y: 254, size: 36, lh: 36, fill: '#fff', delay: 0.3 }).svg}
${text('Client Spotify de bureau en Rust', { x: pad, y: 282, size: 14, fill: C.mutedDark, style: anim('rise', 0.8, 0.5) })}
${equalizer({ x: HALF - pad - 13 * 9, y: 238, cols: 10, rows: 4, step: 13, id: 'bq' })}
<rect x="${pad}" y="${h - 22}" width="${HALF - pad * 2}" height="3" rx="1.5" fill="${C.ink3}"/><rect x="${pad}" y="${h - 22}" width="${HALF - pad * 2}" height="3" rx="1.5" fill="#fff" class="fb" style="transform-origin:left;animation:prog 14s linear infinite"/>`;
  write(file, svg(HALF, h, body, { css: '@keyframes prog{from{transform:scaleX(0)}to{transform:scaleX(1)}}', title: 'SpotiRust, client Spotify de bureau en Rust' }));
}

function bentoStat(file, value, label, theme, extra = '') {
  const t = THEMES[theme], h = 200, pad = 28;
  const od = odometer(value, { x: pad, y: 130, size: 62, fill: t.fg, delay: 0.3, id: 'b' });
  const body = `${frame(THIRD, h, t)}${monoLabel(label, { x: pad, y: 44, fill: t.muted, size: 10 })}${od.svg}${extra}${monoLabel(`MAJ ${stamp()}`, { x: pad, y: h - 26, fill: t.muted, size: 9.5, delay: 0.6 })}`;
  write(file, svg(THIRD, h, body, { css: ROLL_CSS, fonts: ['sans500', 'mono500'], title: `${value} ${label}` }));
}

function bentoProject(p, i) {
  const themes = ['dark', 'light', 'lime', 'light', 'dark', 'lime'];
  const theme = themes[i % themes.length];
  const t = THEMES[theme], h = 320, pad = 26;
  const on = theme === 'dark' ? C.accent : C.ink;
  const off = theme === 'dark' ? C.ink3 : theme === 'lime' ? 'rgba(11,11,12,.22)' : '#cfd0c9';
  const body = `${frame(THIRD, h, t)}
${monoLabel(p.num, { x: pad, y: 42, fill: t.muted, size: 10.5 })}
${arrowBadge(THIRD - 40, 38, t, i, 16)}
${dotMatrix(p.picto, { x: (THIRD - 13 * 14) / 2 + 6, y: 84, step: 14, r: 4.4, on, off, delay: 0.2, blinkSeed: i + 5 })}
${splitTitle([p.name], { x: pad, y: 250, size: p.name.length > 12 ? 24 : 28, lh: 28, fill: t.fg, delay: 0.4 }).svg}
${monoLabel(`${p.kind} · ${p.tags[0]}`, { x: pad, y: 282, fill: t.muted, size: 10, delay: 0.6 })}`;
  write(`project-${p.slug}.svg`, svg(THIRD, h, body, { title: `${p.name} : ${p.desc}` }));
}

function bentoContact(file) {
  const t = THEMES.lime, h = 260, pad = 32;
  const body = `${frame(HALF, h, t)}
${monoLabel('(05) Contact', { x: pad, y: 46, fill: C.ink })}
${splitTitle(['Un projet', 'en tête ?'], { x: pad, y: 118, size: 46, lh: 50, fill: C.ink, delay: 0.2 }).svg}
${pill('contact@codealuxz.fr  →', { x: pad, y: h - pad - 38, h: 38, size: 11.5, fill: C.ink, stroke: 'none', color: '#fff', delay: 0.7 }).svg}
${arrowBadge(HALF - 48, 46, t, 0, 22)}`;
  write(file, svg(HALF, h, body, { title: 'Un projet en tête ? contact@codealuxz.fr' }));
}

function bentoSocials(file) {
  const t = THEMES.dark, h = 260, pad = 32;
  const rows = [['Portfolio', 'codealuxz.fr'], ['Projets', 'all.codealuxz.fr'], ['Instagram', '@codealuxz2'], ['TikTok', '@codealuxz.exe']];
  const list = rows.map(([k, v], i) => `${text(k.toUpperCase(), { x: pad, y: 104 + i * 38, size: 10.5, cls: 'm5', fill: C.mutedDark, tracking: 0.08, style: anim('fade', 0.5, 0.3 + i * 0.08) })}${text(v, { x: HALF - pad, y: 104 + i * 38, size: 16, cls: 's5', fill: '#fff', anchor: 'end', style: anim('rise', 0.7, 0.3 + i * 0.08) })}<rect x="${pad}" y="${116 + i * 38}" width="${HALF - pad * 2}" height="1" fill="${C.lineDark}"/>`).join('');
  const body = `${frame(HALF, h, t)}${monoLabel('(06) Me trouver', { x: pad, y: 46, fill: '#fff' })}<circle cx="${HALF - pad - 4}" cy="42" r="4" fill="${C.accent}" style="animation:pulse 1.4s ease-in-out infinite"/>${list}`;
  write(file, svg(HALF, h, body, { title: 'Me trouver : codealuxz.fr, Instagram, TikTok' }));
}

function bentoGrid(file, s) {
  const t = THEMES.dark, pad = 32, step = 17.2;
  const h = 7 * step + 120;
  const body = `${frame(W, h, t)}
${monoLabel('(04) 365 jours de code', { x: pad, y: 46, fill: '#fff' })}
${monoLabel(`${s.total} contributions · ${s.activeDays} jours actifs · série record ${s.best} j`, { x: W - pad, y: 46, fill: C.mutedDark, anchor: 'end', size: 10.5, delay: 0.2 })}
${contribGrid(s, { x: pad + 20, y: 76 })}`;
  write(file, svg(W, h, body, { title: `${s.total} contributions sur un an` }));
}

function bentoStackStrip(file) {
  const h = 120, size = 44, gap = 26;
  const unitW = STACK.length * (size + gap);
  const icons = k => STACK.map((st, i) => `<g transform="translate(${k * unitW + i * (size + gap)} ${(h - size) / 2}) scale(${size / 24})"><path d="${iconPath(st.icon)}" fill="${i % 4 === 0 ? C.accent : '#fff'}"/></g>`).join('');
  const css = `@keyframes mq{to{transform:translateX(-${unitW}px)}}`;
  const body = `<clipPath id="c"><rect width="${W}" height="${h}" rx="22"/></clipPath><g clip-path="url(#c)"><rect width="${W}" height="${h}" fill="${C.ink2}"/><g style="animation:mq ${(unitW / 50).toFixed(1)}s linear infinite">${icons(0)}${icons(1)}</g></g>`;
  write(file, svg(W, h, body, { css, fonts: [], title: `Stack : ${STACK.map(s => s.name).join(', ')}` }));
}

// ---------- Orchestration ----------

fs.mkdirSync(OUT, { recursive: true });
const stats = await fetchStats();

if (process.argv[2] !== 'stats') {
  bentoAbout('about.svg');
  bentoPlaying('spotirust.svg');
  PROJECTS.forEach(bentoProject);
  bentoContact('contact.svg');
  bentoSocials('socials.svg');
  bentoStackStrip('stack.svg');
}

pixelHero('hero.svg', stats);
bentoStat('stat-contributions.svg', stats.total, 'Contributions / an', 'lime');
bentoStat('stat-days.svg', stats.activeDays, 'Jours actifs', 'dark');
bentoStat('stat-streak.svg', stats.best, 'Série record (jours)', 'light');
bentoGrid('activity.svg', stats);
