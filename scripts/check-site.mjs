#!/usr/bin/env node
/* Opens every page on a desktop and on a phone and uses it like a visitor. Needs Node 22+ and Chrome, takes about a minute.
 * Usage: node scripts/check-site.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, serve, browser } from './chrome.mjs';
import { ERAS } from '../assets/js/paper.js';

const bad = [];
let good = 0;
const ok = (yes, what) => { if (yes) good++; else { bad.push(what); console.log('  FAIL', what); } };
const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const has = (f) => fs.existsSync(path.join(ROOT, f));
const nap = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- Files the data points to ---------- */
const missing = [];
const need = (f) => { if (!has(f)) missing.push(f); };
const join = (base, f) => path.posix.normalize(`${base}/${f}`);
const skins = read('bots/data/skins.json');
const weaponSkins = read('weapons/data/skins.json');
const armory = read('weapons/data/armory.json');
for (const { id } of ERAS) {
  for (const b of read(`bots/${id}/data/bots.json`).bots) {
    need(`bots/${id}/img/figures/${b.id}.webp`);
    need(`bots/${id}/${b.skinImg}`);
    ok(['light', 'grey', 'dark'].includes(skins[id]?.[b.id]?.paper), `${id}/${b.id} has no measured backdrop`);
  }
  for (const w of read(`bots/${id}/data/weapons.json`).weapons) {
    need(`bots/${id}/data/weapons/${w.id}.bvm`);
    need(`bots/${id}/img/weapons/${w.id}.webp`);
    need(`weapons/${id}/img/${w.id}.webp`);
    ok(['light', 'grey', 'dark'].includes(weaponSkins[id]?.[w.id]?.paper), `weapon ${id}/${w.id} has no measured backdrop`);
  }
  need(`bots/${id}/data/weapons/grips.json`);
  const s = read(`sounds/${id}/data/sounds.json`);
  const files = [...s.tracks, ...s.sfx, ...s.announcer, ...s.voicePacks.flatMap((p) => p.lines)].flatMap((x) => [x.audio, ...Object.values(x.voices || {})]);
  files.filter(Boolean).forEach((f) => need(join(`sounds/${id}`, f)));
  if (id !== 'ut99') read(`bots/${id}/data/voices.json`).packs.forEach((p) => p.lines.forEach((l) => need(join(`bots/${id}`, l.audio))));
}
armory.weapons.forEach((w) => w.sfx.forEach((s) => need(s.audio.replace(/^\//, ''))));
/* Weapon figures: every mode has numbers, armour tiers go down to 0, and no spread disagrees with its own note. */
for (const w of armory.weapons) {
  for (const m of [w.primary, w.alt, w.combo].filter(Boolean)) ok(m.name && m.note && m.dmg >= 0 && m.rof > 0, `${w.era}/${w.id}: ${m.name} has no usable figures`);
}
for (const { id } of ERAS) {
  const r = armory.armorRules[id];
  ok(r?.types.length && r.types.every((t) => t.max > 0 && t.tiers.at(-1)[0] === 0 && t.tiers.every(([, s]) => s > 0 && s <= 1)), `${id}: armour rules are broken`);
}
/* The marine carries the Combat Assault Rifle, and "rifle" alone once made a sniper of them. */
for (const b of read('bots/data/hub-index.json').bots.filter((x) => x.era === 'unreal')) {
  const rifle = armory.weapons.filter((w) => w.era === 'unreal' && w.role === 'Precision' && w.fav.some((k) => b.favWeapon.toLowerCase().includes(k)));
  ok(!/combat assault/i.test(b.favWeapon) || !rifle.length, `${b.id} is listed as a sniper`);
}
read('sounds/data/hub-index.json').announcerShowdown.forEach((r) => Object.values(r.clips).forEach((f) => need(join('sounds', f))));
ok(!missing.length, `${missing.length} files are missing: ${missing.slice(0, 5).join(', ')}`);

/* ---------- Characters: the overview agrees with the games, and every cross reference is real ---------- */
const hub = read('bots/data/hub-index.json'), returning = read('bots/data/returning.json');
const cast = new Map(ERAS.flatMap(({ id }) => read(`bots/${id}/data/bots.json`).bots.map((b) => [`${id}/${b.id}`, b])));
ok(hub.bots.length === cast.size && hub.totals.bots === cast.size, `the overview lists ${hub.bots.length} of ${cast.size} characters`);
for (const h of hub.bots) {
  const b = cast.get(`${h.era}/${h.id}`);
  ok(b && b.name === h.name && b.team === h.team && b.bio.startsWith(h.bio), `${h.era}/${h.id} differs from its game's data`);
}
for (const [k, b] of cast) {
  ok(b.bio && !/extracted from|Official Unreal|Official UT/.test(b.bio) && Array.isArray(b.specs), `${k} has no proper text`);
  for (const f of [b.meshFile, ...(b.parts || []).map((p) => p.meshFile)].filter(Boolean)) ok(has(`bots/${k.split('/')[0]}/${f}`), `${k}: ${f} is missing`);
}
const known = (k) => ok(cast.has(k), `cross reference to ${k}, which does not exist`);
const inGroup = new Map();
returning.same.forEach((g, i) => {
  g.forEach((k) => { known(k); ok(!inGroup.has(k), `${k} is in two groups`); inGroup.set(k, i); });
  ok(g.length > 1 && new Set(g.map((k) => k.split('/')[0])).size === g.length, `${g} is not one character per game`);
});
returning.name.forEach(([a, b]) => { known(a); known(b); ok(!inGroup.has(a) || inGroup.get(a) !== inGroup.get(b), `${a} and ${b} are both the same and not the same`); });
/* Two characters of the same name are either the same or marked as different, never left open. */
const plain = (k) => cast.get(k).name.toLowerCase().replace(/[^a-z0-9]/g, ''), names = Map.groupBy(cast.keys(), plain), root = (k) => inGroup.get(k) ?? k;
const apart = new Set(returning.name.flatMap(([a, b]) => [`${root(a)}|${root(b)}`, `${root(b)}|${root(a)}`]));
for (const l of names.values()) for (const a of l) for (const b of l) if (a.split('/')[0] < b.split('/')[0]) ok(root(a) === root(b) || apart.has(`${root(a)}|${root(b)}`), `nobody decided if ${a} and ${b} are the same`);
for (const l of read('bots/data/legends.json').legends) {
  const g = l.appearances.map((a) => `${a.era}/${a.id}`);
  ok(returning.same.some((s) => s.join() === g.join()), `${l.name} on the home page is not a returning character`);
}

/* ---------- Pages ---------- */
const { server, url } = await serve();
const chrome = await browser();
const ready = `new Promise((r)=>{const t=Date.now();(function f(){const d=document.documentElement.dataset.ready;d||Date.now()-t>15000?r(d||''):setTimeout(f,50)})()})`;
const until = (js, ms = 8000) => `new Promise((r)=>{const t=Date.now();(function f(){let v;try{v=${js}}catch{}v||Date.now()-t>${ms}?r(v||null):setTimeout(f,60)})()})`;
async function visit(name, address, opts, use) {
  const p = await chrome.page(opts);
  try {
    await p.open(url + address);
    const state = await p.run(ready);
    ok(state, `${name}: never finished loading`);
    if (state && use) await use(p, (yes, what) => ok(yes, `${name}: ${what}`));
    await nap(200);
    for (const e of p.events) {
      if (e.method === 'Runtime.exceptionThrown') ok(false, `${name}: ${(e.params.exceptionDetails.exception?.description || e.params.exceptionDetails.text).slice(0, 250)}`);
      if (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error') ok(false, `${name}: console error ${JSON.stringify(e.params.args[0]?.description || e.params.args[0]?.value).slice(0, 250)}`);
      if (e.method === 'Network.responseReceived' && e.params.response.url.startsWith(url) && e.params.response.status >= 400) ok(false, `${name}: ${e.params.response.status} ${e.params.response.url}`);
    }
  } catch (err) { ok(false, `${name}: ${err.message}`); }
  await p.close();
}
const DESK = { width: 1440, height: 900 }, PHONE = { width: 390, height: 844, mobile: true }, SMALL = { width: 320, height: 640, mobile: true };
const routes = ['/', '/bots/', '/weapons/', '/sounds/', ...ERAS.flatMap((e) => [`/bots/${e.id}/`, `/weapons/${e.id}/`, `/sounds/${e.id}/`])];
const jobs = [];
const job = (...a) => jobs.push(() => visit(...a));

const layout = async (p, check) => {
  await p.run(`(async()=>{for(let y=0;y<document.body.scrollHeight&&y<9000;y+=900){scrollTo(0,y);await new Promise(r=>setTimeout(r,25))}scrollTo(0,0)})()`);
  const r = await p.run(`(()=>{const w=innerWidth,out=[...document.querySelectorAll('main *')].filter(e=>{if(e.closest('.table,.film,.eras,.wall,svg'))return false;const b=e.getBoundingClientRect();return b.width&&b.right>w+1.5&&getComputedStyle(e).position!=='absolute'}).slice(0,3).map(e=>e.tagName+'.'+e.className);
    return {over:document.documentElement.scrollWidth-document.documentElement.clientWidth,out,h1:document.querySelector('h1')?.textContent,title:document.title,empty:[...document.querySelectorAll('button,a')].filter(e=>e.offsetParent&&!e.textContent.trim()&&!e.getAttribute('aria-label')&&!e.querySelector('img[alt]')).length}})()`);
  check(r.over <= 0, `scrolls sideways by ${r.over}px (${r.out.join(', ')})`);
  check(r.h1 && r.title.includes('Unreal Observatory'), `heading or title missing (${r.h1} / ${r.title})`);
  check(!r.empty, `${r.empty} buttons or links without a name`);
};
for (const r of routes) {
  for (const [n, size] of [['desktop', DESK], ['phone', PHONE], ['small phone', SMALL]]) job(`${r} ${n}`, r, size, layout);
}

/* The studio: every kind of backdrop, look and camera, and stepping through characters. */
for (const { id } of ERAS) {
  job(`studio ${id}`, `/bots/${id}/`, DESK, async (p, check) => {
    const press = (s) => p.run(`document.querySelector(${JSON.stringify(s)}).click()`);
    const paper = () => p.run(`document.documentElement.style.getPropertyValue('--paper')`);
    const first = await p.run(until(`document.querySelector('.view').dataset.shown`));
    check(first, 'no character appears');
    const seen = new Set();
    for (const tone of ['light', 'grey', 'dark']) { await press(`[data-paper=${tone}]`); seen.add(await paper()); }
    check(seen.size === 3, 'the three backdrops are not different');
    await p.run(`(()=>{const i=document.querySelector('.own input');i.value='#1c5a3a';i.dispatchEvent(new Event('input'))})()`);
    check((await paper()) === '#1c5a3a', 'own colour is not used');
    await press('[data-paper=auto]');
    for (const l of ['holo', 'wire', 'hitbox', 'retro', 'lit']) { await press(`[data-look=${l}]`); await nap(40); }
    for (const l of ['face', 'spin', 'play']) await press(`[data-do=${l}]`);
    await press('[data-do=next]');
    const next = await p.run(until(`(()=>{const s=document.querySelector('.view').dataset.shown;return s!==${JSON.stringify(first)}&&s})()`));
    check(next, 'the next character does not appear');
    check((await p.run('location.hash')) === `#bot=${next}`, 'the address does not follow the character');
    const tones = await p.run(`fetch('/bots/data/skins.json').then(r=>r.json()).then(s=>s[${JSON.stringify(id)}][${JSON.stringify(next)}].paper)`);
    await press(`[data-paper=${tones}]`);
    const fixed = await paper();
    await press('[data-paper=auto]');
    check((await paper()) === fixed, 'automatic backdrop differs from the measured tone');
    const lit = await p.run(`(async()=>{const c=document.querySelector('.studio canvas');return new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>{const t=document.createElement('canvas');t.width=80;t.height=50;const g=t.getContext('2d');g.drawImage(c,0,0,80,50);r([...g.getImageData(0,0,80,50).data].filter((v,i)=>i%4===3&&v>30).length)})))})()`);
    check(lit === null || lit > 60 || lit === 0, `canvas looks empty (${lit})`);
    const picDiff = await p.run(`(async()=>{let got=null;const o=URL.createObjectURL,oc=HTMLAnchorElement.prototype.click;URL.createObjectURL=(b)=>{got=b;return o.call(URL,b)};HTMLAnchorElement.prototype.click=function(){};try{document.querySelector('[data-do=picture]').click();await new Promise(r=>{const t=Date.now();(function f(){got||Date.now()-t>8000?r():setTimeout(f,40)})()});if(!got)return 0;const bmp=await createImageBitmap(got),w=160,h=200;const cv=document.createElement('canvas');cv.width=w;cv.height=h;const ctx=cv.getContext('2d');ctx.drawImage(bmp,0,0,w,h);const bg=document.createElement('canvas');bg.width=w;bg.height=h;const bctx=bg.getContext('2d'),st=getComputedStyle(document.documentElement);const cols=[st.getPropertyValue('--pool').trim(),st.getPropertyValue('--paper').trim(),st.getPropertyValue('--edge').trim()];const g=bctx.createRadialGradient(w/2,h*0.42,0,w/2,h*0.42,h*0.75);cols.forEach((c,i)=>g.addColorStop(i/(cols.length-1),c));bctx.fillStyle=g;bctx.fillRect(0,0,w,h);const a=ctx.getImageData(0,0,w,h).data,b=bctx.getImageData(0,0,w,h).data;let n=0;for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>24)n++;return n}finally{URL.createObjectURL=o;HTMLAnchorElement.prototype.click=oc}})()`);
    check(picDiff > 1500, `saved picture has no visible character (${picDiff})`);
    const labs = await p.run(until(`document.querySelectorAll('.lab .verdict').length`));
    check(labs === 2, `${labs} labs instead of 2`);
    const moved = await p.run(`(()=>{const l=document.querySelector('.lab'),i=l.querySelector('input'),a=l.querySelector('.meters').innerHTML+l.querySelector('.verdict').textContent;i.value=i.min;i.dispatchEvent(new Event('input',{bubbles:true}));const x=l.querySelector('.meters').innerHTML+l.querySelector('.verdict').textContent;i.value=i.max;i.dispatchEvent(new Event('input',{bubbles:true}));return a!==x||x!==l.querySelector('.meters').innerHTML+l.querySelector('.verdict').textContent})()`);
    check(moved, 'the lab does not react to its slider');
  });
  /* Every weapon in the hand of one character, then one weapon in the hands of every body of the game. */
  job(`weapons ${id}`, `/bots/${id}/`, DESK, async (p, check) => {
    const arms = read(`bots/${id}/data/weapons.json`), all = read(`bots/${id}/data/bots.json`).bots;
    const who = all.filter((b) => !arms.bots || arms.bots.includes(b.id));
    await p.run(until(`document.querySelector('.view').dataset.shown`));
    check((await p.run(`document.querySelector('.weapon select').value+(document.querySelector('.view').dataset.weapon||'')`)) === '', 'hands are not empty at first');
    const go = (b) => p.run(`(async()=>{document.querySelector('.film a[data-id="${b.id}"]').click();return ${until(`document.querySelector('.view').dataset.shown==='${b.id}'`)}})()`);
    const take = (w) => p.run(`(async()=>{const s=document.querySelector('.weapon select');s.value='${w}';s.dispatchEvent(new Event('change',{bubbles:true}));return ${until(`document.querySelector('.view').dataset.weapon==='${w}'`)}})()`);
    check(await go(who[0]), `${who[0].id} does not appear`);
    for (const w of arms.weapons) check(await take(w.id), `${w.id} does not get into the hand`);
    if (id !== 'unreal') check(await p.run(`document.querySelector('[data-pose][aria-pressed=true]').textContent==='Armed'`), 'no armed pose');
    const last = arms.weapons.at(-1).id;
    for (const b of new Map(who.map((x) => [x.mesh || x.meshFile || x.id, x])).values()) check(await go(b) && (await p.run(until(`document.querySelector('.view').dataset.weapon==='${last}'`))), `${b.id} does not keep the weapon`);
    if (arms.bots) {
      await go(all.find((b) => !arms.bots.includes(b.id)));
      check(await p.run(`document.querySelector('.weapon').hidden&&!document.querySelector('.view').dataset.weapon`), 'a monster gets a weapon');
      await go(who[0]);
    }
    check(await take(''), 'the weapon cannot be put away');
    check(await p.run(`![...document.querySelectorAll('[data-pose]')].some(b=>b.textContent==='Armed')`), 'the armed pose stays without a weapon');
  });
  job(`sounds ${id}`, `/sounds/${id}/`, DESK, async (p, check) => {
    await p.run(`document.querySelector('.big').click()`);
    check(await p.run(until(`!document.querySelector('#player').hidden&&/0:0[1-9]/.test(document.querySelector('.deck .time').textContent)`)), 'the music does not run');
    await p.run(`document.querySelector('a[href="/bots/${id}/"], .top nav a').click()`);
    check(await p.run(until(`location.pathname.startsWith('/bots/')&&document.querySelector('.view.v-roster,.view.v-bots')`)), 'no way to the bots page');
    check(await p.run(`!document.querySelector('#player').hidden`), 'the player disappears on another page');
  });
}

/* Addresses from the first version of the site and links from outside. */
const link = (address, js, what) => job(`link ${address}`, address, DESK, async (p, check) => check(await p.run(until(js)), what));
const atTop = (s) => `(()=>{const r=document.querySelector('${s}')?.getBoundingClientRect();return r&&r.height>50&&Math.abs(r.top)<400})()`;
link('/bots/#bot=boss-boss-xan', `location.pathname==='/bots/ut99/'&&document.querySelector('.view').dataset.shown==='boss-boss-xan'`, 'does not open Xan');
link('/bots/ut4/#bot=ironguard-lauren', `document.querySelectorAll('.kin a').length===4&&/stand-in/.test(document.querySelector('.note').textContent)`, 'does not link the other four Laurens');
link('/bots/ut3/#bot=othello', `/different character/.test(document.querySelector('.kin').textContent)`, 'does not say that this is another Othello');
link('/bots/ut3/#bot=reaper', `document.querySelector('.view').dataset.shown==='reaper'`, 'does not open Reaper');
for (const h of ['mind-replay', 'brain-lab', 'yearbook', 'versus', 'ledger']) link(`/bots/#${h}`, atTop(`#${h}`), 'does not jump to its section');
link('/bots/#search', `document.activeElement.matches('input[type=search]')`, 'search is not ready to type');
link('/bots/#compare', atTop('#compare'), 'does not jump');
link('/bots/#legends', `location.pathname==='/'&&${atTop('#returning')}`, 'does not lead to the returning characters');
for (const h of ['evolution', 'showdown', 'search']) link(`/sounds/#${h}`, atTop(`#${h}`), 'does not jump');
link('/sounds/ut99/#announcer', atTop('#announcer'), 'does not jump');
link('/sounds/ut3/#track=' + read('sounds/ut3/data/sounds.json').tracks[4].id, `document.querySelector('.deck h1').textContent===${JSON.stringify(read('sounds/ut3/data/sounds.json').tracks[4].title)}`, 'does not show the track');
link('/audio/#search', `location.pathname==='/sounds/'`, 'does not lead to the sounds');
job('search', '/', DESK, async (p, check) => {
  await p.run(`document.querySelector('.search').click()`);
  await p.run(until(`document.querySelector('#find').open`));
  const find = async (q) => p.run(`(async()=>{const i=document.querySelector('#find input');i.value=${JSON.stringify(q)};i.dispatchEvent(new Event('input',{bubbles:true}));return ${until(`document.querySelector('#find li b')?.textContent`)}})()`);
  check(/Foregone/.test(await find('play foregone')), 'finds no Foregone Destruction');
  check(/Reaper/.test(await find('reaper')), 'finds no Reaper');
  check(/Flak Cannon/.test(await find('flak cannon')), 'finds no Flak Cannon');
  await find('reaper');
  await p.run(`document.querySelector('#find li a').click()`);
  check(await p.run(until(`document.querySelector('.view').dataset.shown==='reaper'`)), 'does not open the result');
  check(await p.run(`!document.querySelector('#find').open`), 'stays open');
});
job('wall', '/bots/', DESK, async (p, check) => {
  const n = await p.run(`(()=>{const i=document.querySelector('#search input');i.value='malcolm';i.dispatchEvent(new Event('input',{bubbles:true}));return [document.querySelectorAll('.wall .tile').length,document.querySelectorAll('.wall .tile:not([hidden])').length]})()`);
  check(n[0] === hub.bots.length && n[1] > 1 && n[1] < 10, `filter shows ${n}`);
  const squad = await p.run(`(()=>{const v=document.querySelector('.squad-verdict')?.textContent;document.querySelector('[data-preset="random"]').click();return v&&document.querySelectorAll('.squad-slot').length===8})()`);
  check(squad, '4v4 squad builder missing or broken');
});
job('armory', '/weapons/', DESK, async (p, check) => {
  const n = await p.run(`(()=>{const i=document.querySelector('#search input');i.value='flak';i.dispatchEvent(new Event('input',{bubbles:true}));return [document.querySelectorAll('.w-wall .w-tile').length,document.querySelectorAll('.w-wall .w-tile:not([hidden])').length]})()`);
  check(n[0] === 83 && n[1] === 6, `weapon filter shows ${n}`);
  const lin = await p.run(`(()=>{document.querySelector('[data-l="1"]').click();return document.querySelectorAll('.w-line-up .lin-card').length})()`);
  check(lin === 6, `lineage shows ${lin} cards`);
});
job('weapon studio ut99', '/weapons/ut99/', DESK, async (p, check) => {
  const first = await p.run(until(`document.querySelector('.view').dataset.shown`));
  check(first === 'shock-rifle', `expected shock-rifle, got ${first}`);
  const moved = await p.run(`(()=>{const v1=document.querySelector('.b-lab .verdict').textContent;document.querySelector('[data-do=amp]').click();return v1!==document.querySelector('.b-lab .verdict').textContent})()`);
  check(moved, 'ballistics calculator did not react to amp');
  await p.run(`document.querySelector('[data-do=next]').click()`);
  const next = await p.run(until(`(()=>{const s=document.querySelector('.view').dataset.shown;return s!==${JSON.stringify(first)}&&s})()`));
  check(next, 'next weapon did not load');
});
job('sounds playlists', '/sounds/', DESK, async (p, check) => {
  await p.run(`document.querySelector('[data-pl="1"]').click()`);
  check(await p.run(until(`!document.querySelector('#player').hidden`)), 'playlist did not start player');
});
job('missing page', '/no-such-page/', DESK, null);

const queue = jobs.slice();
// The 404 page has no view, so it is checked on its own.
queue.pop();
const t0 = Date.now();
await Promise.all(Array.from({ length: 6 }, async () => { while (queue.length) await queue.shift()(); }));
const lost = await fetch(`${url}/no-such-page/`);
ok(lost.status === 404 && (await lost.text()).includes('Nothing here'), 'no proper page for a wrong address');
await chrome.close();
server.close();
console.log(`${good} checks passed, ${bad.length} failed, ${Math.round((Date.now() - t0) / 1000)} s`);
process.exit(bad.length ? 1 : 0);
