/* Home: one character from each game, side by side, each on its own paper. */
import { Painter, FRONT, fit } from '../stage.js';
import { ERAS, backdrop, paperStyle } from '../paper.js';
import { $, $$, esc, json, skins, weaponSkins, autoTone, figure, botUrl, weaponTile, splitName, wave, pick, ICON, clock } from '../ui.js';
import { song, toggle, state, same, playing } from '../player.js';

// A different line-up on every visit.
const CAST = {
  unreal: ['sp-skaarj-warrior', 'dm-gina', 'sp-warlord', 'sp-krall'],
  ut99: ['boss-boss-xan', 'soldier-blkt-malcom', 'commando-goth-grail', 'sgirl-army-lauren'],
  ut2003: ['gorge', 'malcolm', 'sapphire', 'brock'],
  ut2004: ['xan', 'clanlord', 'malcolm', 'lauren'],
  ut3: ['reaper', 'lauren', 'akasha', 'scythe', 'matrix'],
  ut4: ['ironskull-garog', 'blacklegion-loque', 'blacklegion-necroth', 'blacklegion-raven'],
};

const SHOW_GUNS = [['unreal', 'asmd'], ['ut99', 'shock-rifle'], ['ut2003', 'lightning-gun'], ['ut2004', 'flak-cannon'], ['ut3', 'redeemer'], ['ut4', 'flak-cannon']];

export default async function home(root, { signal, colour, attach }) {
  const [table, wtable, hub, armory, sounds, legends, back] = await Promise.all([
    skins(), weaponSkins(), json('/bots/data/hub-index.json'), json('/weapons/data/armory.json'), json('/sounds/data/hub-index.json'), json('/bots/data/legends.json'), json('/bots/data/returning.json'),
  ]);
  colour(backdrop('ut2003', 'dark'));
  const bots = new Map(hub.bots.map((b) => [`${b.era}/${b.id}`, b]));
  const gunBy = new Map(armory.weapons.map((w) => [`${w.era}/${w.id}`, w]));
  const cast = ERAS.map((e) => {
    const id = pick(CAST[e.id].filter((i) => bots.has(`${e.id}/${i}`)));
    return { e, bot: bots.get(`${e.id}/${id}`), paper: backdrop(e.id, autoTone(table, e.id, id)) };
  });
  const menus = sounds.evolutions.find((v) => v.id === 'main-menus').versions.map((v) => song(v.era, v, '/sounds/'));

  root.innerHTML = `
    <div class="intro">
      <h1>Unreal Observatory</h1>
      <p>${hub.totals.bots} fighters and monsters, ${armory.totals.weapons} weapons and ${sounds.totals.uniqueTracks} unique pieces of music from six Unreal games. Turn them, pose them, hear them talk, and put the music on.</p>
    </div>
    <div class="cast">
      ${cast.map(({ e, bot, paper }) => `<a class="band" href="${botUrl(e.id, bot.id)}" style="${paperStyle(paper)}">
        <span class="year">${e.year}</span>
        <img src="${figure(e.id, bot.id)}" alt="" width="300" height="400">
        <span class="label"><b><i>${esc(e.long)}</i><i>${esc(e.name)}</i></b><span>${esc(splitName(bot.name)[0])} and ${hub.eras.find((x) => x.id === e.id).count - 1} others</span></span></a>`).join('')}
      <canvas aria-hidden="true"></canvas>
    </div>
    <section class="themes-row" id="music">
      <h2>Six title screens</h2>
      <p>The theme each game greeted you with. All ${sounds.totals.uniqueTracks} unique tracks (${sounds.totals.trackSlots} across six games) are in <a href="/sounds/">Sounds</a>.</p>
      <div class="strips">${menus.map((t, i) => {
        const e = ERAS.find((x) => x.id === t.era);
        return `<button class="strip" data-i="${i}" style="${paperStyle(backdrop(e.id, i % 2 ? 'grey' : 'dark'))}"><span class="ic">${ICON.play}</span>
          <b>${esc(t.title)}</b><span>${esc(t.composer)}, ${e.year}</span>${wave(t.wave)}<span class="time">${clock(t.duration)}</span></button>`;
      }).join('')}</div>
    </section>
    <section class="armory-row" id="armory">
      <h2>The armory</h2>
      <p>All ${armory.totals.weapons} weapons in 3D, with fire sounds, damage calculators and cross-game lineages in <a href="/weapons/">Weapons</a>.</p>
      <div class="wall w-wall home-guns">${SHOW_GUNS.map(([era, id]) => weaponTile(wtable, era, gunBy.get(`${era}/${id}`), { game: true })).join('')}</div>
    </section>
    <section class="returning" id="returning">
      <h2>They came back</h2>
      <p>${back.same.length} characters appear in more than one game. Pick one of these ${legends.legends.length} to see the years go by. Every character page links to its other appearances.</p>
      <div class="names">${legends.legends.map((l, i) => `<button data-l="${i}">${esc(l.name)}</button>`).join('')}</div>
      <div class="line-up"></div>
    </section>
    <section class="where">
      <h2>Where this comes from</h2>
      <p>The models, skins, voices and music were read out of the original game files with the open-source <a href="https://bustacell.github.io/toolkit/">Unreal AI Toolkits</a>. The same project has a <a href="https://bustacell.github.io/map-atlas/">Map Atlas</a> with 433 maps from the same six games.</p>
    </section>`;

  const line = $('.line-up', root);
  const legend = (i) => {
    const l = legends.legends[i];
    $$('.names button', root).forEach((b, n) => b.setAttribute('aria-pressed', n === i));
    line.innerHTML = l.appearances.map((a) => {
      const e = ERAS.find((x) => x.id === a.era);
      return `<a class="tile" href="${botUrl(a.era, a.id)}" style="${paperStyle(backdrop(a.era, autoTone(table, a.era, a.id)))}"><img src="${figure(a.era, a.id)}" width="300" height="400" alt="">
        <span>${esc(splitName(bots.get(`${a.era}/${a.id}`).name)[0])}<small>${e.name}, ${e.year}</small></span></a>`;
    }).join('');
  };
  legend(0);
  root.addEventListener('click', (e) => {
    const l = e.target.closest('[data-l]'), t = e.target.closest('.strip');
    if (l) legend(Number(l.dataset.l));
    if (t) toggle(menus[t.dataset.i], menus);
  });
  const sync = () => $$('.strip', root).forEach((b, i) => {
    const on = same(state.track, menus[i]) && playing();
    b.classList.toggle('on', same(state.track, menus[i]));
    $('.ic', b).innerHTML = on ? ICON.pause : ICON.play;
  });
  document.addEventListener('music', sync, { signal });
  sync();
  attach();

  /* The six live figures share one canvas and turn a little towards the pointer. */
  const box = $('.cast', root), canvas = $('canvas', box), bands = $$('.band', box);
  const paint = new Painter(canvas);
  if (!paint.ok) return { title: 'Bots, weapons and music from six Unreal games' };
  const figs = cast.map(() => null);
  cast.forEach(async ({ e, bot }, i) => {
    try {
      const full = (await json(`/bots/${e.id}/data/bots.json`)).bots.find((b) => b.id === bot.id);
      const f = await paint.load(full, `/bots/${e.id}/`);
      f.front = f.yaw = FRONT[e.id];
      figs[i] = f;
      bands[i].classList.add('live');
    } catch { /* the still picture stays */ }
  });
  let mouse = null, seen = true, last = performance.now();
  addEventListener('pointermove', (ev) => { if (ev.pointerType === 'mouse') mouse = ev.clientX; }, { signal, passive: true });
  const io = new IntersectionObserver(([x]) => { seen = x.isIntersecting; });
  io.observe(box);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tick = (now) => {
    if (signal.aborted) { io.disconnect(); paint.gl.getExtension('WEBGL_lose_context')?.loseContext(); return; }
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (seen) {
      paint.begin();
      const o = box.getBoundingClientRect();
      figs.forEach((f, i) => {
        if (!f) return;
        const r = bands[i].getBoundingClientRect(), p = cast[i].paper;
        const want = f.front + (mouse === null ? Math.sin(now / 2600 + i) * 0.22 : Math.max(-0.7, Math.min(0.7, (mouse - r.left - r.width / 2) / innerWidth * 1.5)));
        if (!calm) { f.yaw += (want - f.yaw) * (1 - Math.exp(-dt * 4)); paint.advance(f, dt); }
        const H = f.size.height + f.lift, dist = fit(f, Math.max(r.width, 120), r.height, r.height < 500 ? 0.6 : 0.66, 1.25);
        paint.draw(f, { rect: [r.left - o.left, r.top - o.top, r.width, r.height], look: { ...p }, shift: [0, r.height < 500 ? 0.08 : -0.04], cam: { pitch: 0.05, dist, y: H / 2 } });
      });
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return { title: 'Bots, weapons and music from six Unreal games' };
}
