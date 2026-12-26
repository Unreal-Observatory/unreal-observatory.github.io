/* Live 3D 1v1 face-off and 4v4 squad lineup & poster builder, across all six games. */
import { Painter, FRONT, fit } from '../stage.js';
import { backdrop, paperStyle, css, era as eraOf, ERAS } from '../paper.js';
import { $, $$, esc, json, at, autoTone, figure, botUrl, splitName, line, pick } from '../ui.js';
import { clip } from '../player.js';

const ROWS = [['accuracy', 'Accuracy'], ['aggression', 'Aggression'], ['tactics', 'Tactics'], ['mobility', 'Movement'], ['awareness', 'Awareness']];
const VOICE99 = { 'Boss (Xan)': 'boss', 'Male One': 'male1', 'Male Two': 'male2', 'Female One': 'female1', 'Female Two': 'female2' };
const ERA_SIG_GUN = { unreal: 'asmd', ut99: 'shock-rifle', ut2003: 'lightning-gun', ut2004: 'flak-cannon', ut3: 'shock-rifle', ut4: 'flak-cannon' };
const RED_TINT = [0.95, 0.16, 0.12, 0.68];
const BLUE_TINT = [0.20, 0.42, 1, 0.68];
const RED_LOOK = { paper: [0.34, 0.08, 0.10], ink: [0.98, 0.94, 0.93], shadow: [0.10, 0.02, 0.03], mark: [1, 0.82, 0.32], lift: 1.05 };
const BLUE_LOOK = { paper: [0.06, 0.16, 0.38], ink: [0.93, 0.96, 1], shadow: [0.02, 0.05, 0.14], mark: [0.55, 0.85, 1], lift: 1.05 };

const botDataCache = new Map();
async function fullBot(era, id) {
  if (!botDataCache.has(era)) {
    botDataCache.set(era, Promise.all([
      json(`/bots/${era}/data/bots.json`),
      json(`/bots/${era}/data/weapons.json`),
    ]).then(([d, arms]) => ({ byId: new Map(d.bots.map((b) => [b.id, b])), arms }))
      // A failed download is not kept, so the next choice tries again.
      .catch((err) => { botDataCache.delete(era); throw err; }));
  }
  const { byId, arms } = await botDataCache.get(era);
  return { full: byId.get(id), arms };
}

function favWeaponFor(era, bot, arms) {
  if (!arms?.weapons?.length) return null;
  if (arms.bots && !arms.bots.includes(bot.id)) return null;
  const fav = String(bot.favWeapon || bot.ai?.favWeapon || '').toLowerCase();
  if (fav && !/adaptive|any|none/.test(fav)) {
    const clean = fav.replace(/[^a-z0-9]+/g, ' ').trim();
    const hit = arms.weapons.find((w) => {
      const wn = w.name.toLowerCase().replace(/[^a-z0-9]+/g, ' ');
      const wid = w.id.replace(/-/g, ' ');
      return clean.includes(wn) || wn.includes(clean) || clean.includes(wid) || wid.includes(clean);
    }) || arms.weapons.find((w) => {
      const kws = ['shock', 'flak', 'rocket', 'eightball', 'sniper', 'lightning', 'minigun', 'stinger', 'pulse', 'link', 'bio', 'ripper', 'razor', 'redeemer', 'enforcer', 'assault', 'impact', 'asmd', 'avril'];
      return kws.some((k) => clean.includes(k) && (w.id.includes(k) || w.name.toLowerCase().includes(k)));
    });
    if (hit) return hit;
  }
  return arms.weapons.find((w) => w.id === ERA_SIG_GUN[era]) || arms.weapons[0];
}

async function tauntFor(era, full) {
  if (!full) return null;
  if (era === 'ut99') {
    const s = await json('/sounds/ut99/data/sounds.json');
    const p = s.voicePacks.find((x) => x.id === VOICE99[full.voicePack]);
    const list = (p?.lines || []).filter((l) => l.category === 'taunt').map((l) => ({ text: l.text, src: at('/sounds/ut99/', l.audio) }));
    if (!list.length) return null;
    const own = list.find((l) => l.text === full.taunt);
    return own || pick(list);
  }
  const v = await json(`/bots/${era}/data/voices.json`).catch(() => null);
  const p = v?.packs?.find((x) => x.id === full.voicePackId);
  const list = (p?.lines || []).map((l) => ({ text: l.text, src: at(`/bots/${era}/`, l.audio) }));
  if (!list.length) return null;
  const own = list.find((l) => l.text === full.taunt);
  const clean = list.filter((l) => line(l.text));
  return own || pick(clean.length ? clean : list);
}

function downloadBlob(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

async function loadFigure(paint, era, id, { armed = true, faceDir = 0 } = {}) {
  const { full, arms } = await fullBot(era, id);
  if (!full) return null;
  const base = `/bots/${era}/`;
  const fig = await paint.load(full, base);
  const w = armed ? favWeaponFor(era, full, arms) : null;
  if (w) {
    await paint.arm(fig, w, base);
    paint.setPose(fig, w.pose);
  }
  fig.front = fig.yaw = (FRONT[era] || -0.4) + faceDir;
  fig.era = era;
  return { fig, full, w };
}

/* ==================== 1v1 LIVE 3D FACE-OFF ==================== */
export function versus(root, bots, table, [a, b], signal) {
  const key = (x) => `${x.era}/${x.id}`, by = new Map(bots.map((x) => [key(x), x]));
  const games = ERAS.filter((e) => bots.some((x) => x.era === e.id));
  const options = (sel) => games.map((e) => `<optgroup label="${e.long}">${bots.filter((x) => x.era === e.id).map((x) => `<option value="${key(x)}"${key(x) === sel ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</optgroup>`).join('');
  root.innerHTML = `<h2>Side by side</h2><p>Compare any two fighters live in 3D, with their stats from the game files scaled from 0 to 100. Where a game sets no value of its own, the bar stands at the middle.</p>
    <div class="v-bar"><button data-do="taunt">Taunt each other</button><button data-do="armed" aria-pressed="true">Armed with favourites</button><button data-do="poster">Save showdown PNG</button><span class="v-said" role="status"></span></div>
    <div class="pair"><div class="one" data-side="0"></div><div class="bars"></div><div class="one" data-side="1"></div><canvas class="v-canvas" aria-hidden="true"></canvas></div>`;

  const now = [by.has(a) ? a : key(bots[0]), by.has(b) ? b : key(bots[1])];
  const pairEl = $('.pair', root), canvas = $('.v-canvas', root);
  const sides = [...root.querySelectorAll('.one')];
  let armed = true, tauntRun = 0;

  sides.forEach((el, i) => {
    el.innerHTML = `<label><span class="sr">Character ${i + 1}</span><select>${options(now[i])}</select></label><a class="tile"></a>`;
    $('select', el).addEventListener('change', (e) => { now[i] = e.target.value; draw(); loadSide(i); });
  });

  const papers = [null, null];
  const draw = () => {
    const two = now.map((k) => by.get(k));
    two.forEach((x, i) => {
      const t = $('.tile', sides[i]);
      const p = backdrop(x.era, autoTone(table, x.era, x.id));
      papers[i] = p;
      t.href = botUrl(x.era, x.id);
      t.classList.remove('live');
      t.style.cssText = paperStyle(p);
      t.innerHTML = `<img src="${figure(x.era, x.id)}" width="300" height="400" alt=""><span>${esc(splitName(x.name)[0])}<small>${esc(x.team)}, ${eraOf(x.era).name}</small></span>`;
    });
    $('.bars', root).innerHTML = ROWS.map(([k, label]) => {
      const v = two.map((x) => Math.round((x.stats?.[k] ?? 0) * 100));
      return `<div class="duel"><b>${v[0]}</b><i style="--v:${v[0]}%"></i><span>${label}</span><i style="--v:${v[1]}%"></i><b>${v[1]}</b></div>`;
    }).join('') + `<p>${two.filter((x) => x.favWeapon && !/adaptive|any/i.test(x.favWeapon)).map((x) => `${esc(splitName(x.name)[0])} (${eraOf(x.era).name}) likes the ${esc(x.favWeapon)} best.`).join(' ')}</p>`;
  };
  draw();

  /* Lazy 3D Painter on the shared .pair canvas */
  let paint = null, started = false, seen = false, dead = false, mouse = null;
  const figs = [null, null], tokens = [0, 0];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  async function loadSide(i) {
    if (!started || !paint?.ok || dead) return;
    const tok = ++tokens[i];
    const x = by.get(now[i]);
    const tile = $('.tile', sides[i]);
    tile.classList.remove('live');
    try {
      const res = await loadFigure(paint, x.era, x.id, { armed, faceDir: i === 0 ? -0.44 : 0.44 });
      if (!res || tok !== tokens[i] || dead) { if (res?.fig) paint.release(res.fig); return; }
      if (figs[i]) paint.release(figs[i]);
      figs[i] = res.fig;
      tile.classList.add('live');
    } catch { /* fallback image stays */ }
  }

  function start3d() {
    if (started || dead) return;
    started = true;
    paint = new Painter(canvas);
    if (!paint.ok) return;
    loadSide(0);
    loadSide(1);
    let last = performance.now();
    const tick = (t) => {
      if (dead) return;
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      if (seen && (figs[0] || figs[1])) {
        paint.begin();
        const o = pairEl.getBoundingClientRect();
        figs.forEach((f, i) => {
          if (!f) return;
          const r = $('.tile', sides[i]).getBoundingClientRect();
          if (r.width < 10 || r.height < 10) return;
          const want = f.front + (mouse === null ? Math.sin(t / 2400 + i * 2) * 0.16 : Math.max(-0.55, Math.min(0.55, (mouse - r.left - r.width / 2) / innerWidth * 1.4)));
          if (!calm) { f.yaw += (want - f.yaw) * (1 - Math.exp(-dt * 4)); paint.advance(f, dt); }
          const H = f.size.height + (f.size.over || 0) + f.lift;
          const dist = fit(f, r.width, r.height, 0.72, 0.86);
          paint.draw(f, { rect: [r.left - o.left, r.top - o.top, r.width, r.height], look: papers[i], shift: [0, 0.05], cam: { pitch: 0.05, dist, y: H / 2 } });
        });
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  const io = new IntersectionObserver(([e]) => {
    seen = e.isIntersecting;
    if (seen) start3d();
  }, { rootMargin: '250px' });
  io.observe(pairEl);

  const onMove = (ev) => { if (ev.pointerType === 'mouse') mouse = ev.clientX; };
  addEventListener('pointermove', onMove, { signal, passive: true });
  signal?.addEventListener('abort', () => {
    dead = true;
    tauntRun++;
    io.disconnect();
    figs.forEach((f) => f && paint?.release(f));
    paint?.gl?.getExtension('WEBGL_lose_context')?.loseContext();
  });

  async function saveShowdown(btn) {
    btn.disabled = true;
    const W = 1600, H = 900;
    try {
      const two = now.map((k) => by.get(k));
      const glCanvas = document.createElement('canvas');
      glCanvas.width = W; glCanvas.height = H;
      const off = new Painter(glCanvas, { preserveDrawingBuffer: true });
      const out = document.createElement('canvas');
      out.width = W; out.height = H;
      const ctx = out.getContext('2d');

      const halfP = two.map((x) => backdrop(x.era, autoTone(table, x.era, x.id)));
      halfP.forEach((p, i) => {
        const x0 = i * (W / 2);
        const g = ctx.createRadialGradient(x0 + W / 4, H * 0.44, 0, x0 + W / 4, H * 0.44, H * 0.72);
        [css(p.pool), css(p.paper), css(p.edge)].forEach((col, n) => g.addColorStop(n / 2, col));
        ctx.fillStyle = g;
        ctx.fillRect(x0, 0, W / 2, H);
      });

      if (off.ok) {
        const loaded = await Promise.all(two.map((x, i) => loadFigure(off, x.era, x.id, { armed, faceDir: i === 0 ? -0.48 : 0.48 })));
        off.dpr = 1;
        off.gl.disable(off.gl.SCISSOR_TEST);
        off.gl.viewport(0, 0, off.gl.drawingBufferWidth, off.gl.drawingBufferHeight);
        off.gl.clearColor(0, 0, 0, 0);
        off.gl.clear(off.gl.COLOR_BUFFER_BIT | off.gl.DEPTH_BUFFER_BIT | off.gl.STENCIL_BUFFER_BIT);
        loaded.forEach((res, i) => {
          if (!res?.fig) return;
          const f = res.fig;
          const fh = f.size.height + (f.size.over || 0) + f.lift;
          const dist = fit(f, W / 2, H * 0.84, 0.76, 0.84);
          off.draw(f, { rect: [i * (W / 2), H * 0.06, W / 2, H * 0.84], look: halfP[i], shift: [0, 0.02], cam: { pitch: 0.05, dist, y: fh / 2 } });
        });
        const layer = off.readCanvas();
        if (layer) ctx.drawImage(layer, 0, 0, W, H);
        loaded.forEach((r) => r?.fig && off.release(r.fig));
        off.gl.getExtension('WEBGL_lose_context')?.loseContext();
      }

      // Crisp VS divider & typographic labels
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(W / 2 - 1, 0, 2, H);
      ctx.textAlign = 'center';
      ctx.font = '700 44px "Chakra Petch", sans-serif';
      ctx.fillStyle = 'rgba(10,14,22,0.88)';
      ctx.beginPath(); ctx.arc(W / 2, H / 2, 46, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillText('VS', W / 2, H / 2 + 15);

      two.forEach((x, i) => {
        const cx = i * (W / 2) + W / 4;
        ctx.fillStyle = css(halfP[i].ink);
        ctx.font = '700 48px "Chakra Petch", sans-serif';
        ctx.fillText(splitName(x.name)[0].toUpperCase(), cx, H - 68);
        ctx.fillStyle = css(halfP[i].soft);
        ctx.font = '500 22px Inter, sans-serif';
        ctx.fillText(`${x.team} · ${eraOf(x.era).long}`, cx, H - 34);
      });
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.font = '600 18px "Chakra Petch", sans-serif';
      ctx.fillText('UNREAL OBSERVATORY · 1V1 SHOWDOWN', W / 2, 42);

      const blob = await new Promise((r) => out.toBlob(r, 'image/png'));
      downloadBlob(blob, `${two[0].id}-vs-${two[1].id}.png`);
    } finally {
      btn.disabled = false;
    }
  }

  root.addEventListener('click', async (ev) => {
    const btn = ev.target.closest('.v-bar button');
    if (!btn) return;
    const d = btn.dataset.do;
    if (d === 'armed') {
      armed = !armed;
      btn.setAttribute('aria-pressed', armed);
      loadSide(0);
      loadSide(1);
    }
    if (d === 'poster') saveShowdown(btn);
    if (d === 'taunt') {
      const mine = ++tauntRun;
      const said = $('.v-said', root);
      const two = now.map((k) => by.get(k));
      let played = 0;
      for (const x of two) {
        if (mine !== tauntRun || dead) return;
        const { full } = await fullBot(x.era, x.id);
        const t = await tauntFor(x.era, full);
        if (!t) continue;
        played++;
        const q = line(t.text);
        said.textContent = q ? `${splitName(x.name)[0]}: “${q}”` : `${splitName(x.name)[0]} taunts…`;
        await clip(t.src).catch(() => {});
        await new Promise((r) => setTimeout(r, 240));
      }
      if (mine === tauntRun) said.textContent = played ? '' : 'Neither fighter has a voice pack.';
    }
  });
}

/* ==================== 4v4 LIVE 3D SQUAD BUILDER & POSTER ==================== */
const PRESETS = [
  {
    name: 'UT99 Legends vs UT4 Black Legion',
    red: ['ut99/boss-boss-xan', 'ut99/soldier-blkt-malcom', 'ut99/sgirl-army-lauren', 'ut99/commando-goth-grail'],
    blue: ['ut4/blacklegion-loque', 'ut4/blacklegion-necroth', 'ut4/blacklegion-raven', 'ut4/blacklegion-malakai'],
  },
  {
    name: 'Na Pali Monsters vs UT2004 All-Stars',
    red: ['unreal/sp-skaarj-warrior', 'unreal/sp-warlord', 'unreal/sp-titan', 'unreal/sp-krall'],
    blue: ['ut2004/xan', 'ut2004/malcolm', 'ut2004/lauren', 'ut2004/clanlord'],
  },
  {
    name: 'UT2003 All-Stars vs UT3 All-Stars',
    red: ['ut2003/gorge', 'ut2003/malcolm', 'ut2003/brock', 'ut2003/sapphire'],
    blue: ['ut3/reaper', 'ut3/akasha', 'ut3/lauren', 'ut3/matrix'],
  },
];

export function squadMatchup(root, bots, table, signal) {
  const key = (x) => `${x.era}/${x.id}`, by = new Map(bots.map((x) => [key(x), x]));
  const games = ERAS.filter((e) => bots.some((x) => x.era === e.id));
  const opts = (sel) => games.map((e) => `<optgroup label="${e.long}">${bots.filter((x) => x.era === e.id).map((x) => `<option value="${key(x)}"${key(x) === sel ? ' selected' : ''}>${esc(splitName(x.name)[0])}</option>`).join('')}</optgroup>`).join('');
  const safe = (ids, fallback) => ids.map((id, i) => (by.has(id) ? id : key(bots[(fallback + i * 7) % bots.length])));
  let teams = [safe(PRESETS[0].red, 0), safe(PRESETS[0].blue, 20)];
  let teamTint = true, armed = true;

  root.innerHTML = `<h2>4v4 Squad Builder</h2>
    <p>Assemble two four-fighter squads from any era, pose all eight live in 3D, and export a 1920×1080 team poster.</p>
    <div class="squad-presets">${PRESETS.map((p, i) => `<button data-preset="${i}">${esc(p.name)}</button>`).join('')}<button data-preset="random">Random 4v4</button></div>
    <div class="v-bar squad-tools"><button data-do="tint" aria-pressed="true">Team colours</button><button data-do="armed" aria-pressed="true">Armed with favourites</button><button data-do="poster">Save 4v4 poster PNG</button></div>
    <div class="squad-stage">
      <div class="squad-side is-red" data-side="0"></div>
      <span class="squad-vs" aria-hidden="true">VS</span>
      <div class="squad-side is-blue" data-side="1"></div>
      <canvas class="sq-canvas" aria-hidden="true"></canvas>
    </div>
    <div class="squad-grid">
      <div class="squad-col" data-team="0"><h3>Red Squad</h3><div class="squad-slots"></div></div>
      <div class="squad-mid"></div>
      <div class="squad-col" data-team="1"><h3>Blue Squad</h3><div class="squad-slots"></div></div>
    </div>`;

  const stageEl = $('.squad-stage', root), canvas = $('.sq-canvas', root);
  let paint = null, started = false, seen = false, dead = false, mouse = null;
  const figs = Array(8).fill(null), tokens = Array(8).fill(0);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const slotIndex = (ti, si) => ti * 4 + si;
  const stageSlot = (ti, si) => root.querySelector(`.squad-side[data-side="${ti}"] .sq-slot[data-s="${si}"]`);

  async function loadSlot(ti, si) {
    if (!started || !paint?.ok || dead) return;
    const idx = slotIndex(ti, si);
    const tok = ++tokens[idx];
    const x = by.get(teams[ti][si]);
    const el = stageSlot(ti, si);
    el?.classList.remove('live');
    try {
      const res = await loadFigure(paint, x.era, x.id, { armed, faceDir: ti === 0 ? -0.34 : 0.34 });
      if (!res || tok !== tokens[idx] || dead) { if (res?.fig) paint.release(res.fig); return; }
      if (figs[idx]) paint.release(figs[idx]);
      figs[idx] = res.fig;
      stageSlot(ti, si)?.classList.add('live');
    } catch { /* keep portrait fallback */ }
  }

  function loadAllSlots() {
    for (let ti = 0; ti < 2; ti++) for (let si = 0; si < 4; si++) loadSlot(ti, si);
  }

  const draw = () => {
    const picked = teams.map((list) => list.map((k) => by.get(k)));
    teams.forEach((list, ti) => {
      const sideEl = root.querySelector(`.squad-side[data-side="${ti}"]`);
      sideEl.innerHTML = list.map((k, si) => {
        const x = by.get(k);
        return `<a class="sq-slot" data-s="${si}" href="${botUrl(x.era, x.id)}"><img src="${figure(x.era, x.id)}" width="180" height="240" loading="lazy" alt=""><span>${esc(splitName(x.name)[0])}<small>${eraOf(x.era).name}</small></span></a>`;
      }).join('');
      const box = root.querySelector(`.squad-col[data-team="${ti}"] .squad-slots`);
      box.innerHTML = list.map((k, si) => {
        const x = by.get(k);
        return `<div class="squad-slot"><a class="tile s-tile" href="${botUrl(x.era, x.id)}" style="${paperStyle(backdrop(x.era, autoTone(table, x.era, x.id)))}"><img src="${figure(x.era, x.id)}" width="150" height="200" loading="lazy" alt=""><span>${esc(splitName(x.name)[0])}<small>${eraOf(x.era).name}</small></span></a>
          <label><span class="sr">${ti ? 'Blue' : 'Red'} slot ${si + 1}</span><select data-t="${ti}" data-s="${si}">${opts(k)}</select></label></div>`;
      }).join('');
    });
    const avg = (list, k) => Math.round((list.reduce((s, x) => s + (x.stats?.[k] ?? 0), 0) / list.length) * 100);
    const avgs = ROWS.map(([k, label]) => [label, avg(picked[0], k), avg(picked[1], k)]);
    const redSum = avgs.reduce((s, [, a]) => s + a, 0), blueSum = avgs.reduce((s, [, , b]) => s + b, 0);
    const diff = redSum - blueSum;
    const edge = diff === 0 ? 'Evenly matched on paper.' : `${diff > 0 ? 'Red Squad' : 'Blue Squad'} edges ahead by ${Math.abs(diff)} total stat points.`;
    $('.squad-mid', root).innerHTML = `<p class="squad-verdict">${edge}</p>`
      + avgs.map(([label, a, b]) => `<div class="duel"><b>${a}</b><i style="--v:${a}%"></i><span>${label}</span><i style="--v:${b}%"></i><b>${b}</b></div>`).join('');
  };

  function start3d() {
    if (started || dead) return;
    started = true;
    paint = new Painter(canvas);
    if (!paint.ok) return;
    loadAllSlots();
    let last = performance.now();
    const tick = (t) => {
      if (dead) return;
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      if (seen && figs.some(Boolean)) {
        paint.begin();
        const o = stageEl.getBoundingClientRect();
        for (let ti = 0; ti < 2; ti++) {
          for (let si = 0; si < 4; si++) {
            const idx = slotIndex(ti, si), f = figs[idx];
            if (!f) continue;
            const el = stageSlot(ti, si);
            if (!el) continue;
            const r = el.getBoundingClientRect();
            if (r.width < 10 || r.height < 10) continue;
            const want = f.front + (mouse === null ? Math.sin(t / 2800 + idx) * 0.14 : Math.max(-0.45, Math.min(0.45, (mouse - r.left - r.width / 2) / innerWidth * 1.1)));
            if (!calm) { f.yaw += (want - f.yaw) * (1 - Math.exp(-dt * 4)); paint.advance(f, dt); }
            const H = f.size.height + (f.size.over || 0) + f.lift;
            const dist = fit(f, r.width, r.height, 0.72, 0.88);
            paint.draw(f, {
              rect: [r.left - o.left, r.top - o.top, r.width, r.height],
              look: ti === 0 ? RED_LOOK : BLUE_LOOK,
              team: teamTint ? (ti === 0 ? RED_TINT : BLUE_TINT) : null,
              shift: [0, 0.07],
              cam: { pitch: 0.04, dist, y: H / 2 },
            });
          }
        }
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  const io = new IntersectionObserver(([e]) => {
    seen = e.isIntersecting;
    if (seen) start3d();
  }, { rootMargin: '250px' });
  io.observe(stageEl);

  const onMove = (ev) => { if (ev.pointerType === 'mouse') mouse = ev.clientX; };
  addEventListener('pointermove', onMove, { signal, passive: true });
  signal?.addEventListener('abort', () => {
    dead = true;
    io.disconnect();
    figs.forEach((f) => f && paint?.release(f));
    paint?.gl?.getExtension('WEBGL_lose_context')?.loseContext();
  });

  async function saveSquadPoster(btn) {
    btn.disabled = true;
    const W = 1920, H = 1080;
    try {
      const glCanvas = document.createElement('canvas');
      glCanvas.width = W; glCanvas.height = H;
      const off = new Painter(glCanvas, { preserveDrawingBuffer: true });
      const out = document.createElement('canvas');
      out.width = W; out.height = H;
      const ctx = out.getContext('2d');

      const gRed = ctx.createRadialGradient(W * 0.25, H * 0.45, 0, W * 0.25, H * 0.45, H * 0.85);
      gRed.addColorStop(0, '#5a161b'); gRed.addColorStop(0.6, '#2d0b10'); gRed.addColorStop(1, '#140407');
      ctx.fillStyle = gRed; ctx.fillRect(0, 0, W / 2, H);

      const gBlue = ctx.createRadialGradient(W * 0.75, H * 0.45, 0, W * 0.75, H * 0.45, H * 0.85);
      gBlue.addColorStop(0, '#143470'); gBlue.addColorStop(0.6, '#091b40'); gBlue.addColorStop(1, '#040c1f');
      ctx.fillStyle = gBlue; ctx.fillRect(W / 2, 0, W / 2, H);

      const flat = [...teams[0].map((k, si) => ({ ti: 0, si, x: by.get(k) })), ...teams[1].map((k, si) => ({ ti: 1, si, x: by.get(k) }))];
      if (off.ok) {
        const loaded = await Promise.all(flat.map(({ ti, x }) => loadFigure(off, x.era, x.id, { armed, faceDir: ti === 0 ? -0.36 : 0.36 })));
        off.dpr = 1;
        off.gl.disable(off.gl.SCISSOR_TEST);
        off.gl.viewport(0, 0, off.gl.drawingBufferWidth, off.gl.drawingBufferHeight);
        off.gl.clearColor(0, 0, 0, 0);
        off.gl.clear(off.gl.COLOR_BUFFER_BIT | off.gl.DEPTH_BUFFER_BIT | off.gl.STENCIL_BUFFER_BIT);
        const padX = 48, gapCenter = 76;
        const slotW = (W / 2 - padX - gapCenter / 2) / 4;
        loaded.forEach((res, idx) => {
          if (!res?.fig) return;
          const { ti, si } = flat[idx], f = res.fig;
          const rx = ti === 0 ? padX + si * slotW : W / 2 + gapCenter / 2 + si * slotW;
          const ry = 140, rh = 770;
          const fh = f.size.height + (f.size.over || 0) + f.lift;
          const dist = fit(f, slotW, rh, 0.78, 0.9);
          off.draw(f, {
            rect: [rx, ry, slotW, rh],
            look: ti === 0 ? RED_LOOK : BLUE_LOOK,
            team: teamTint ? (ti === 0 ? RED_TINT : BLUE_TINT) : null,
            shift: [0, 0.02],
            cam: { pitch: 0.04, dist, y: fh / 2 },
          });
        });
        const layer = off.readCanvas();
        if (layer) ctx.drawImage(layer, 0, 0, W, H);
        loaded.forEach((r) => r?.fig && off.release(r.fig));
        off.gl.getExtension('WEBGL_lose_context')?.loseContext();
      }

      // Header, VS emblem, names & footer score
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(W / 2 - 1, 0, 2, H);
      ctx.fillStyle = '#090d16';
      ctx.beginPath(); ctx.arc(W / 2, H * 0.48, 48, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.font = '700 44px "Chakra Petch", sans-serif';
      ctx.fillText('VS', W / 2, H * 0.48 + 15);

      ctx.font = '700 54px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#ff9d96';
      ctx.fillText('RED SQUAD', W * 0.25, 92);
      ctx.fillStyle = '#8cc4ff';
      ctx.fillText('BLUE SQUAD', W * 0.75, 92);

      const padX = 48, gapCenter = 76;
      const slotW = (W / 2 - padX - gapCenter / 2) / 4;
      flat.forEach(({ ti, si, x }) => {
        const cx = (ti === 0 ? padX + si * slotW : W / 2 + gapCenter / 2 + si * slotW) + slotW / 2;
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 26px "Chakra Petch", sans-serif';
        ctx.fillText(splitName(x.name)[0].toUpperCase(), cx, H - 96);
        ctx.fillStyle = 'rgba(235,242,255,0.72)';
        ctx.font = '500 18px Inter, sans-serif';
        ctx.fillText(eraOf(x.era).name, cx, H - 68);
      });

      const verdict = $('.squad-verdict', root)?.textContent || '';
      ctx.fillStyle = 'rgba(255,255,255,0.76)';
      ctx.font = '600 22px "Chakra Petch", sans-serif';
      ctx.fillText(`UNREAL OBSERVATORY · 4V4 SQUAD LINEUP · ${verdict.toUpperCase()}`, W / 2, H - 26);

      const blob = await new Promise((r) => out.toBlob(r, 'image/png'));
      downloadBlob(blob, 'unreal-4v4-squad.png');
    } finally {
      btn.disabled = false;
    }
  }

  root.addEventListener('change', (ev) => {
    const sel = ev.target.closest('select[data-t]');
    if (!sel) return;
    const ti = Number(sel.dataset.t), si = Number(sel.dataset.s);
    teams[ti][si] = sel.value;
    draw();
    loadSlot(ti, si);
  });
  root.addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    if (b.dataset.preset) {
      if (b.dataset.preset === 'random') {
        const pool = [...bots].sort(() => Math.random() - 0.5).slice(0, 8).map(key);
        teams = [pool.slice(0, 4), pool.slice(4, 8)];
      } else {
        const p = PRESETS[Number(b.dataset.preset)];
        teams = [safe(p.red, 0), safe(p.blue, 20)];
      }
      draw();
      loadAllSlots();
      return;
    }
    if (b.dataset.do === 'tint') {
      teamTint = !teamTint;
      b.setAttribute('aria-pressed', teamTint);
    }
    if (b.dataset.do === 'armed') {
      armed = !armed;
      b.setAttribute('aria-pressed', armed);
      loadAllSlots();
    }
    if (b.dataset.do === 'poster') saveSquadPoster(b);
  });
  draw();
}
