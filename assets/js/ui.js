/* Small helpers shared by all views. */
import { ERAS, backdrop, ownBackdrop, paperStyle, era as eraOf } from './paper.js';

export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export const pick = (list) => list[Math.floor(Math.random() * list.length)];

const files = new Map();
export function json(url) {
  if (!files.has(url)) {
    files.set(url, fetch(url).then((r) => {
      if (!r.ok) throw new Error(`${r.status} ${url}`);
      return r.json();
    }).catch((e) => { files.delete(url); throw e; }));
  }
  return files.get(url);
}
export const at = (base, path) => new URL(path, `${location.origin}${base}`).pathname;

export const store = {
  get(k, d) { try { return localStorage.getItem(k) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};

// Which paper a character gets. The wall always uses the automatic choice, the studio follows the visitor's.
export const skins = () => json('/bots/data/skins.json');
export const weaponSkins = () => json('/weapons/data/skins.json');
export const autoTone = (table, era, id) => table[era]?.[id]?.paper || 'grey';
export function studioPaper(table, era, id) {
  const want = store.get('paper', 'auto');
  if (want.startsWith('#')) return ownBackdrop(want);
  return backdrop(era, want === 'auto' ? autoTone(table, era, id) : want);
}

export const figure = (era, id) => `/bots/${era}/img/figures/${id}.webp`;
export const botUrl = (era, id) => `/bots/${era}/#bot=${id}`;
export const weaponImg = (era, id) => `/weapons/${era}/img/${id}.webp`;
export const weaponUrl = (era, id) => `/weapons/${era}/#weapon=${id}`;
// "Gina (Prisoner 849)" reads better as a name and a line below it.
export const splitName = (name) => {
  const m = /^(.*?)\s*\((.*)\)$/.exec(name);
  return m ? [m[1], m[2]] : [name, ''];
};

export function tile(table, era, bot, { game = false } = {}) {
  const e = eraOf(era);
  return `<a class="tile" href="${botUrl(era, bot.id)}" data-key="${esc(`${bot.name} ${bot.team} ${e.name}`.toLowerCase())}" data-team="${esc(bot.team)}" data-era="${era}"
    style="${paperStyle(backdrop(era, autoTone(table, era, bot.id)))}"><img src="${figure(era, bot.id)}" width="300" height="400" loading="lazy" alt="">
    <span>${esc(splitName(bot.name)[0])}${game ? `<small>${e.name}, ${e.year}</small>` : ''}</span></a>`;
}

export function weaponTile(table, era, w, { game = false } = {}) {
  const e = eraOf(era);
  return `<a class="tile w-tile" href="${weaponUrl(era, w.id)}" data-key="${esc(`${w.name} ${w.role} ${e.name} ${e.year}`.toLowerCase())}" data-role="${esc(w.role)}" data-era="${era}"
    style="${paperStyle(backdrop(era, autoTone(table, era, w.id)))}"><img src="${weaponImg(era, w.id)}" width="420" height="280" loading="lazy" alt="">
    <span>${esc(w.name)}<small>${game ? `${e.name}, ${e.year}` : esc(w.role)}</small></span></a>`;
}

// A waveform as one path, so a row of them stays cheap.
export function wave(values, bar = 0.62) {
  const top = Math.max(...values, 0.01), n = values.length;
  const d = values.map((v, i) => {
    const h = Math.max(0.05, v / top) * 48;
    return `M${(i + (1 - bar) / 2).toFixed(2)} ${(50 - h).toFixed(1)}h${bar}v${(h * 2).toFixed(1)}h-${bar}z`;
  }).join('');
  return `<svg class="wave" viewBox="0 0 ${n} 100" preserveAspectRatio="none" aria-hidden="true"><path d="${d}"/></svg>`;
}

export const ICON = {
  play: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.5v17l14-8.5z"/></svg>',
  pause: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h5v16H5zM14 4h5v16h-5z"/></svg>',
};

export const eraNav = (kind, current) => `<nav class="eras" aria-label="Games">
  <a href="/${kind}/"${current ? '' : ' aria-current="page"'}>All</a>
  ${ERAS.map((e) => `<a href="/${kind}/${e.id}/"${e.id === current ? ' aria-current="page"' : ''}>${e.name}<small>${e.year}</small></a>`).join('')}</nav>`;

// Voice files were named by hand and by script; only show a line if it reads like one.
export const line = (text) => (/\d|_/.test(text || '') || !text ? '' : text.trim().replace(/ [B-Z](?=[!.]?$)/, ''));
