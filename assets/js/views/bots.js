/* /bots/<game>/: the studio, the game's line-up, and how its bots think. */
import { Stage, MODES } from '../stage.js';
import { era as eraOf, css } from '../paper.js';
import { $, $$, esc, json, at, store, skins, studioPaper, figure, botUrl, tile, splitName, eraNav, ICON, line, pick } from '../ui.js';
import { clip } from '../player.js';
import { versus } from './versus.js';
import { minds, replay, roster99 } from './minds.js';

const LOOKS = [['lit', 'Studio'], ['holo', 'Hologram'], ['wire', 'Wireframe'], ['hitbox', 'Hitbox'], ['retro', '1999 pixels']];
const PAPERS = [['auto', 'Match the skin'], ...['light', 'grey', 'dark'].map((t) => [t, t[0].toUpperCase() + t.slice(1)])];
const TEAMS = [['', 'Own colours'], ['0.95,0.16,0.12', 'Red'], ['0.20,0.42,1', 'Blue'], ['0.16,0.80,0.28', 'Green'], ['1,0.76,0.12', 'Gold']];
const START = { unreal: 'sp-skaarj-warrior', ut99: 'boss-boss-xan', ut2003: 'gorge', ut2004: 'xan', ut3: 'reaper', ut4: 'ironskull-garog' };
const VOICE99 = { 'Boss (Xan)': 'boss', 'Male One': 'male1', 'Male Two': 'male2', 'Female One': 'female1', 'Female Two': 'female2' };
const tidy = (s) => { const t = String(s).toLowerCase(); return t[0].toUpperCase() + t.slice(1); };

export default async function bots(root, { era, signal, colour, hash: firstHash, attach }) {
  const e = eraOf(era), base = `/bots/${era}/`;
  const [table, data, hub, arms, back] = await Promise.all([skins(), json(`${base}data/bots.json`), json('/bots/data/hub-index.json'), json(`${base}data/weapons.json`), json('/bots/data/returning.json')]);
  const list = data.bots, byId = new Map(list.map((b) => [b.id, b]));
  // The same character in the other games, and characters that only share the name.
  const everyone = new Map(hub.bots.map((b) => [`${b.era}/${b.id}`, b]));
  const links = (keys) => keys.map((k) => { const b = everyone.get(k); return `<a href="${botUrl(b.era, b.id)}">${esc(splitName(b.name)[0])} (${eraOf(b.era).name})</a>`; }).join(', ');
  const relatives = (id) => {
    const group = (k) => back.same.find((g) => g.includes(k)) || [k], mine = group(`${era}/${id}`);
    const same = mine.filter((k) => k !== `${era}/${id}`);
    const other = back.name.flatMap(([a, b]) => (mine.includes(a) ? group(b) : mine.includes(b) ? group(a) : []));
    return `${same.length ? `<p class="kin">Also in other games: ${links(same)}</p>` : ''}${other.length ? `<p class="kin">Same name, different character: ${links(other)}</p>` : ''}`;
  };
  const extra = new Map(hub.bots.filter((b) => b.era === era).map((b) => [b.id, b]));
  const wanted = (h) => {
    const raw = decodeURIComponent(h || '');
    return /^#bot=([^&]+)/.exec(raw)?.[1] || '';
  };
  const wantedWeapon = (h) => {
    const raw = decodeURIComponent(h || '');
    return /(?:^#|[&])weapon=([^&]+)/.exec(raw)?.[1] || '';
  };
  // The weapon in ?weapon= counts once, when the page opens. Later choices must not be overruled by the old address.
  const initialWeaponId = wantedWeapon(firstHash) || new URLSearchParams(location.search).get('weapon') || '';
  const initialWeapon = arms.weapons.find((w) => w.id === initialWeaponId) || null;
  let bot = byId.get(wanted(firstHash))
    || (initialWeapon && arms.bots ? byId.get(arms.bots[0]) : null)
    || byId.get(START[era])
    || list[0];

  root.innerHTML = `${eraNav('bots', era)}
    <section class="studio" id="studio">
      <h1 class="name"></h1>
      <canvas tabindex="0" role="img"></canvas>
      <div class="who"></div>
      <div class="dials">
        <fieldset class="poses" hidden><legend>Pose</legend><div></div></fieldset>
        <fieldset class="weapon"><legend id="weapon">Weapon in hand</legend><div><select aria-labelledby="weapon"><option value="">Empty hands</option>${arms.weapons.map((w) => `<option value="${w.id}">${esc(w.name)}</option>`).join('')}</select></div></fieldset>
        <fieldset class="paper"><legend>Backdrop</legend><div>${PAPERS.map(([k, l]) => `<button data-paper="${k}">${l}</button>`).join('')}<label class="own">Own colour <input type="color" value="#7a2e2a"></label></div></fieldset>
        <fieldset><legend>Look</legend><div>${LOOKS.map(([k, l]) => `<button data-look="${k}">${l}</button>`).join('')}</div></fieldset>
        <fieldset><legend>Team</legend><div>${TEAMS.map(([k, l]) => `<button data-team-tint="${k}">${l}</button>`).join('')}</div></fieldset>
        <fieldset><legend>Camera</legend><div><button data-do="face">Face</button><button data-do="spin">Turntable</button><button data-do="play">Movement</button><button data-do="picture">Save picture</button></div></fieldset>
      </div>
      <p class="hint">Drag to turn, Ctrl and scroll to zoom, arrow keys for the next one</p>
      <div class="reel"><button data-do="prev" aria-label="Previous character">‹</button><div class="film">${list.map((b) => `<a href="#bot=${b.id}" data-id="${b.id}" title="${esc(b.name)}"><img src="${figure(era, b.id)}" alt="${esc(b.name)}" width="60" height="80" loading="lazy"></a>`).join('')}</div><button data-do="next" aria-label="Next character">›</button><button data-do="random">Surprise me</button></div>
    </section>
    <section class="line-up-all" id="yearbook">
      <h2>All ${list.length} in ${esc(e.long)}</h2>
      ${era === 'ut4' ? `<p>This game was never finished. Its ${list.length} bots share ${new Set(list.map((b) => b.mesh)).size} bodies.</p>` : ''}
      <div class="filters"><label>Find <input type="search" placeholder="Name or team" autocomplete="off"></label>
        <div class="teams"><button data-t="" aria-pressed="true">Everyone</button>${Object.keys(data.teams).map((t) => `<button data-t="${esc(t)}" aria-pressed="false">${esc(t)}</button>`).join('')}</div>
        <span class="count" role="status"></span></div>
      <div class="wall">${list.map((b) => tile(table, era, b)).join('')}</div>
    </section>
    <section class="versus" id="versus"></section>
    <section class="minds" id="brain-lab"></section>
    ${era === 'ut99' ? '<section class="replay" id="mind-replay"></section><section class="ledger" id="ledger"></section>' : ''}`;
  attach();

  const stage = new Stage($('canvas', root));
  signal.addEventListener('abort', () => stage.destroy());
  if (!stage.ok) $('.studio', root).classList.add('still');
  const wide = matchMedia('(min-width: 1000px)');
  const frame = () => { stage.shift = wide.matches ? [0.02, 0.02] : [0, 0]; stage.fill = wide.matches ? [0.74, 0.5] : [0.8, 0.86]; };
  wide.addEventListener('change', frame, { signal });
  frame();

  const press = (sel, on) => $$(sel, root).forEach((b) => b.setAttribute('aria-pressed', on(b)));
  let paper;
  const paint = () => {
    paper = studioPaper(table, era, bot.id);
    stage.look = paper;
    colour(paper);
    const want = store.get('paper', 'auto');
    press('[data-paper]', (b) => b.dataset.paper === want);
    $('.own', root).classList.toggle('on', want.startsWith('#'));
    if (want.startsWith('#')) $('.own input', root).value = want;
  };
  const buttons = () => {
    $('.studio', root).classList.toggle('near', stage.aim !== null);
    press('[data-look]', (b) => MODES[b.dataset.look] === stage.mode);
    press('[data-team-tint]', (b) => b.dataset.teamTint === (stage.tint || ''));
    press('[data-do=face]', () => stage.aim !== null);
    press('[data-do=spin]', () => stage.spin);
    press('[data-do=play]', () => stage.playing);
    press('[data-pose]', (b) => b.dataset.pose === stage.fig?.pose.id);
  };
  // The choice stays while you go through the characters. The monsters of Unreal fight with what they were born with.
  let weapon = initialWeapon;
  if (weapon) $('.weapon select', root).value = weapon.id;
  const armed = (b) => !arms.bots || arms.bots.includes(b.id);
  const inHand = () => (armed(bot) ? weapon : null);
  const poses = (fig) => {
    const ready = inHand() && fig.poses.find((p) => p.held && p.id === inHand().pose);
    const all = [...(ready ? [ready] : []), ...fig.poses.filter((p) => !p.held)];
    const box = $('.poses', root);
    box.hidden = !all.length;
    $('div', box).innerHTML = all.map((p) => `<button data-pose="${esc(p.id)}">${esc(p.label || p.id)}</button>`).join('');
    buttons();
  };
  const arm = async () => {
    if (!stage.fig) return;
    try { await stage.arm(inHand()); } catch (err) { console.error(err); }
    if (!stage.fig) return;
    poses(stage.fig);
    root.dataset.weapon = stage.fig.gun?.weapon.id || '';
  };
  $('.weapon select', root).addEventListener('change', (ev) => { weapon = arms.weapons.find((w) => w.id === ev.target.value) || null; arm(); });
  stage.onCamera = () => { buttons(); $('.hint', root).hidden = true; };

  let lines = [], turn = 0;
  async function voices() {
    if (era === 'ut99') {
      const s = await json('/sounds/ut99/data/sounds.json');
      const p = s.voicePacks.find((x) => x.id === VOICE99[bot.voicePack]);
      return (p?.lines || []).filter((l) => l.category === 'taunt').map((l) => ({ text: l.text, src: at('/sounds/ut99/', l.audio) }));
    }
    const v = await json(`${base}data/voices.json`);
    return (v.packs.find((x) => x.id === bot.voicePackId)?.lines || []).map((l) => ({ text: l.text, src: at(base, l.audio) }));
  }
  const speak = async () => {
    if (!lines.length) return;
    const l = lines[turn++ % lines.length], b = $('.say', root);
    if (l.text && line(l.text)) $('.say q', root).textContent = line(l.text).replace(/!$/, '');
    b.classList.add('on');
    await clip(l.src).catch(() => {});
    b.classList.remove('on');
  };

  async function select(next, { scroll = true } = {}) {
    bot = next;
    const [name, more] = splitName(bot.name), h = $('.name', root);
    h.textContent = name;
    h.style.setProperty('--n', Math.max(4, name.length));
    document.title = `${name}, ${e.name} | Unreal Observatory`;
    const told = bot.specs.filter(([k, v]) => !(/^faction/i.test(k) && String(v).includes(bot.team))).slice(0, 4);
    const s = extra.get(bot.id)?.stats || {}, axes = bot.radar ? data.radarAxes.map((a, i) => [a, bot.radar[i]]) : [['Accuracy', s.accuracy], ['Aggression', s.aggression], ['Tactics', s.tactics], ['Movement', s.mobility], ['Awareness', s.awareness]];
    $('.who', root).innerHTML = `<p class="team">${esc(more ? `${more}, ${bot.team}` : bot.team)}</p>
      <button class="say" hidden>${ICON.play}<q></q></button>
      ${bot.bio ? `<p class="bio">${esc(bot.bio.replace(/ — /g, ', '))}</p>` : ''}
      ${bot.note ? `<p class="note">${esc(bot.note)}</p>` : ''}
      ${relatives(bot.id)}
      <div class="traits">${axes.map(([l, v]) => `<div><span>${esc(l)}</span><i style="--v:${Math.round((v || 0) * 100)}%"></i></div>`).join('')}</div>
      <dl>${told.map(([k, v]) => `<div><dt>${esc(tidy(k))}</dt><dd>${esc(String(v).replace('Adaptive (All)', 'Any weapon'))}</dd></div>`).join('')}</dl>`;
    $$('.film a', root).forEach((a) => {
      const on = a.dataset.id === bot.id;
      if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      if (on && scroll) { const f = a.parentElement; f.scrollTo({ left: a.offsetLeft - f.clientWidth / 2 + a.clientWidth / 2, behavior: scroll === 'jump' ? 'instant' : 'smooth' }); }
    });
    $('canvas', root).setAttribute('aria-label', `${name} in 3D`);
    $('.weapon', root).hidden = !armed(bot);
    paint();
    const mine = bot;
    voices().then((v) => {
      if (mine !== bot) return;
      lines = v; turn = 0;
      const own = v.findIndex((l) => l.text === bot.taunt);
      if (own > 0) lines = [v[own], ...v.filter((_, i) => i !== own)];
      const b = $('.say', root);
      b.hidden = !v.length;
      $('q', b).textContent = (line(lines[0]?.text) || 'Hear the voice').replace(/!$/, '');
    }).catch(() => {});
    if (!stage.ok) return;
    try {
      const fig = await stage.show(bot, base, inHand());
      if (!fig) return;
      poses(fig);
      root.dataset.weapon = fig.gun?.weapon.id || '';
      // Another weapon may have been picked while the character was loading.
      if ((fig.gun?.weapon ?? null) !== inHand()) await arm();
      root.dataset.shown = bot.id;
    } catch (err) {
      console.error(err);
      $('.hint', root).textContent = 'This character could not be loaded. Check the connection and pick it again.';
    }
  }
  const choose = (b) => { history.replaceState(null, '', `#bot=${b.id}`); select(b); };
  const step = (by) => choose(list[(list.indexOf(bot) + by + list.length) % list.length]);

  root.addEventListener('click', async (ev) => {
    const b = ev.target.closest('button');
    const a = ev.target.closest('.film a');
    if (a) { ev.preventDefault(); choose(byId.get(a.dataset.id)); return; }
    if (!b) return;
    const d = b.dataset;
    if (b.classList.contains('say')) speak();
    if (d.pose) stage.setPose(d.pose);
    if (d.paper) { store.set('paper', d.paper); paint(); }
    if (d.look) { stage.mode = MODES[d.look]; }
    if ('teamTint' in d) { stage.tint = d.teamTint; stage.team = d.teamTint ? [...d.teamTint.split(',').map(Number), 0.72] : null; }
    if (d.do === 'face') stage.face(stage.aim === null);
    if (d.do === 'spin') stage.spin = !stage.spin;
    if (d.do === 'play') stage.playing = !stage.playing;
    if (d.do === 'prev') step(-1);
    if (d.do === 'next') step(1);
    if (d.do === 'random') choose(pick(list.filter((x) => x !== bot)));
    if (d.do === 'picture' && stage.fig) {
      b.disabled = true;
      try {
        const blob = await stage.picture([css(paper.pool), css(paper.paper), css(paper.edge)]);
        if (blob) {
          const l = document.createElement('a');
          l.href = URL.createObjectURL(blob);
          l.download = `${bot.id}-${era}.png`;
          l.click();
          setTimeout(() => URL.revokeObjectURL(l.href), 5000);
        }
      } finally {
        b.disabled = false;
      }
    }
    if (d.do === 'face') $('.hint', root).hidden = true;
    if (stage.ok) buttons();
  });
  $('.own input', root).addEventListener('input', (ev) => { store.set('paper', ev.target.value); paint(); });
  document.addEventListener('keydown', (ev) => {
    if (ev.target.closest('input, select, textarea, [role=slider], dialog') || ev.ctrlKey || ev.metaKey || ev.altKey || scrollY > innerHeight * 0.8) return;
    const act = { ArrowLeft: () => step(-1), ArrowRight: () => step(1), r: () => choose(pick(list)), f: () => stage.fig && stage.face(stage.aim === null) }[ev.key];
    if (act) { ev.preventDefault(); act(); }
  }, { signal });

  /* Line-up with team filter */
  const all = $('.line-up-all', root), tiles = $$('.tile', all), input = $('input', all);
  let team = '';
  const filter = () => {
    const words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
    let n = 0;
    for (const t of tiles) { const ok = (!team || t.dataset.team === team) && words.every((w) => t.dataset.key.includes(w)); t.hidden = !ok; n += ok; }
    $('.count', all).textContent = n === tiles.length ? '' : n ? `${n} shown` : 'Nobody matches';
  };
  input.addEventListener('input', filter);
  $('.teams', all).addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-t]');
    if (!b) return;
    team = b.dataset.t;
    $$('[data-t]', all).forEach((x) => x.setAttribute('aria-pressed', x === b));
    filter();
  });

  const others = list.filter((b) => b !== bot);
  versus($('.versus', root), hub.bots, table, [`${era}/${bot.id}`, `${era}/${others[Math.min(4, others.length - 1)].id}`], signal);
  minds($('.minds', root), era, signal);
  if (era === 'ut99') { replay($('.replay', root), signal); roster99($('.ledger', root), data.practiceRoster); }

  await select(bot, { scroll: 'jump' });
  const hash = (h, first) => {
    const wid = wantedWeapon(h);
    const nextWeapon = wid ? arms.weapons.find((w) => w.id === wid) || null : null;
    if (!first && nextWeapon && nextWeapon !== weapon) {
      weapon = nextWeapon;
      $('.weapon select', root).value = weapon.id;
    }
    const id = wanted(h);
    if (id && byId.has(id)) {
      if (!first && byId.get(id) !== bot) select(byId.get(id));
      else if (!first && nextWeapon) arm();
      if (!first) $('.studio', root).scrollIntoView({ behavior: 'smooth' });
      return;
    }
    if (!first && nextWeapon) {
      if (!armed(bot) && arms.bots?.length && byId.has(arms.bots[0])) select(byId.get(arms.bots[0]));
      else arm();
      $('.studio', root).scrollIntoView({ behavior: 'smooth' });
      return;
    }
    const el = document.getElementById({ '#film': 'mind-replay' }[h] || h.slice(1));
    if (el && h.length > 1) el.scrollIntoView();
  };
  return { title: byId.has(wanted(firstHash)) ? '' : `${e.long}: ${list.length} bots in 3D`, hash };
}
