#!/usr/bin/env node
/* Writes the HTML file of every address. The pages are drawn by assets/js/app.js; these files hold what search engines,
 * link previews and visitors without JavaScript need, and the right first colour.
 * Usage: node scripts/build-pages.mjs */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { ROOT } from './chrome.mjs';
import { ERAS, backdrop, paperStyle } from '../assets/js/paper.js';

const SITE = 'https://unreal-observatory.github.io';
const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const bots = read('bots/data/hub-index.json').totals, weapons = read('weapons/data/armory.json').totals, music = read('sounds/data/hub-index.json');
const updated = new Date().toISOString().slice(0, 10);
// One version for all scripts and styles, so a visitor never mixes old and new files.
const list = (d) => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? list(`${d}/${f.name}`) : `${d}/${f.name}`));
const files = [...list('assets/js'), 'assets/css/site.css'].filter((f) => !f.endsWith('portal-nav.js')).sort();
const version = crypto.createHash('sha256').update(files.map((f) => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('')).digest('hex').slice(0, 8);

const pages = [
  { to: '/', title: 'Unreal Observatory', desc: `${bots.bots} fighters and monsters, ${weapons.weapons} weapons and ${music.totals.uniqueTracks} unique pieces of music from six Unreal games, 1998 to 2016. Turn them, pose them, hear them talk, and put the music on.`, img: '/bots/img/og.jpg', c: ['ut2003', 'dark'] },
  { to: '/bots/', title: `All ${bots.bots} bots and monsters`, desc: `Every opponent from Unreal, UT99, UT2003, UT2004, UT3 and UT4 in 3D, with poses, voices, 4v4 squad builder and their real bot settings.`, img: '/bots/img/og.jpg', c: ['ut3', 'grey'] },
  { to: '/weapons/', title: `All ${weapons.weapons} weapons`, desc: `Every third-person weapon across six Unreal games in 3D, with fire sounds, damage calculators and cross-game weapon lineages.`, img: '/weapons/img/og.jpg', c: ['ut99', 'dark'] },
  { to: '/sounds/', title: 'Music from six Unreal games', desc: `All ${music.totals.uniqueTracks} unique pieces of music (${music.totals.trackSlots} across six games) in full, plus announcers, ${music.totals.voiceLines} voice lines and the weapon sounds.`, img: '/sounds/img/og.jpg', c: ['ut2003', 'dark'] },
  ...ERAS.map((e) => {
    const n = read(`bots/${e.id}/data/bots.json`).bots.length;
    return { to: `/bots/${e.id}/`, title: `${e.long}: ${n} ${e.id === 'unreal' ? 'bots and monsters' : 'bots'} in 3D`, desc: `All ${n} characters of ${e.long} (${e.year}) in 3D: turn them, pose them, look at their hitbox, hear their taunts and try how their bots think.`, img: `/bots/${e.id}/img/og.jpg`, c: [e.id, 'grey'] };
  }),
  ...ERAS.map((e) => {
    const n = read(`bots/${e.id}/data/weapons.json`).weapons.length;
    return { to: `/weapons/${e.id}/`, title: `${e.long}: ${n} weapons in 3D`, desc: `All ${n} weapons of ${e.long} (${e.year}) in 3D: inspect every model, hear its firing sounds, see which bots favour it and test shots-to-frag.`, img: `/weapons/${e.id}/img/og.jpg`, c: [e.id, 'grey'] };
  }),
  ...ERAS.map((e) => {
    const t = music.eras.find((x) => x.id === e.id);
    return { to: `/sounds/${e.id}/`, title: `${e.long}: ${t.tracks} tracks and every voice`, desc: `The complete soundtrack of ${e.long} (${e.year}), ${e.id === 'unreal' ? 'its creatures' : 'its announcer'}, ${t.voiceLines} voice lines and ${t.sfx} weapon and item sounds.`, img: e.id === 'ut99' ? '/sounds/ut99/img/og.jpg' : '/sounds/img/og.jpg', c: [e.id, 'dark'] };
  }),
];

const shell = (p, body, extra = '') => {
  const full = p.to === '/' ? 'Unreal Observatory: bots, weapons and music from six Unreal games' : `${p.title} | Unreal Observatory`;
  const b = backdrop(...p.c);
  return `<!doctype html>
<html lang="en" style="${paperStyle(b)};color-scheme:${b.bright ? 'light' : 'dark'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(full)}</title>
<meta name="description" content="${esc(p.desc)}">
<meta property="og:site_name" content="Unreal Observatory">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(p.title)}">
<meta property="og:description" content="${esc(p.desc)}">
<meta property="og:url" content="${SITE}${p.to}">
<meta property="og:image" content="${SITE}${p.img}?v=3">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="${paperStyle(b).match(/#\w+/)[0]}">
${extra || `<link rel="canonical" href="${SITE}${p.to}">`}
<link rel="icon" href="/assets/img/favicon-64.png" type="image/png">
<link rel="apple-touch-icon" href="/assets/img/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@600;700&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400&display=swap">
<link rel="stylesheet" href="/assets/css/site.css?v=${version}">
<script type="importmap">${JSON.stringify({ imports: Object.fromEntries(files.filter((f) => f.endsWith('.js')).map((f) => [`/${f}`, `/${f}?v=${version}`])) })}</script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="top">
  <a class="home" href="/"><img src="/assets/img/logo-96.png" width="40" height="40" alt=""><span>Unreal Observatory</span></a>
  <nav aria-label="Main"><a href="/bots/">Bots</a><a href="/weapons/">Weapons</a><a href="/sounds/">Sounds</a></nav>
  <button class="search">Search</button>
</header>
<main id="main">
<div class="view plain">${body}</div>
</main>
<footer>
  <div>
    <p>A fan project. Unreal and Unreal Tournament, their characters, music and sounds belong to Epic Games and Digital Extremes. This site is not connected to either.</p>
    <p>Music by Alexander Brandon, Michiel van den Bos, Andrew Sega, Dan Gardopée, Peter Hajba, Kevin Riepl, Starsky Partridge, Jesper Kyd, Rom Di Prisco and others named with each track.</p>
    <p><small>Updated ${updated}</small></p>
  </div>
  <nav aria-label="More"><a href="https://bustacell.github.io/">bustacell.github.io</a><a href="https://bustacell.github.io/toolkit/">Unreal AI Toolkits</a><a href="https://bustacell.github.io/map-atlas/">Map Atlas</a><a href="https://github.com/Unreal-Observatory/unreal-observatory.github.io">GitHub</a></nav>
</footer>
<div id="player" role="region" aria-label="Music player" hidden></div>
<dialog id="find" aria-label="Search"><input type="search" placeholder="A bot, a weapon, a track, an announcer word" autocomplete="off"><ul></ul></dialog>
<script type="module" src="/assets/js/app.js?v=${version}"></script>
<script data-goatcounter="https://bustacell.goatcounter.com/count" async src="https://gc.zgo.at/count.js"></script>
</body>
</html>
`;
};
const put = (to, html) => {
  const f = path.join(ROOT, to.endsWith('.html') ? to : `${to}index.html`);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, html);
};
for (const p of pages) {
  put(p.to, shell(p, `<h1>${esc(p.title)}</h1><p>${esc(p.desc)}</p><noscript><p>The characters, the music and the search need JavaScript.</p></noscript>`));
}
put('/404.html', shell({ ...pages[0], title: 'Nothing here', c: ['ut3', 'dark'] }, '<h1>Nothing here</h1><p>This address does not exist. <a href="/bots/">All bots</a>, <a href="/weapons/">all weapons</a>, <a href="/sounds/">all sounds</a> or <a href="/">the start page</a>.</p>', '<meta name="robots" content="noindex">'));
put('/audio/', `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Unreal Observatory: Sounds</title><meta name="robots" content="noindex">
<link rel="canonical" href="${SITE}/sounds/"><meta http-equiv="refresh" content="0; url=/sounds/">
<script>location.replace('/sounds/' + location.hash)</script></head><body><a href="/sounds/">Sounds</a></body></html>
`);
console.log(`${pages.length} pages, 404 and /audio/ written, version ${version}`);
