#!/usr/bin/env node
/* Photographs every character with the site's own 3D stage:
 *   bots/<era>/img/figures/<id>.webp   full figure with shadow, transparent background
 *   bots/data/skins.json               how light the figure looks (0-100) and which paper it gets
 * Usage: node scripts/render-figures.mjs [era ...] [--measure]     (--measure writes only skins.json)
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, serve, browser } from './chrome.mjs';

const ALL = ['unreal', 'ut99', 'ut2003', 'ut2004', 'ut3', 'ut4'];
const args = process.argv.slice(2);
const eras = args.filter((a) => ALL.includes(a));
const measureOnly = args.includes('--measure');
const { server, url } = await serve();
const chrome = await browser();
const skinsFile = path.join(ROOT, 'bots/data/skins.json');
const skins = fs.existsSync(skinsFile) ? JSON.parse(fs.readFileSync(skinsFile, 'utf8')) : {};

const inPage = async (era, measureOnly) => {
  const { Painter, fit, FRONT } = await import('/assets/js/stage.js');
  const base = `/bots/${era}/`;
  const { bots } = await (await fetch(`${base}data/bots.json`)).json();
  const W = 300, H = 400;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const p = new Painter(cv), gl = p.gl;
  const flat = document.createElement('canvas');
  flat.width = W; flat.height = H;
  const ctx = flat.getContext('2d', { willReadFrequently: true });
  const wipe = () => {
    p.dpr = 1;
    gl.disable(gl.SCISSOR_TEST);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
  };
  const out = [];
  for (const bot of bots) {
    const f = await p.load(bot, base);
    f.yaw = FRONT[era];
    const look = { paper: [0.4, 0.4, 0.4], ink: [1, 1, 1], shadow: [0, 0, 0], mark: [1, 1, 0], lift: 1 };
    const cam = { pitch: 0.05, dist: fit(f, W, H, 0.86, 0.9), y: (f.size.height + f.lift) / 2 };
    const view = { rect: [0, 0, W, H], look, cam, shift: [0, 0] };
    wipe();
    p.draw(f, { ...view, shadow: false });
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(cv, 0, 0);
    const d = ctx.getImageData(0, 0, W, H).data, L = [];
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 250) continue;
      const [r, g, b] = [d[i], d[i + 1], d[i + 2]].map((v) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
      const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      L.push(y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y);
    }
    L.sort((a, b) => a - b);
    const at = (q) => Math.round(L[Math.floor(L.length * q)] || 0);
    let img = null;
    if (!measureOnly) {
      wipe();
      p.draw(f, { ...view, look: { ...look, lift: 1.16 } });
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(cv, 0, 0);
      img = flat.toDataURL('image/webp', 0.86).split(',')[1];
    }
    out.push({ id: bot.id, low: at(0.2), mid: at(0.5), high: at(0.8), px: L.length, img });
    p.release(f);
  }
  return out;
};

// Dark skin: most of the figure is dark. Light skin: hardly anything is. Everything else is mixed.
export const toneFor = ({ mid, high }) => (mid < 24 && high < 44 ? 'light' : mid >= 38 ? 'dark' : 'grey');

await Promise.all((eras.length ? eras : ALL).map(async (era) => {
  const page = await chrome.page({ width: 400, height: 500 });
  await page.open(`${url}/__blank`);
  const rows = await page.run(`(${inPage})(${JSON.stringify(era)}, ${measureOnly})`);
  const dir = path.join(ROOT, `bots/${era}/img/figures`);
  fs.mkdirSync(dir, { recursive: true });
  skins[era] = {};
  let kb = 0;
  for (const r of rows) {
    if (r.img) {
      const buf = Buffer.from(r.img, 'base64');
      kb += buf.length / 1024;
      fs.writeFileSync(path.join(dir, `${r.id}.webp`), buf);
    }
    skins[era][r.id] = { paper: toneFor(r), low: r.low, mid: r.mid, high: r.high };
  }
  const n = (t) => rows.filter((r) => toneFor(r) === t).length;
  console.log(`${era}: ${rows.length} figures, ${Math.round(kb)} KB, paper light ${n('light')} / grey ${n('grey')} / dark ${n('dark')}, empty ${rows.filter((r) => r.px < 1500).map((r) => r.id)}`);
}));
fs.writeFileSync(skinsFile, JSON.stringify(Object.fromEntries(ALL.map((e) => [e, skins[e]]))));
await chrome.close();
server.close();
