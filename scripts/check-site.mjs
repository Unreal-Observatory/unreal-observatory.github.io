#!/usr/bin/env node
/**
 * Zero-dependency regression & smoke-test suite for unreal-observatory.github.io.
 * Drives local Chrome over CDP (Node 22+ native WebSocket & fetch) against
 * an embedded local HTTP server.
 *
 * Checks:
 *  1. Static check: zero remaining relative ../map-atlas, ../toolkit, ../50-caps-one-race,
 *     ../discords, or bustacell.github.io/(bots|sounds) URLs in HTML/JS/JSON
 *  2. Mobile overflow & header bounds at 375px and 320px across all 15 routes
 *  3. Zero uncaught JS exceptions on initial load
 *  4. /audio/ redirects cleanly to /sounds/ preserving search & hash
 *  5. Desktop /bots/ut99/ fetches ./data/dm-deck16-2.json with HTTP 200 and zero local 404s
 *  6. Warp Console (Ctrl+K) focus, typing, Bot/Audio items, and Escape focus restore
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.gz': 'application/octet-stream',
};

const ROUTES = [
  '',
  'bots/',
  'bots/unreal/',
  'bots/ut99/',
  'bots/ut2003/',
  'bots/ut2004/',
  'bots/ut3/',
  'bots/ut4/',
  'sounds/',
  'sounds/unreal/',
  'sounds/ut99/',
  'sounds/ut2003/',
  'sounds/ut2004/',
  'sounds/ut3/',
  'sounds/ut4/',
];

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium-browser',
    '/usr/bin/chromium',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].filter(Boolean);
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  throw new Error('Chrome binary not found. Set CHROME_PATH to run check-site.mjs.');
}

function walkFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '.git' || entry.name === 'node_modules' || entry.name === 'scripts') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, out);
    else out.push(full);
  }
  return out;
}

function checkStaleLinks() {
  const badRe = /(?:\.\.\/(?:map-atlas|toolkit|50-caps-one-race|discords)\b|bustacell\.github\.io\/(?:bots|sounds)\b)/g;
  const hits = [];
  for (const fp of walkFiles(ROOT)) {
    const ext = path.extname(fp).toLowerCase();
    if (ext !== '.html' && ext !== '.js' && ext !== '.json') continue;
    if (path.basename(fp) === 'portal-nav.js') continue;
    const raw = fs.readFileSync(fp, 'utf8');
    const matches = raw.match(badRe);
    if (matches) {
      hits.push(`${path.relative(ROOT, fp)}: ${[...new Set(matches)].join(', ')}`);
    }
  }
  return hits;
}

async function main() {
  const failures = [];

  // 1. Static link hygiene check
  const staleHits = checkStaleLinks();
  console.log(`[Links] Stale relative/canonical cross-site refs: ${staleHits.length}`);
  if (staleHits.length) {
    for (const h of staleHits) failures.push(`Stale link in ${h}`);
  }

  // 2. Start local static server
  const serverHits = [];
  const server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent(req.url.split('?')[0]);
    let fp = path.join(ROOT, urlPath === '/' ? 'index.html' : urlPath);
    if (fs.existsSync(fp) && fs.statSync(fp).isDirectory()) fp = path.join(fp, 'index.html');
    if (!fs.existsSync(fp)) {
      serverHits.push({ status: 404, url: urlPath });
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    const ext = path.extname(fp).toLowerCase();
    serverHits.push({ status: 200, url: urlPath });
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    fs.createReadStream(fp).pipe(res);
  });

  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;
  const debugPort = 9240 + Math.floor(Math.random() * 500);
  const userDataDir = path.join(os.tmpdir(), `obs-smoke-${Date.now()}`);

  const chrome = spawn(findChrome(), [
    '--headless=new',
    `--remote-debugging-port=${debugPort}`,
    '--no-sandbox',
    '--disable-gpu',
    '--mute-audio',
    `--user-data-dir=${userDataDir}`,
    'about:blank',
  ], { stdio: 'ignore' });

  let wsUrl;
  for (let i = 0; i < 40; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json();
      const page = list.find((t) => t.type === 'page');
      if (page) { wsUrl = page.webSocketDebuggerUrl; break; }
    } catch {}
    await new Promise((r) => setTimeout(r, 150));
  }
  if (!wsUrl) throw new Error('Failed to connect to headless Chrome');

  const ws = new WebSocket(wsUrl);
  await new Promise((r) => ws.addEventListener('open', r));

  let seq = 0;
  const pending = new Map();
  const pageErrors = [];

  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { res, rej } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) rej(new Error(msg.error.message));
      else res(msg.result);
    } else if (msg.method === 'Runtime.exceptionThrown') {
      pageErrors.push(msg.params.exceptionDetails.text || 'Uncaught exception');
    }
  });

  const send = (method, params = {}) =>
    new Promise((res, rej) => {
      const id = ++seq;
      pending.set(id, { res, rej });
      ws.send(JSON.stringify({ id, method, params }));
    });

  const evalJs = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.text);
    return r.result.value;
  };

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');
  await send('Network.setBlockedURLs', {
    urls: ['*gc.zgo.at*', '*api.github.com*', '*fonts.googleapis.com*', '*i.ytimg.com*'],
  });

  try {
    // 3. Mobile viewport check across all 15 routes at 375px and 320px
    for (const width of [375, 320]) {
      await send('Emulation.setDeviceMetricsOverride', { width, height: 812, deviceScaleFactor: 2, mobile: true });
      let okCount = 0;
      for (const route of ROUTES) {
        pageErrors.length = 0;
        await send('Page.navigate', { url: `${baseUrl}/${route}` });
        await new Promise((r) => setTimeout(r, 420));
        const res = await evalJs(`(() => {
          const vw = document.documentElement.clientWidth;
          const sw = document.documentElement.scrollWidth;
          const bsw = document.body.scrollWidth;
          const header = document.querySelector('header');
          const hdrOver = [];
          if (header) {
            for (const el of header.querySelectorAll('a,button')) {
              const st = getComputedStyle(el);
              if (st.display === 'none' || st.visibility === 'hidden') continue;
              const rect = el.getBoundingClientRect();
              if (rect.width > 0 && rect.right > vw + 1) hdrOver.push([el.className || el.id, Math.round(rect.right)]);
            }
          }
          const site = document.body.dataset.portalSite || '';
          return { vw, sw, bsw, hdrOver, site };
        })()`);
        if (res.site !== 'obs') {
          failures.push(`[Site Attr] /${route} expected data-portal-site="obs", got "${res.site}"`);
        }
        if (res.sw > res.vw + 1 || res.bsw > res.vw + 1 || res.hdrOver.length) {
          failures.push(`[Mobile ${width}px] /${route} overflow: sw=${res.sw}, bsw=${res.bsw}, hdr=${JSON.stringify(res.hdrOver)}`);
        } else {
          okCount++;
        }
        if (pageErrors.length) {
          failures.push(`[JS Error ${width}px] /${route}: ${pageErrors.join('; ')}`);
        }
      }
      console.log(`[Mobile ${width}px] ${okCount}/${ROUTES.length} routes passed with zero overflow`);
    }

    // 4. Desktop checks
    await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });

    // 4a. /audio/ redirect to /sounds/ preserving query & hash
    await send('Page.navigate', { url: `${baseUrl}/audio/?ref=smoke#showdown` });
    await new Promise((r) => setTimeout(r, 450));
    const redirUrl = await evalJs('window.location.href');
    const redirOk = redirUrl.includes('/sounds/?ref=smoke#showdown');
    console.log(`[Redirect /audio/] -> ${redirUrl}`);
    if (!redirOk) failures.push(`/audio/ redirect did not preserve path/query/hash: ${redirUrl}`);

    // 4b. Desktop /bots/ut99/ loads ./data/dm-deck16-2.json with 200 and zero 404s
    serverHits.length = 0;
    pageErrors.length = 0;
    await send('Page.navigate', { url: `${baseUrl}/bots/ut99/` });
    await new Promise((r) => setTimeout(r, 750));
    const deckHit = serverHits.find((h) => h.url === '/bots/ut99/data/dm-deck16-2.json');
    const local404s = serverHits.filter((h) => h.status === 404);
    console.log(`[UT99 Bot Lab] dm-deck16-2.json=${deckHit ? deckHit.status : 'NOT_FETCHED'}, local404s=${local404s.length}`);
    if (!deckHit || deckHit.status !== 200) {
      failures.push(`/bots/ut99/ did not fetch ./data/dm-deck16-2.json with 200 (got ${JSON.stringify(deckHit)})`);
    }
    if (local404s.length) {
      failures.push(`/bots/ut99/ had local 404s: ${local404s.map((h) => h.url).join(', ')}`);
    }
    if (pageErrors.length) {
      failures.push(`[JS Error desktop] /bots/ut99/: ${pageErrors.join('; ')}`);
    }

    // 4c. Home page Portals drawer & Warp Console (Ctrl+K) checks
    for (const route of ['', 'bots/']) {
      await send('Page.navigate', { url: `${baseUrl}/${route}` });
      await new Promise((r) => setTimeout(r, 450));
      await evalJs(`document.querySelector('[data-pnav-warp]')?.focus()`);
      await send('Input.dispatchKeyEvent', { type: 'keyDown', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 });
      await new Promise((r) => setTimeout(r, 250));
      const listBefore = await evalJs(`(() => {
        const txt = document.getElementById('pnavWarpList')?.textContent || '';
        const drawerTxt = document.getElementById('pnavDrawer')?.textContent || '';
        return {
          activeId: document.activeElement?.id || '',
          hasBots: txt.includes('Bot Observatory'),
          hasAudio: txt.includes('Audio Observatory'),
          hasForegone: txt.includes('play foregone'),
          drawerObs: drawerTxt.includes('UNREAL OBSERVATORY // PORTALS'),
          drawerSister: Boolean(document.querySelector('#pnavDrawer a[href="https://bustacell.github.io/"]')),
        };
      })()`);
      await send('Input.insertText', { text: 'foregone' });
      await new Promise((r) => setTimeout(r, 150));
      const typedVal = await evalJs(`document.getElementById('pnavWarpInput')?.value || ''`);
      await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
      await new Promise((r) => setTimeout(r, 250));
      const restored = await evalJs(`Boolean(document.activeElement?.hasAttribute('data-pnav-warp'))`);
      console.log(`[Warp /${route}]`, JSON.stringify({ ...listBefore, typedVal, restored }));
      if (listBefore.activeId !== 'pnavWarpInput' || typedVal !== 'foregone') {
        failures.push(`Warp Console focus/typing failed on /${route}: ${JSON.stringify(listBefore)} val=${typedVal}`);
      }
      if (!listBefore.hasBots || !listBefore.hasAudio || !listBefore.hasForegone) {
        failures.push(`Warp Console missing Bot/Audio/Console items on /${route}: ${JSON.stringify(listBefore)}`);
      }
      if (!listBefore.drawerObs || !listBefore.drawerSister) {
        failures.push(`Portals drawer not in Observatory mode on /${route}: ${JSON.stringify(listBefore)}`);
      }
      if (!restored) {
        failures.push(`Warp Console did not restore focus on Escape on /${route}`);
      }
    }
  } finally {
    ws.close();
    chrome.kill();
    server.close();
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
  }

  if (failures.length) {
    console.error('\nFAILURES:');
    for (const f of failures) console.error(' - ' + f);
    process.exit(1);
  }
  console.log('\nALL SMOKE CHECKS PASSED!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
