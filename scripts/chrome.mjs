/* Shared by the scripts: a small static server and headless Chrome over CDP. No dependencies (Node 22+). */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4',
};

// Like GitHub Pages: folders serve index.html, unknown paths serve 404.html with status 404, ranges work.
export function serve(port = 0) {
  const server = http.createServer((req, res) => {
    let rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let file = path.join(ROOT, rel);
    if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) {
      if (!rel.endsWith('/')) { res.writeHead(301, { Location: rel + '/' }).end(); return; }
      file = path.join(file, 'index.html');
    }
    if (!fs.existsSync(file)) {
      const page = path.join(ROOT, '404.html');
      res.writeHead(404, { 'Content-Type': MIME['.html'] });
      res.end(fs.existsSync(page) ? fs.readFileSync(page) : 'not found');
      return;
    }
    const size = fs.statSync(file).size;
    const head = { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-cache' };
    const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
    if (range) {
      const from = Number(range[1]), to = range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
      res.writeHead(206, { ...head, 'Content-Range': `bytes ${from}-${to}/${size}`, 'Content-Length': to - from + 1 });
      fs.createReadStream(file, { start: from, end: to }).pipe(res);
      return;
    }
    res.writeHead(200, { ...head, 'Content-Length': size });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((ok) => server.listen(port, '127.0.0.1', () => ok({ server, url: `http://127.0.0.1:${server.address().port}` })));
}

function chromePath() {
  const hit = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].find((p) => p && fs.existsSync(p));
  if (!hit) throw new Error('Chrome not found, set CHROME_PATH');
  return hit;
}

export async function browser() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'observatory-'));
  const proc = spawn(chromePath(), [
    '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--no-first-run', '--mute-audio',
    '--autoplay-policy=no-user-gesture-required', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  process.on('exit', () => proc.kill());
  const ws = await new Promise((ok, no) => {
    let log = '';
    proc.stderr.on('data', (d) => { log += d; const m = /ws:\/\/\S+/.exec(log); if (m) ok(m[0]); });
    proc.on('exit', () => no(new Error('Chrome closed: ' + log.slice(-300))));
  });
  const sock = new WebSocket(ws);
  await new Promise((ok) => { sock.onopen = ok; });
  let id = 0;
  const waiting = new Map(), listeners = new Map();
  sock.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) {
      const w = waiting.get(d.id);
      waiting.delete(d.id);
      if (d.error) w.no(new Error(d.error.message)); else w.ok(d.result);
    } else listeners.get(d.sessionId)?.(d.method, d.params);
  };
  const send = (method, params = {}, sessionId) => new Promise((ok, no) => {
    waiting.set(++id, { ok, no });
    sock.send(JSON.stringify({ id, method, params, sessionId }));
  });
  return {
    async page({ width = 1440, height = 900, mobile = false, onEvent } = {}) {
      const { targetId } = await send('Target.createTarget', { url: 'about:blank', newWindow: true }); // a tab in the background is not drawn
      const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
      const events = [];
      listeners.set(sessionId, (method, params) => { events.push({ method, params }); onEvent?.(method, params); });
      const cmd = (m, p) => send(m, p, sessionId);
      await Promise.all(['Page', 'Runtime', 'Network', 'Log'].map((d) => cmd(`${d}.enable`)));
      const size = (w, h, mob = false) => cmd('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: mob });
      await size(width, height, mobile);
      const run = async (expression) => {
        const r = await cmd('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
        if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
        return r.result.value;
      };
      return {
        cmd, run, events, size,
        async open(url) {
          await cmd('Page.navigate', { url });
          await run('new Promise(r => document.readyState === "complete" ? r() : addEventListener("load", r))').catch(() => {});
        },
        async shot(file) {
          const { data } = await cmd('Page.captureScreenshot', { format: file.endsWith('.jpg') ? 'jpeg' : 'png' });
          fs.writeFileSync(file, Buffer.from(data, 'base64'));
        },
        close: () => send('Target.closeTarget', { targetId }),
      };
    },
    async close() {
      await send('Browser.close').catch(() => {});
      await new Promise((ok) => { if (proc.exitCode !== null) ok(); else proc.on('exit', ok); setTimeout(ok, 3000); });
      try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); } catch { /* Chrome may still hold a file */ }
    },
  };
}
