#!/usr/bin/env node
/* Makes the preview pictures that show up when somebody shares a link. Usage: node scripts/render-og.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, serve, browser } from './chrome.mjs';
import { ERAS, backdrop, paperStyle } from '../assets/js/paper.js';

const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const skins = read('bots/data/skins.json'), wskins = read('weapons/data/skins.json');
const hub = read('bots/data/hub-index.json').totals, armory = read('weapons/data/armory.json'), music = read('sounds/data/hub-index.json');
const CAST = {
  unreal: ['sp-skaarj-warrior', 'dm-gina', 'sp-warlord', 'sp-krall'],
  ut99: ['boss-boss-xan', 'sgirl-army-lauren', 'soldier-blkt-malcom', 'commando-goth-grail'],
  ut2003: ['gorge', 'sapphire', 'malcolm', 'brock'],
  ut2004: ['xan', 'lauren', 'clanlord', 'enigma'],
  ut3: ['reaper', 'akasha', 'lauren', 'matrix'],
  ut4: ['ironskull-garog', 'blacklegion-loque', 'blacklegion-raven', 'blacklegion-necroth'],
};
const GUNS = {
  unreal: ['asmd', 'flak-cannon', 'eightball', 'minigun'],
  ut99: ['shock-rifle', 'flak-cannon', 'rocket-launcher', 'redeemer'],
  ut2003: ['lightning-gun', 'shock-rifle', 'flak-cannon', 'rocket-launcher'],
  ut2004: ['flak-cannon', 'shock-rifle', 'lightning-gun', 'redeemer'],
  ut3: ['redeemer', 'shock-rifle', 'flak-cannon', 'rocket-launcher'],
  ut4: ['flak-cannon', 'shock-rifle', 'rocket-launcher', 'sniper-rifle'],
};
const band = (e, id, label = '') => `<div class="b" style="${paperStyle(backdrop(e, skins[e][id].paper))}"><img src="/bots/${e}/img/figures/${id}.webp"><span>${label}</span></div>`;
const wband = (e, id, label = '') => `<div class="b wb" style="${paperStyle(backdrop(e, wskins[e][id].paper))}"><img src="/weapons/${e}/img/${id}.webp"><span>${label}</span></div>`;
const wave = (v) => `<div class="w">${v.map((x) => `<i style="height:${(x / Math.max(...v)) * 100}%"></i>`).join('')}</div>`;
const cards = {
  'bots/img/og.jpg': `<h1 style="${paperStyle(backdrop('ut2003', 'dark'))}">Unreal Observatory<small>${hub.bots} bots, ${armory.totals.weapons} weapons &amp; ${music.totals.uniqueTracks} tracks</small></h1><main>${ERAS.map((e) => band(e.id, CAST[e.id][0], e.year)).join('')}</main>`,
  'weapons/img/og.jpg': `<h1 style="${paperStyle(backdrop('ut99', 'dark'))}">All ${armory.totals.weapons} weapons<small>3D models, fire sounds &amp; TTK across six games</small></h1><main>${ERAS.map((e) => wband(e.id, GUNS[e.id][0], e.year)).join('')}</main>`,
  'sounds/img/og.jpg': `<h1 class="big" style="${paperStyle(backdrop('ut2003', 'dark'))}">${music.totals.uniqueTracks} pieces of music<small>from six Unreal games, in full</small></h1>${wave(music.tracks[0].wave).replace('class="w"', `class="w" style="${paperStyle(backdrop('ut2003', 'dark'))}"`)}`,
  'sounds/ut99/img/og.jpg': `<h1 class="big" style="${paperStyle(backdrop('ut99', 'dark'))}">Foregone Destruction<small>and every other sound of Unreal Tournament</small></h1>${wave(music.tracks.find((t) => t.era === 'ut99').wave).replace('class="w"', `class="w" style="${paperStyle(backdrop('ut99', 'dark'))}"`)}`,
  ...Object.fromEntries(ERAS.map((e) => [`bots/${e.id}/img/og.jpg`, `<h1 style="${paperStyle(backdrop(e.id, 'dark'))}">${e.long}<small>All its bots in 3D, ${e.year}</small></h1><main>${CAST[e.id].map((id) => band(e.id, id)).join('')}</main>`])),
  ...Object.fromEntries(ERAS.map((e) => [`weapons/${e.id}/img/og.jpg`, `<h1 style="${paperStyle(backdrop(e.id, 'dark'))}">${e.long} Armory<small>${armory.perEra[e.id]} weapons in 3D with fire sounds, ${e.year}</small></h1><main class="wg">${GUNS[e.id].map((id) => wband(e.id, id)).join('')}</main>`])),
};
const css = `*{box-sizing:border-box;margin:0}body{width:1200px;height:630px;display:flex;flex-direction:column;overflow:hidden}
h1{background:var(--paper);color:var(--ink);font:700 76px/1 'Chakra Petch';padding:30px 48px 34px;letter-spacing:-.02em;display:flex;align-items:end;justify-content:space-between;gap:30px}
h1 small{font:500 25px/1.3 Inter;color:var(--soft);letter-spacing:0;max-width:360px}h1.big{display:block;font-size:98px;padding-top:70px;flex:none}h1.big small{display:block;max-width:none;margin-top:22px;font-size:34px}
main{flex:1;display:flex;min-height:0}.b{flex:1;position:relative;background:radial-gradient(90% 70% at 50% 45%,var(--pool),var(--paper) 62%,var(--edge));color:var(--ink);overflow:hidden}
.b img{position:absolute;left:50%;bottom:2%;height:96%;transform:translateX(-50%)}.b.wb img{top:52%;bottom:auto;height:auto;width:92%;max-height:76%;object-fit:contain;transform:translate(-50%,-50%)}
main.wg{display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr}main.wg .b.wb img{width:80%;max-height:84%}.b span{position:absolute;left:14px;top:8px;font:700 40px 'Chakra Petch';color:color-mix(in oklab,var(--ink) 40%,var(--paper))}
.w{flex:1;background:var(--paper);display:flex;align-items:center;gap:9px;padding:20px 48px 50px;min-height:0}.w i{flex:1;background:var(--ink)}`;

const { server, url } = await serve();
const chrome = await browser();
const page = await chrome.page({ width: 1200, height: 630 });
for (const [file, body] of Object.entries(cards)) {
  await page.open(`${url}/__blank`);
  await page.run(`(async()=>{document.head.innerHTML='<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@700&family=Inter:wght@500&display=block">'+${JSON.stringify(`<style>${css}</style>`)};document.body.innerHTML=${JSON.stringify(body)};
    await new Promise(r=>{const l=document.querySelector('link');l.onload=l.onerror=r;setTimeout(r,4000)});await Promise.all([document.fonts.load("700 76px 'Chakra Petch'"),document.fonts.load('500 25px Inter')]);await Promise.all([...document.images].map(i=>i.decode()));document.documentElement.removeAttribute('style');})()`);
  const shot = await page.cmd('Page.captureScreenshot', { format: 'jpeg', quality: 86 });
  const out = path.join(ROOT, file);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, Buffer.from(shot.data, 'base64'));
  console.log(file, Math.round(shot.data.length * 0.75 / 1024), 'KB');
}
await chrome.close();
server.close();
