/* How the bots think: playable versions of the rules, the state list, and the recorded UT99 duel. */
import { backdrop, paperStyle } from '../paper.js';
import { $, $$, esc, json, clock, ICON } from '../ui.js';

const pct = (v) => Math.round(Math.max(0, Math.min(1, v)) * 100);
const signed = (v) => `${v < 0 ? '−' : '+'}${Math.abs(v).toFixed(2)}`;

// Each rule returns one sentence and up to two bars: [label, 0..100, text].
const RULES = {
  'unreal-attitude': ({ dist, sight, aggr, hp }) => {
    const floor = 0.28 - aggr * 0.22, flees = hp / 100 < floor;
    const say = dist > sight ? 'It has not noticed you. Only a noise would wake it.' : flees ? 'It runs. Its health fell below its courage.' : 'It has seen you and attacks.';
    return [say, [['Health it needs to stay brave', pct(floor), `${pct(floor)}%`], ['Distance it can see', pct(sight / 5000), `${sight} units`]]];
  },
  'unreal-fire': ({ skill, tba, lead }) => {
    const wait = Math.max(0.15, tba * (1.25 - skill * 0.25)), aim = Math.min(1, lead * (0.45 + skill * 0.18));
    return [`One attack every ${wait.toFixed(2)} seconds.`, [['Rate of fire', pct(0.63 / wait), `${wait.toFixed(2)} s`], ['Aims ahead of a moving target', pct(aim), `${pct(aim)}%`]]];
  },
  'ue2-dodge': ({ skill, strafe, jump }) => {
    const p = Math.max(0, Math.min(1, skill * 0.11 + strafe * 0.35 + jump * 0.2));
    const say = p > 0.72 ? 'Expect it to dodge most rockets.' : p > 0.45 ? 'It dodges about every second shot.' : 'It mostly just strafes.';
    return [say, [['Chance to dodge a shot', pct(p), `${pct(p)}%`]]];
  },
  'ue2-aim': ({ skill, acc, react }) => {
    const deg = Math.max(0.4, (7 - skill) * 1.15 - acc * 2.2), ms = Math.max(80, Math.round(420 - skill * 42 - react * 95));
    return [deg < 2 ? 'Hardly ever misses.' : `Shots land within ${deg.toFixed(1)} degrees of you.`, [['Precision', pct(1 - deg / 10), `±${deg.toFixed(1)}°`], ['Reaction', pct(1 - ms / 550), `${ms} ms`]]];
  },
  'ut3-warfare': ({ skill, tactics, dist }) => {
    const orb = 0.45 + tactics * 0.25 + skill * 0.05;
    return [dist >= 1600 ? 'Far enough to take the hoverboard.' : 'Close enough to go on foot, weapon ready.', [['How much the orb matters to it', pct(orb), `${pct(orb)}%`]]];
  },
  'ut4-aim': ({ skill, acc, speed }) => {
    const lag = Math.max(60, Math.round(520 - 62 * skill)), deg = Math.max(0.5, (7 - skill) * 1.25 - acc * 2.4 + (speed / 1000) * 1.8);
    return [`Its aim trails you by ${lag} milliseconds.`, [['Precision', pct(1 - deg / 11), `±${deg.toFixed(1)}°`], ['Tracking', pct(1 - lag / 600), `${lag} ms`]]];
  },
  'ut99-nerve': ({ skill, aggr, rs }) => {
    const t = aggr + 0.2 - skill * 0.06;
    return [rs > t ? 'It is afraid and retreats.' : 'It stands and fights.', [['Your strength as it sees it', pct((rs + 1) / 2.6), signed(rs)], ['Its breaking point', pct((t + 1) / 2.6), signed(t)]]];
  },
  'ut99-combo': ({ skill }) => {
    const p = Math.min(1, 0.3 + 0.35 * skill);
    let hits = 0;
    for (let i = 0; i < 40; i++) hits += Math.random() < p;
    return [`Of 40 shock balls it just turned ${hits} into combos.`, [['Chance to try the combo', pct(p), `${pct(p)}%`]]];
  },
};

const UT99 = {
  labs: [
    { kind: 'ut99-nerve', title: 'Fight or run', desc: 'Every UT99 bot compares your strength with its own: health, weapon, armour. If you look stronger than its nerve allows, it runs.', formula: 'afraid if RelativeStrength > Aggressiveness + 0.2 - Skill * 0.06',
      sliders: [{ key: 'skill', label: 'Bot skill, Novice to Godlike', min: 0, max: 3, step: 0.1, value: 3, decimals: 1 }, { key: 'aggr', label: 'Aggressiveness', min: -0.5, max: 1, step: 0.05, value: 0.2, decimals: 2 }, { key: 'rs', label: 'How strong you look', min: -1, max: 1.6, step: 0.05, value: 0.6, decimals: 2 }] },
    { kind: 'ut99-combo', title: 'The shock combo', desc: 'After firing a shock ball, a bot rolls a die to decide whether it shoots the ball itself. From skill 2 on, the answer is always yes.', formula: 'combo if FRand() < 0.30 + 0.35 * Skill',
      sliders: [{ key: 'skill', label: 'Bot skill, Novice to Godlike', min: 0, max: 3, step: 0.1, value: 1, decimals: 1 }] },
  ],
  fsm: [
    ['Roaming', 'Nobody in sight. The bot walks from item to item, always towards the one it wants most.', 'Wait on the way to the Shield Belt. It will come.'],
    ['Hunting', 'It lost sight of you and runs to where it last saw you.', 'Turn a corner and double back. It keeps believing in your old position.'],
    ['Retreating', 'You looked too strong. It backs off, still shooting, and heads for health or armour.', 'Push now. This is when it is weakest.'],
    ['TacticalMove', 'In a fight, it strafes and dodges between shots.', 'Use splash damage: flak, rockets, the shock combo.'],
    ['Charging', 'Confident and well armed, it runs straight at you.', 'Walk backwards and shoot. It will not swerve much.'],
    ['VictoryDance', 'It has just won a fight and takes a moment to celebrate.', 'Shoot it. It is not looking.'],
    ['Acquisition', 'It has seen or heard you and is turning around.', 'The first shot is yours if you are quick.'],
    ['RangedAttack', 'It stands still or walks slowly to aim.', 'Never cross its corridor in a straight line.'],
  ].map(([id, behavior, counter]) => ({ id, behavior, counter })),
};

const plain = (html) => esc(String(html).replace(/<[^>]+>/g, ''));

export async function minds(root, era, signal) {
  const data = era === 'ut99' ? UT99 : await json(`/bots/${era}/data/brain.json`);
  if (signal.aborted) return;
  const duel = era === 'ut99' ? (await json('/bots/ut99/data/mind-duel.json')).fsmPct : null;
  root.innerHTML = `<h2>How they think</h2>
    <p>Simplified versions of the rules in the game's code. Move the sliders and see what the bot would do.</p>
    <div class="labs">${data.labs.map((lab, i) => `<div class="lab" data-lab="${i}"><h3>${esc(lab.title.replace(/ (Lab|Simulator)$/, ''))}</h3><p>${plain(lab.desc)}</p>
      ${lab.sliders.map((s) => `<label><span>${esc(s.label)}</span><output></output><input type="range" data-k="${s.key}" min="${s.min}" max="${s.max}" step="${s.step}" value="${s.value}"></label>`).join('')}
      <p class="verdict" aria-live="polite"></p><div class="meters"></div><code>${esc(lab.formula)}</code></div>`).join('')}</div>
    <h3 class="states-h">What a bot can be doing</h3>
    <div class="states">${data.fsm.map((f) => `<details name="state"><summary><code>${esc(f.id)}</code>${duel?.[f.id] ? `<small>${duel[f.id]}% of the duel below</small>` : ''}</summary>
      <p>${plain(f.behavior)}</p>${f.trigger ? `<p><b>When.</b> ${plain(f.trigger)}</p>` : ''}<p><b>How to beat it.</b> ${plain(f.counter)}</p></details>`).join('')}</div>`;
  const run = (el) => {
    const lab = data.labs[el.dataset.lab], v = {};
    lab.sliders.forEach((s) => {
      const input = $(`[data-k=${s.key}]`, el);
      v[s.key] = Number(input.value);
      input.previousElementSibling.textContent = `${v[s.key].toFixed(s.decimals ?? 2)}${s.unit || ''}`;
    });
    const rule = RULES[lab.kind];
    if (!rule) return;
    const [say, bars] = rule(v);
    $('.verdict', el).textContent = say;
    $('.meters', el).innerHTML = bars.map(([l, p, t]) => `<div><span>${l}</span><i style="--v:${p}%"></i><b>${t}</b></div>`).join('');
  };
  $$('.lab', root).forEach(run);
  root.addEventListener('input', (e) => { const l = e.target.closest('.lab'); if (l) run(l); });
}

/* ---------- Loque against Xan, recorded on DM-Deck16][ ---------- */
const ARMS = { '': 'no weapon', enforcer: 'Enforcer', ShockRifle: 'Shock Rifle', PulseGun: 'Pulse Gun', ImpactHammer: 'Impact Hammer', SniperRifle: 'Sniper Rifle', UT_Eightball: 'Rocket Launcher', UT_FlakCannon: 'Flak Cannon', minigun2: 'Minigun' };
const COL = { p1: '#8fd0ff', p2: '#ffb648', fear: '#ff6b5e' };
export async function replay(root, signal) {
  const [duel, map] = await Promise.all([json('/bots/ut99/data/mind-duel.json'), json('/bots/ut99/data/dm-deck16-2.json')]);
  if (signal.aborted) return;
  const who = { p1: 'Loque', p2: 'Xan' }, T = duel.duration;
  const events = duel.events.filter((e) => e.kind !== 'fear' || e.rs > 0.75);
  const text = (e) => ({
    kill: () => `${who[e.killer] || 'The map'} kills ${who[e.victim] || e.victim}`,
    combo: () => `${who[e.bot]} shoots a shock combo`,
    voice: () => `${who[e.bot]} says “${e.text}”`,
    goal: () => `${who[e.bot]} plans: “${e.text}”`,
    fear: () => `${who[e.bot]} loses its nerve`,
  }[e.kind]?.() || e.kind);
  root.style.cssText = paperStyle(backdrop('ut99', 'dark'));
  root.innerHTML = `<h2>Inside two minds</h2>
    <p>Five minutes of ${who.p1} against ${who.p2} on ${esc(duel.mapName)}, both Godlike, with every thought recorded from the running game. The dashed line leads to where a bot believes its enemy is. ${who.p1} won ${duel.score.p1} to ${duel.score.p2}.</p>
    <div class="board"><canvas role="img" aria-label="Map of the duel"></canvas>
      ${['p1', 'p2'].map((p) => `<div class="mind ${p}"><b>${who[p]}</b><span class="score">0</span><span class="doing"></span><span class="feel"></span><span class="gear"></span></div>`).join('')}</div>
    <div class="controls"><button data-do="play">${ICON.pause}<span class="sr">Play or pause</span></button><span class="time"></span>
      <div class="scrub" role="slider" tabindex="0" aria-label="Time in the duel" aria-valuemin="0" aria-valuemax="${Math.round(T)}">${duel.events.filter((e) => e.kind === 'kill').map((e) => `<i style="left:${(e.t / T) * 100}%;background:${COL[e.killer] || '#fff'}"></i>`).join('')}</div>
      <button data-speed="1">1×</button><button data-speed="2">2×</button><button data-speed="4">4×</button></div>
    <div class="moments">${[...duel.moments].sort((x, y) => x.t - y.t).map((m) => `<button data-t="${m.t}"><b>${clock(m.t)}</b> ${esc(m.title.replace(' — ', ', '))}</button>`).join('')}</div>
    <details class="log"><summary>Everything that happened</summary><div>${events.map((e) => `<button data-t="${Math.max(0, e.t - 1.5)}"><b>${clock(e.t)}</b> ${esc(text(e))}</button>`).join('')}</div></details>
    <p>The film about this duel: <button class="film-open">Inside the Mind of Loque</button></p><div class="film-box"></div>`;

  let t = duel.moments[0]?.t ?? 0, on = true, speed = 1, seen = false, last = performance.now();
  const cv = $('canvas', root), g = cv.getContext('2d'), ca = Math.cos(map.ang || 0), sa = Math.sin(map.ang || 0);
  // The floor plan is stored turned by `ang`; turned back, it fits the recorded positions and stands straight.
  const floors = map.floors.map((p) => (Array.isArray(p[0][0]) ? p[0] : p).map(([x, y]) => [x * ca + y * sa, y * ca - x * sa]));
  const xs = floors.flat().map((p) => p[0]), ys = floors.flat().map((p) => p[1]);
  const lo = [Math.min(...xs), Math.min(...ys)], hi = [Math.max(...xs), Math.max(...ys)];
  const S = duel.samples;
  const index = (time) => { let l = 0, h = S.length - 1; while (l < h) { const m = (l + h + 1) >> 1; if (S[m].t <= time) l = m; else h = m - 1; } return l; };
  const between = (p, q, f) => {
    if (Math.hypot(q.x - p.x, q.y - p.y) > 450) return p;
    let d = q.yaw - p.yaw;
    if (d > 32768) d -= 65536;
    if (d < -32768) d += 65536;
    return { ...p, x: p.x + (q.x - p.x) * f, y: p.y + (q.y - p.y) * f, yaw: p.yaw + d * f };
  };
  const draw = () => {
    const k = Math.min(devicePixelRatio || 1, 2), W = cv.clientWidth, H = cv.clientHeight;
    if (cv.width !== Math.round(W * k) || cv.height !== Math.round(H * k)) { cv.width = Math.round(W * k); cv.height = Math.round(H * k); }
    g.setTransform(k, 0, 0, k, 0, 0);
    g.clearRect(0, 0, W, H);
    const s = Math.min((W - 40) / (hi[0] - lo[0]), (H - 40) / (hi[1] - lo[1]));
    const X = (x) => W / 2 + (x - (lo[0] + hi[0]) / 2) * s, Y = (y) => H / 2 + (y - (lo[1] + hi[1]) / 2) * s;
    const P = (x, y) => [X(x), Y(y)];
    g.fillStyle = 'rgba(255,240,215,.10)';
    g.strokeStyle = 'rgba(255,240,215,.28)';
    g.lineWidth = 0.8;
    for (const f of floors) { g.beginPath(); f.forEach((p, i) => (i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1])))); g.closePath(); g.fill(); g.stroke(); }
    const i = index(t), A = S[i], B = S[Math.min(i + 1, S.length - 1)], f = Math.max(0, Math.min(1, (t - A.t) / Math.max(0.001, B.t - A.t)));
    for (const p of ['p1', 'p2']) {
      g.strokeStyle = COL[p]; g.globalAlpha = 0.5; g.lineWidth = 2; g.beginPath();
      let prev = null;
      for (let n = Math.max(0, i - 34); n <= i; n++) {
        const q = S[n][p], c = P(q.x, q.y);
        if (prev && Math.hypot(prev.x - q.x, prev.y - q.y) < 450) g.lineTo(...c); else g.moveTo(...c);
        prev = q;
      }
      g.stroke(); g.globalAlpha = 1;
    }
    for (const p of ['p1', 'p2']) {
      const b = between(A[p], B[p], f), c = P(b.x, b.y), dead = b.st === 'Dying', afraid = b.att === 0 && !dead, yaw = (b.yaw / 65536) * Math.PI * 2;
      if (!dead) {
        g.fillStyle = COL[p]; g.globalAlpha = 0.2; g.beginPath(); g.moveTo(...c); g.arc(c[0], c[1], 64, yaw - 0.42, yaw + 0.42); g.fill(); g.globalAlpha = 1;
        if (b.ls && !b.los) {
          const q = P(b.ls[0], b.ls[1]);
          g.strokeStyle = COL[p]; g.lineWidth = 1.6; g.setLineDash([5, 5]); g.beginPath(); g.moveTo(...c); g.lineTo(...q); g.stroke(); g.setLineDash([]);
          g.beginPath(); g.arc(q[0], q[1], 8, 0, 7); g.stroke();
        }
      }
      if (afraid) { g.strokeStyle = COL.fear; g.lineWidth = 2.5; g.beginPath(); g.arc(c[0], c[1], 14, 0, 7); g.stroke(); }
      g.fillStyle = dead ? '#8a7d6b' : COL[p]; g.beginPath(); g.arc(c[0], c[1], dead ? 5 : 7.5, 0, 7); g.fill();
      g.font = '600 13px Inter, sans-serif'; g.fillText(who[p], c[0] + 13, c[1] - 11);
      const m = $(`.mind.${p}`, root);
      $('.score', m).textContent = duel.events.filter((e) => e.kind === 'kill' && e.killer === p && e.t <= t).length;
      $('.doing', m).textContent = b.st;
      $('.feel', m).textContent = dead ? 'Dead' : afraid ? 'Afraid' : 'Wants to fight';
      m.classList.toggle('afraid', afraid);
      $('.gear', m).textContent = dead ? '' : `${Math.max(0, b.hp)} health, ${ARMS[b.wp] || b.wp}`;
    }
    root.style.setProperty('--at', `${(t / T) * 100}%`);
    $('.controls .time', root).textContent = `${clock(t)} / ${clock(T)}`;
    bar.setAttribute('aria-valuenow', Math.round(t));
  };
  const bar = $('.scrub', root), show = () => {
    $('[data-do=play]', root).innerHTML = `${on ? ICON.pause : ICON.play}<span class="sr">Play or pause</span>`;
    $$('[data-speed]', root).forEach((b) => b.setAttribute('aria-pressed', Number(b.dataset.speed) === speed));
  };
  show();
  const go = (e) => { const r = bar.getBoundingClientRect(); t = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * T; };
  bar.addEventListener('pointerdown', (e) => { bar.setPointerCapture(e.pointerId); go(e); });
  bar.addEventListener('pointermove', (e) => { if (e.buttons) go(e); });
  bar.addEventListener('keydown', (e) => { const d = { ArrowRight: 3, ArrowLeft: -3 }[e.key]; if (d) { e.preventDefault(); t = Math.max(0, Math.min(T, t + d)); } });
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.do === 'play') on = !on;
    if (b.dataset.speed) speed = Number(b.dataset.speed);
    if (b.dataset.t) { t = Number(b.dataset.t); on = true; $('.board', root).scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    if (b.classList.contains('film-open')) $('.film-box', root).innerHTML = '<iframe src="https://www.youtube-nocookie.com/embed/q_0QLPgdxqE?autoplay=1" title="Inside the Mind of Loque" allow="autoplay; encrypted-media; fullscreen" allowfullscreen></iframe>';
    show();
  });
  const io = new IntersectionObserver(([x]) => { seen = x.isIntersecting; });
  io.observe(cv);
  const loop = (now) => {
    if (signal.aborted) { io.disconnect(); return; }
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (seen) { if (on) t = (t + dt * speed) % T; draw(); }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

/* ---------- The 32 practice bots of UT99's User.ini ---------- */
export function roster99(root, rows) {
  const cols = [['name', 'Name'], ['face', 'Face it wears'], ['accuracy', 'Accuracy'], ['combatStyle', 'Combat style'], ['alertness', 'Alertness'], ['camping', 'Camping'], ['strafing', 'Strafing'], ['favWeapon', 'Favourite weapon']];
  let by = 'accuracy', dir = -1;
  root.innerHTML = `<h2>The practice squad</h2><p>The 32 bots UT99 gives you in a practice match, straight from its <code>User.ini</code>. Some wear a face that belongs to somebody else. Click a column to sort.</p>
    <div class="table"><table><thead><tr>${cols.map(([k, l]) => `<th><button data-k="${k}">${l}</button></th>`).join('')}</tr></thead><tbody></tbody></table></div>`;
  const draw = () => {
    const list = [...rows].sort((a, b) => (typeof a[by] === 'number' ? a[by] - b[by] : String(a[by]).localeCompare(b[by])) * dir);
    $('tbody', root).innerHTML = list.map((r) => `<tr>${cols.map(([k]) => `<td>${typeof r[k] === 'number' ? r[k].toFixed(2) : esc(String(r[k]).replace('Adaptive (All)', 'Any'))}</td>`).join('')}</tr>`).join('');
    $$('th', root).forEach((h) => h.setAttribute('aria-sort', $('button', h).dataset.k === by ? (dir > 0 ? 'ascending' : 'descending') : 'none'));
  };
  root.addEventListener('click', (e) => {
    const k = e.target.closest('th button')?.dataset.k;
    if (!k) return;
    dir = k === by ? -dir : (typeof rows[0][k] === 'number' ? -1 : 1);
    by = k;
    draw();
  });
  draw();
}
