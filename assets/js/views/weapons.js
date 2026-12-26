/* /weapons/<game>/: 3D weapon turntable, real SFX, bot favourites, and ballistics calculator. */
import { Stage, MODES } from '../stage.js';
import { era as eraOf, css } from '../paper.js';
import { $, $$, esc, json, store, weaponSkins, studioPaper, weaponImg, weaponTile, botUrl, splitName, eraNav, ICON, pick } from '../ui.js';
import { pressClip } from '../player.js';
import { weaponCompare } from './armory.js';

const LOOKS = [['lit', 'Studio'], ['holo', 'Hologram'], ['wire', 'Wireframe'], ['retro', '1999 pixels']];
const PAPERS = [['auto', 'Match the skin'], ...['light', 'grey', 'dark'].map((t) => [t, t[0].toUpperCase() + t.slice(1)])];
const START = { unreal: 'asmd', ut99: 'shock-rifle', ut2003: 'shock-rifle', ut2004: 'flak-cannon', ut3: 'shock-rifle', ut4: 'flak-cannon' };

/* tiers: [armour points above this floor, share of the damage they take], highest floor first.
 * Damage a tier has no points left for goes on to the next one, and at the end to the health. */
export function calcBallistics(dmg, rof, hp, armor, tiers, amp) {
  if (!dmg || dmg <= 0) return { hit: 0, shots: 0, ttk: 0, dps: 0, hpLeft: hp, armorLeft: armor };
  const hit = Math.round(dmg * amp);
  const step = (h, a) => {
    let rest = hit, soaked = 0;
    for (const [floor, share] of tiers) {
      if (a <= floor || rest <= 0) continue;
      const want = Math.round(rest * share), took = Math.min(a - floor, want);
      a -= took;
      soaked += took;
      if (took === want) break;
      rest -= took / share;
    }
    return [Math.max(0, h - (hit - soaked)), a];
  };
  const [hp1, ar1] = step(hp, armor);
  let h = hp, a = armor, n = 0;
  while (h > 0 && n < 200) { [h, a] = step(h, a); n++; }
  const ttk = n > 1 && rof > 0 ? (n - 1) / rof : 0;
  return { hit, shots: n, ttk, dps: Math.round(dmg * amp * (rof || 0)), hpLeft: hp1, armorLeft: ar1 };
}

const soak = ({ tiers }) => [...new Set([tiers.at(-1)[1], tiers[0][1]])].map((v) => Math.round(v * 100)).join('–') + '%';
const figure = (m) => `${m.est ? '≈ ' : ''}${m.dmg}`;

export default async function weapons(root, { era, signal, colour, hash: firstHash, attach }) {
  const e = eraOf(era);
  const [table, armory, botHub, arms] = await Promise.all([
    weaponSkins(), json('/weapons/data/armory.json'), json('/bots/data/hub-index.json'), json(`/bots/${era}/data/weapons.json`),
  ]);
  const list = armory.weapons.filter((w) => w.era === era);
  const byId = new Map(list.map((w) => [w.id, w]));
  // Monsters fight with claws and spells of their own, so only bodies that can hold a weapon count as fans of one.
  const eraBots = botHub.bots.filter((b) => b.era === era && (!arms.bots || arms.bots.includes(b.id)));
  const rules = armory.armorRules[era];
  const wanted = (h) => /^#weapon=(.+)$/.exec(decodeURIComponent(h || ''))?.[1];
  let cur = byId.get(wanted(firstHash)) || byId.get(START[era]) || list[0];

  const roles = [...new Set(list.map((w) => w.role))];
  const looks = LOOKS.map(([k, l]) => [k, k === 'retro' ? `${e.year} pixels` : l]);

  root.innerHTML = `${eraNav('weapons', era)}
    <section class="studio weapon-studio" id="studio">
      <h1 class="name"></h1>
      <canvas tabindex="0" role="img"></canvas>
      <div class="who"></div>
      <div class="dials">
        <fieldset class="paper"><legend>Backdrop</legend><div>${PAPERS.map(([k, l]) => `<button data-paper="${k}">${l}</button>`).join('')}<label class="own">Own colour <input type="color" value="#7a2e2a"></label></div></fieldset>
        <fieldset><legend>Look</legend><div>${looks.map(([k, l]) => `<button data-look="${k}">${l}</button>`).join('')}</div></fieldset>
        <fieldset><legend>Camera</legend><div><button data-do="spin">Turntable</button><button data-do="picture">Save picture</button></div></fieldset>
      </div>
      <p class="hint">Drag to inspect 360°, Ctrl and scroll to zoom, arrow keys for the next weapon</p>
      <div class="reel"><button data-do="prev" aria-label="Previous weapon">‹</button><div class="film">${list.map((w) => `<a href="#weapon=${w.id}" data-id="${w.id}" title="${esc(w.name)}"><img src="${weaponImg(era, w.id)}" alt="${esc(w.name)}" width="90" height="60" loading="lazy"></a>`).join('')}</div><button data-do="next" aria-label="Next weapon">›</button><button data-do="random">Surprise me</button></div>
    </section>
    <section class="ballistics" id="ballistics">
      <h2>What it takes to frag</h2>
      <p>Set the target’s health and armor (with the share of the damage it takes)${rules.amp ? ' and your damage amp' : ''} to see shots to kill and time to kill for <strong class="b-name"></strong>. Damage comes from the game’s own files and fire rates are rounded; ≈ marks figures that cannot be read there and are only close.</p>
      <div class="labs">
        <div class="lab b-lab">
          <div class="b-modes"></div>
          <label><span>Target health</span><output data-out="hp">100</output><input type="range" data-k="hp" min="10" max="${rules.maxHp}" step="5" value="100"></label>
          <div class="b-toggles" role="group" aria-label="Armor of the target"><button data-armor="-1" aria-pressed="true">No armor</button>${rules.types.map((t, i) => `<button data-armor="${i}" aria-pressed="false">${esc(t.name)} (${soak(t)})</button>`).join('')}</div>
          <label class="b-armor" hidden><span>Armor points left</span><output data-out="armor">0</output><input type="range" data-k="armor" min="0" max="100" step="5" value="0"></label>
          ${rules.amp ? `<div class="b-toggles"><button data-do="amp" aria-pressed="false">UDamage (${rules.amp}×)</button></div>` : ''}
          <p class="verdict" aria-live="polite"></p>
          <div class="meters"></div>
          <code class="b-note"></code>
        </div>
        <div class="lab b-fans">
          <h3>Who likes this best</h3>
          <p class="fans-note"></p>
          <div class="fan-list"></div>
          <p class="fans-link"><a href="/bots/${era}/">Put this weapon in a bot’s hand in the ${esc(e.name)} Studio →</a></p>
        </div>
      </div>
    </section>
    <section class="line-up-all" id="all-weapons">
      <h2>All ${list.length} weapons in ${esc(e.long)}</h2>
      <div class="filters"><label>Find <input type="search" placeholder="Name or role" autocomplete="off"></label>
        <div class="teams"><button data-r="" aria-pressed="true">Everything</button>${roles.map((r) => `<button data-r="${esc(r)}" aria-pressed="false">${esc(r)}</button>`).join('')}</div>
        <span class="count" role="status"></span></div>
      <div class="wall w-wall">${list.map((w) => weaponTile(table, era, w)).join('')}</div>
    </section>
    <section class="versus" id="compare"></section>`;
  attach();

  const stage = new Stage($('canvas', root));
  signal.addEventListener('abort', () => stage.destroy());
  if (!stage.ok) $('.studio', root).classList.add('still');
  const wide = matchMedia('(min-width: 1000px)');
  const frame = () => { stage.shift = wide.matches ? [0.02, 0.02] : [0, 0]; stage.fill = wide.matches ? [0.68, 0.48] : [0.76, 0.84]; };
  wide.addEventListener('change', frame, { signal });
  frame();

  const press = (sel, on) => $$(sel, root).forEach((b) => b.setAttribute('aria-pressed', on(b)));
  let paper, modeKey = 'primary', ampOn = false, worn = -1;
  const paint = () => {
    paper = studioPaper(table, era, cur.id);
    stage.look = paper;
    colour(paper);
    const want = store.get('paper', 'auto');
    press('[data-paper]', (b) => b.dataset.paper === want);
    $('.own', root).classList.toggle('on', want.startsWith('#'));
    if (want.startsWith('#')) $('.own input', root).value = want;
  };
  const buttons = () => {
    press('[data-look]', (b) => MODES[b.dataset.look] === stage.mode);
    press('[data-do=spin]', () => stage.spin);
  };
  stage.onCamera = () => { buttons(); $('.hint', root).hidden = true; };

  const runBallistics = () => {
    const lab = $('.b-lab', root);
    const m = cur[modeKey] || cur.primary;
    const hp = Number($('[data-k=hp]', lab).value);
    const suit = rules.types[worn];
    const armor = suit ? Number($('[data-k=armor]', lab).value) : 0;
    $('[data-out=hp]', lab).textContent = `${hp} HP`;
    $('.b-armor', lab).hidden = !suit;
    if (suit) $('[data-out=armor]', lab).textContent = `${armor}`;
    const amp = ampOn ? rules.amp : 1;
    const r = calcBallistics(m.dmg, m.rof, hp, armor, suit?.tiers || [], amp);
    if (!r.hit) {
      $('.verdict', lab).textContent = 'Utility fire — deals no direct damage.';
      $('.meters', lab).innerHTML = '';
    } else {
      const verdict = r.shots === 1
        ? `One-shot frag (${r.hit} damage per hit).`
        : `${r.shots} hits to frag — ${r.ttk.toFixed(2)} seconds at ${m.rof.toFixed(1)}/s.`;
      $('.verdict', lab).textContent = verdict;
      const hpPct = Math.round((r.hpLeft / hp) * 100);
      const arPct = armor ? Math.round((r.armorLeft / armor) * 100) : 0;
      $('.meters', lab).innerHTML = [
        ['Damage per hit', Math.min(100, Math.round((r.hit / 220) * 100)), `${r.hit} dmg`],
        ['Sustained DPS', Math.min(100, Math.round((r.dps / 260) * 100)), `${r.dps}/s`],
        ['Target HP after 1 hit', hpPct, `${r.hpLeft} / ${hp}`],
        ...(armor ? [['Target armor after 1 hit', arPct, `${r.armorLeft} / ${armor}`]] : []),
      ].map(([l, p, t]) => `<div><span>${l}</span><i style="--v:${p}%"></i><b>${t}</b></div>`).join('');
    }
    $('.b-note', lab).textContent = `${m.name}: ${m.note}`;
    press('[data-mode]', (b) => b.dataset.mode === modeKey);
    $('[data-do=amp]', lab)?.setAttribute('aria-pressed', ampOn);
    press('[data-armor]', (b) => Number(b.dataset.armor) === worn);
  };

  async function select(next, { scroll = true } = {}) {
    cur = next;
    modeKey = 'primary';
    const h = $('.name', root);
    h.textContent = cur.name;
    h.style.setProperty('--n', Math.max(6, cur.name.length));
    document.title = `${cur.name}, ${e.name} | Unreal Observatory`;
    const pDps = cur.primary.dmg > 0 ? Math.round(cur.primary.dmg * cur.primary.rof) : 0;
    const rows = [
      ['Primary', `${cur.primary.name}${cur.primary.dmg ? ` · ${figure(cur.primary)} dmg (${cur.primary.rof}/s)` : ''}`],
      ['Alt-fire', `${cur.alt.name}${cur.alt.dmg ? ` · ${figure(cur.alt)} dmg` : ''}`],
      ...(cur.combo ? [['Combo', `${cur.combo.name} · ${figure(cur.combo)} dmg`]] : []),
      ...(pDps ? [['Primary DPS', `${cur.primary.est ? '≈ ' : ''}${pDps} / sec`]] : []),
    ];
    $('.who', root).innerHTML = `<p class="team">${esc(cur.role)} · ${esc(e.long)}</p>
      ${cur.sfx?.length ? `<div class="w-sfx">${cur.sfx.map((s) => `<button class="say w-say" data-clip="${esc(s.audio)}">${ICON.play}<span>${esc(s.label)}</span></button>`).join('')}</div>` : ''}
      <p class="bio">${esc(cur.blurb)}</p>
      <dl>${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;
    $$('.film a', root).forEach((a) => {
      const on = a.dataset.id === cur.id;
      if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      if (on && scroll) { const f = a.parentElement; f.scrollTo({ left: a.offsetLeft - f.clientWidth / 2 + a.clientWidth / 2, behavior: scroll === 'jump' ? 'instant' : 'smooth' }); }
    });
    $('canvas', root).setAttribute('aria-label', `${cur.name} in 3D`);
    $('.b-name', root).textContent = `${cur.name} (${e.name})`;
    const modes = [['primary', cur.primary.name], ['alt', cur.alt.name], ...(cur.combo ? [['combo', cur.combo.name]] : [])];
    $('.b-modes', root).innerHTML = modes.map(([k, l]) => `<button data-mode="${k}">${esc(l)}</button>`).join('');
    runBallistics();

    const keys = cur.fav || [];
    const fans = keys.length ? eraBots.filter((b) => b.favWeapon && keys.some((k) => b.favWeapon.toLowerCase().includes(k))) : [];
    $('.fans-note', root).textContent = fans.length
      ? `${fans.length} ${fans.length === 1 ? 'bot lists' : 'bots list'} the ${cur.name} as a favourite in ${e.name}.`
      : `No ${e.name} bot sets the ${cur.name} as its single favourite — most bots adapt to whatever they pick up.`;
    $('.fan-list', root).innerHTML = fans.slice(0, 14).map((b) => `<a class="fan-pill" href="${botUrl(era, b.id)}&amp;weapon=${encodeURIComponent(cur.id)}">${esc(splitName(b.name)[0])}</a>`).join('');
    const studioLink = $('.fans-link a', root);
    if (studioLink) {
      studioLink.href = `/bots/${era}/?weapon=${encodeURIComponent(cur.id)}`;
      studioLink.textContent = `Hold the ${cur.name} in the ${e.name} Studio →`;
    }

    paint();
    if (!stage.ok) return;
    try {
      const fig = await stage.showWeapon(cur, era);
      if (!fig) return;
      buttons();
      root.dataset.shown = cur.id;
    } catch (err) {
      console.error(err);
      $('.hint', root).textContent = 'This weapon could not be loaded.';
    }
  }

  const choose = (w) => { history.replaceState(null, '', `#weapon=${w.id}`); select(w); };
  const step = (by) => choose(list[(list.indexOf(cur) + by + list.length) % list.length]);

  root.addEventListener('click', async (ev) => {
    const a = ev.target.closest('.film a'), b = ev.target.closest('button');
    if (a) { ev.preventDefault(); choose(byId.get(a.dataset.id)); return; }
    if (!b) return;
    const d = b.dataset;
    if (d.clip) { pressClip(b, { over: true }); return; }
    if (d.mode) { modeKey = d.mode; runBallistics(); return; }
    if (d.do === 'amp') { ampOn = !ampOn; runBallistics(); return; }
    if (d.armor) {
      worn = Number(d.armor);
      const s = $('[data-k=armor]', root);
      if (worn >= 0) { s.max = rules.types[worn].max; s.value = s.max; }
      runBallistics();
      return;
    }
    if (d.paper) { store.set('paper', d.paper); paint(); }
    if (d.look) { stage.mode = MODES[d.look]; }
    if (d.do === 'spin') stage.spin = !stage.spin;
    if (d.do === 'prev') step(-1);
    if (d.do === 'next') step(1);
    if (d.do === 'random') choose(pick(list.filter((x) => x !== cur)));
    if (d.do === 'picture' && stage.fig) {
      b.disabled = true;
      try {
        const blob = await stage.picture([css(paper.pool), css(paper.paper), css(paper.edge)], 1920, 1280);
        if (blob) {
          const l = document.createElement('a');
          l.href = URL.createObjectURL(blob);
          l.download = `${cur.id}-${era}.png`;
          l.click();
          setTimeout(() => URL.revokeObjectURL(l.href), 5000);
        }
      } finally {
        b.disabled = false;
      }
    }
    if (stage.ok) buttons();
  });
  $('.own input', root).addEventListener('input', (ev) => { store.set('paper', ev.target.value); paint(); });
  $('.b-lab', root).addEventListener('input', runBallistics);
  document.addEventListener('keydown', (ev) => {
    if (ev.target.closest('input, select, textarea, [role=slider], dialog') || ev.ctrlKey || ev.metaKey || ev.altKey || scrollY > innerHeight * 0.8) return;
    const act = { ArrowLeft: () => step(-1), ArrowRight: () => step(1), r: () => choose(pick(list)) }[ev.key];
    if (act) { ev.preventDefault(); act(); }
  }, { signal });

  const all = $('.line-up-all', root), tiles = $$('.w-tile', all), input = $('input', all);
  let role = '';
  const filter = () => {
    const words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
    let n = 0;
    for (const t of tiles) { const ok = (!role || t.dataset.role === role) && words.every((w) => t.dataset.key.includes(w)); t.hidden = !ok; n += ok; }
    $('.count', all).textContent = n === tiles.length ? '' : n ? `${n} shown` : 'No weapon matches';
  };
  input.addEventListener('input', filter);
  $('.teams', all).addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-r]');
    if (!b) return;
    role = b.dataset.r;
    $$('[data-r]', all).forEach((x) => x.setAttribute('aria-pressed', x === b));
    filter();
  });

  const other = list.find((w) => w !== cur && /flak|rocket|shock|sniper/i.test(w.id)) || list[1] || cur;
  weaponCompare($('.versus', root), armory.weapons, table, [`${era}/${cur.id}`, `${era}/${other.id}`]);

  await select(cur, { scroll: 'jump' });
  const hash = (h, first) => {
    const id = wanted(h);
    if (id && byId.has(id)) {
      if (!first && byId.get(id) !== cur) select(byId.get(id));
      if (!first) $('.studio', root).scrollIntoView({ behavior: 'smooth' });
      return;
    }
    if (h.length > 1) document.getElementById(h.slice(1))?.scrollIntoView();
  };
  return { title: byId.has(wanted(firstHash)) ? '' : `${e.long}: ${list.length} weapons in 3D`, hash };
}
