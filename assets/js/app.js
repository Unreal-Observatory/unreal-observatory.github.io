/* Unreal Observatory: router, page colour and search. Pages are in views/. */
import { backdrop, wear } from './paper.js';
import { $, $$, esc, json, botUrl, weaponUrl, splitName } from './ui.js';
import { era as eraOf } from './paper.js';
import { startPlayer, clip, playSong, allSongs, stop } from './player.js';

const VIEWS = {
  home: () => import('./views/home.js'),
  roster: () => import('./views/roster.js'),
  bots: () => import('./views/bots.js'),
  armory: () => import('./views/armory.js'),
  weapons: () => import('./views/weapons.js'),
  sounds: () => import('./views/sounds.js'),
  themes: () => import('./views/themes.js'),
};
const GAME = /^\/(bots|weapons|sounds)\/(unreal|ut99|ut2003|ut2004|ut3|ut4)\/$/;
function match(path) {
  const p = path.replace(/index\.html$/, '');
  if (p === '/') return { view: 'home' };
  if (p === '/bots/') return { view: 'roster' };
  if (p === '/weapons/') return { view: 'armory' };
  if (p === '/sounds/') return { view: 'themes' };
  const m = GAME.exec(p);
  return m && { view: m[1], era: m[2] };
}

export function pageColour(b) {
  wear(document.documentElement, b);
  $('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--paper').trim() || '#222';
}

let current = null;
async function show(push) {
  // Links from the first version of the site: /bots/#bot=... meant UT99.
  if (location.pathname === '/bots/' && /^#(bot=|mind-replay|brain-lab|yearbook|versus|film|studio|ledger)/.test(location.hash)) {
    history.replaceState(null, '', `/bots/ut99/${location.hash}`);
  }
  if (location.pathname === '/bots/' && location.hash === '#legends') history.replaceState(null, '', '/#returning');
  const r = match(location.pathname);
  if (!r) return;
  const key = `${r.view}/${r.era || ''}`;
  if (current?.key === key) { current.hash?.(location.hash); return; }
  current?.abort.abort();
  const abort = new AbortController();
  const mine = (current = { key, abort });
  const main = $('#main');
  document.body.dataset.view = r.view;
  $$('.top nav a').forEach((a) => {
    if (location.pathname.startsWith(a.pathname)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  try {
    const { default: mount } = await VIEWS[r.view]();
    if (mine !== current) return;
    const root = document.createElement('div');
    root.className = `view v-${r.view}`;
    const api = await mount(root, { era: r.era, signal: abort.signal, hash: location.hash, colour: pageColour, attach: () => main.replaceChildren(root) });
    if (mine !== current) return;
    if (!root.isConnected) main.replaceChildren(root);
    if (push) { scrollTo(0, 0); $('h1', root)?.setAttribute('tabindex', '-1'); $('h1', root)?.focus({ preventScroll: true }); }
    const here = $('.eras [aria-current]', root);
    if (here) here.parentElement.scrollLeft = here.offsetLeft - here.parentElement.clientWidth / 2 + here.clientWidth / 2;
    mine.hash = api?.hash || jump;
    if (api?.title) document.title = `${api.title} | Unreal Observatory`;
    mine.hash(location.hash, true);
    document.documentElement.dataset.ready = key;
  } catch (err) {
    console.error(err);
    main.innerHTML = '<div class="view plain"><h1>This page did not load</h1><p>Some of its files could not be fetched. <a href="">Try again</a></p></div>';
  }
}
export function jump(hash) {
  const el = /^#[\w-]+$/.test(hash) && document.getElementById(hash.slice(1));
  if (el) el.scrollIntoView();
}
export function go(url) {
  const u = new URL(url, location.href);
  if (u.href === location.href) return;
  const samePage = u.pathname === location.pathname;
  history.pushState(null, '', u);
  show(!samePage);
  if (!samePage) window.goatcounter?.count?.({ path: location.pathname });
}

document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href]');
  if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target) return;
  if (a.origin !== location.origin || !match(a.pathname)) return;
  e.preventDefault();
  $('#find')?.close();
  go(a.href);
});
addEventListener('popstate', () => show(false));

/* ---------- Search ---------- */
let index;
async function buildIndex() {
  const [b, w, s, songs] = await Promise.all([json('/bots/data/hub-index.json'), json('/weapons/data/armory.json'), json('/sounds/data/hub-index.json'), allSongs()]);
  const col = Object.fromEntries(s.announcerColumns.map((c) => [c.id, `${c.era} announcer, ${c.voice}`]));
  index = [
    ...b.bots.map((x) => ({ t: splitName(x.name)[0], s: `${x.team}, ${x.eraLabel}`, k: `${x.name} ${x.team} ${x.eraLabel} ${x.era}`, href: botUrl(x.era, x.id) })),
    ...w.weapons.map((x) => ({ t: x.name, s: `${x.role} weapon, ${eraOf(x.era).name}`, k: `${x.name} ${x.role} weapon ${eraOf(x.era).name} ${x.era}`, href: weaponUrl(x.era, x.id) })),
    ...songs.map((x, i) => ({ t: x.title, s: `${x.composer}, ${s.tracks[i].eraLabel}`, k: `${x.title} ${x.composer} ${s.tracks[i].eraLabel} ${s.tracks[i].maps.join(' ')} ${s.tracks[i].file}`, act: () => playSong(x, songs) })),
    ...s.announcerShowdown.flatMap((r) => Object.entries(r.clips).map(([c, f]) => ({ t: r.label, s: col[c], k: `${r.id} ${r.label} ${col[c]}`, act: () => clip(`/sounds/${f}`) }))),
    { t: 'Stop the music', s: 'Player', k: 'stop silence quiet', act: stop },
  ].map((x) => ({ ...x, k: x.k.toLowerCase() }));
}
function search(q) {
  // Old console commands still work: "play foregone", "open xan".
  const words = q.toLowerCase().replace(/^(play|open|goto|warp)\s+/, '').split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  // Anywhere in the name, but only at the start of a word elsewhere: "xan" is not Alexander.
  const starts = words.map((w) => new RegExp(`(^|[^a-z0-9])${w.replace(/[^\w]/g, '\\$&')}`));
  return index.map((x) => {
    const t = x.t.toLowerCase();
    let n = 0;
    for (const [i, w] of words.entries()) {
      if (!t.includes(w) && !starts[i].test(x.k)) return null;
      n += t.startsWith(w) ? 3 : t.includes(w) ? 2 : 1;
    }
    return { x, n };
  }).filter(Boolean).sort((a, b) => b.n - a.n).slice(0, 40).map((r) => r.x);
}
let hits = [];
async function openSearch() {
  const d = $('#find'), input = $('input', d);
  if (!d.open) d.showModal();
  input.value = '';
  input.focus();
  $('ul', d).innerHTML = '';
  if (!index) await buildIndex().catch(() => { $('ul', d).innerHTML = '<li class="none">The search index did not load.</li>'; });
  if (input.value) list();
}
function list() {
  const d = $('#find'), q = $('input', d).value;
  if (!index) return;
  hits = search(q);
  $('ul', d).innerHTML = hits.map((h, i) => `<li>${h.href ? `<a href="${h.href}">` : `<button data-hit="${i}">`}<b>${esc(h.t)}</b><span>${esc(h.s)}</span>${h.href ? '</a>' : '</button>'}</li>`).join('')
    || (q.trim() ? '<li class="none">Nothing found. Try a name, a team, a composer or a map.</li>' : '');
}
function startSearch() {
  const d = $('#find');
  $('input', d).addEventListener('input', list);
  d.addEventListener('click', (e) => {
    if (e.target === d) d.close();
    const b = e.target.closest('[data-hit]');
    if (b) hits[b.dataset.hit].act();
  });
  d.addEventListener('keydown', (e) => {
    const rows = $$('li a, li button', d), i = rows.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); (rows[i + 1] || rows[0])?.focus(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); (i > 0 ? rows[i - 1] : $('input', d)).focus(); }
    if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); rows[0]?.click(); }
  });
  $('.search').addEventListener('click', openSearch);
  document.addEventListener('keydown', (e) => {
    const typing = e.target.closest?.('input, select, textarea');
    if ((e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey)) || (!typing && !e.ctrlKey && !e.altKey && (e.key === '/' || e.key === '~' || e.key === '`'))) {
      e.preventDefault();
      if (d.open) d.close(); else openSearch();
    }
  });
}

pageColour(backdrop(match(location.pathname)?.era || 'ut2003', 'dark'));
startPlayer();
startSearch();
show(false);
