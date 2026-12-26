/* /weapons/: all 83 weapons across six games, iconic lineages, and side-by-side comparison. */
import { ERAS, backdrop, paperStyle, era as eraOf } from '../paper.js';
import { $, $$, esc, json, weaponSkins, autoTone, weaponImg, weaponUrl, weaponTile, eraNav, ICON } from '../ui.js';
import { pressClip } from '../player.js';

const dps = (m) => (m && m.dmg > 0 && m.rof > 0 ? Math.round(m.dmg * m.rof) : 0);
const shots = (dmg, hp = 100) => (dmg > 0 ? Math.ceil(hp / dmg) : 0);

export function weaponCompare(root, weapons, table, [a, b]) {
  const key = (w) => `${w.era}/${w.id}`, by = new Map(weapons.map((w) => [key(w), w]));
  const games = ERAS.filter((e) => weapons.some((w) => w.era === e.id));
  const options = (sel) => games.map((e) => `<optgroup label="${e.long}">${weapons.filter((w) => w.era === e.id).map((w) => `<option value="${key(w)}"${key(w) === sel ? ' selected' : ''}>${esc(w.name)}</option>`).join('')}</optgroup>`).join('');
  root.innerHTML = `<h2>Side by side</h2><p>Compare any two weapons from any two games on raw damage, rate of fire and sustained DPS.</p>
    <div class="pair"><div class="one" data-side="0"></div><div class="bars"></div><div class="one" data-side="1"></div></div>`;
  const now = [by.has(a) ? a : key(weapons[0]), by.has(b) ? b : key(weapons[1])];
  const sides = [...root.querySelectorAll('.one')];
  sides.forEach((el, i) => {
    el.innerHTML = `<label><span class="sr">Weapon ${i + 1}</span><select>${options(now[i])}</select></label><a class="tile w-tile"></a>`;
    $('select', el).addEventListener('change', (ev) => { now[i] = ev.target.value; draw(); });
  });
  const draw = () => {
    const two = now.map((k) => by.get(k));
    two.forEach((w, i) => {
      const t = $('.tile', sides[i]);
      t.href = weaponUrl(w.era, w.id);
      t.style.cssText = paperStyle(backdrop(w.era, autoTone(table, w.era, w.id)));
      t.innerHTML = `<img src="${weaponImg(w.era, w.id)}" width="420" height="280" alt=""><span>${esc(w.name)}<small>${esc(w.role)}, ${eraOf(w.era).name}</small></span>`;
    });
    const metrics = [
      ['Primary dmg', two.map((w) => w.primary.dmg), 200, two.map((w) => w.primary.est)],
      ['Alt / combo', two.map((w) => (w.combo || w.alt).dmg), 250, two.map((w) => (w.combo || w.alt).est)],
      ['Primary DPS', two.map((w) => dps(w.primary)), 220, two.map((w) => w.primary.est)],
      ['Fire rate (/s)', two.map((w) => w.primary.rof), 15, [false, false]],
    ];
    const barRow = ([label, vals, cap, est]) => {
      const hi = Math.max(cap, ...vals.map((v) => Math.min(v, 300)));
      const p = vals.map((v) => Math.min(100, Math.round((Math.min(v, hi) / hi) * 100)));
      const fmt = (v, i) => (v >= 1000 ? '1-hit' : `${est[i] ? '≈' : ''}${Number.isInteger(v) ? v : v.toFixed(1)}`);
      return `<div class="duel"><b>${fmt(vals[0], 0)}</b><i style="--v:${p[0]}%"></i><span>${label}</span><i style="--v:${p[1]}%"></i><b>${fmt(vals[1], 1)}</b></div>`;
    };
    const notes = two.map((w) => {
      const s = shots(w.primary.dmg, 100);
      return `${esc(w.name)} (${eraOf(w.era).name}): ${s ? (s === 1 ? 'one-shots a 100 HP target' : `${s} primary hits to frag 100 HP`) : 'utility tool'}.`;
    }).join(' ');
    $('.bars', root).innerHTML = metrics.map(barRow).join('') + `<p>${notes}</p>`;
  };
  draw();
}

export default async function armory(root, { signal, colour }) {
  const [table, data] = await Promise.all([weaponSkins(), json('/weapons/data/armory.json')]);
  colour(backdrop('ut99', 'dark'));
  const byKey = new Map(data.weapons.map((w) => [`${w.era}/${w.id}`, w]));

  root.innerHTML = `${eraNav('weapons')}
    <div class="head split"><h1>All ${data.totals.weapons} weapons</h1>
      <div><p>Every third-person weapon model from Unreal through UT4, photographed on matching game paper, with fire sounds and damage figures.</p>
      <div class="filters" id="search"><label>Find <input type="search" placeholder="Name, role or game" autocomplete="off"></label><span class="count" role="status"></span></div></div></div>
    <section class="returning" id="evolution">
      <h2>The same gun, years later</h2>
      <p>Eight signature weapons tracked across generations. Pick one to compare its shape, damage and sound.</p>
      <div class="names">${data.lineages.map((l, i) => `<button data-l="${i}">${esc(l.name)}</button>`).join('')}</div>
      <p class="lin-note"></p>
      <div class="line-up w-line-up"></div>
    </section>
    ${ERAS.map((e) => `<section class="wall-of" data-era="${e.id}"><h2><a href="/weapons/${e.id}/">${esc(e.long)}</a> <small>${e.year} · ${data.perEra[e.id]} weapons</small></h2>
      <div class="wall w-wall">${data.weapons.filter((w) => w.era === e.id).map((w) => weaponTile(table, e.id, w)).join('')}</div></section>`).join('')}
    <section class="versus" id="compare"></section>`;

  const line = $('.w-line-up', root), note = $('.lin-note', root);
  const showLineage = (i) => {
    const l = data.lineages[i];
    $$('.names button', root).forEach((b, n) => b.setAttribute('aria-pressed', n === i));
    note.textContent = l.blurb;
    line.innerHTML = l.versions.map(({ era, id }) => {
      const w = byKey.get(`${era}/${id}`), e = eraOf(era);
      const s = w.sfx?.[0];
      const dmg = w.combo ? `${w.primary.dmg} / ${w.combo.dmg} combo` : `${w.primary.dmg} / ${w.alt.dmg} dmg`;
      return `<div class="tile w-tile lin-card" style="${paperStyle(backdrop(era, autoTone(table, era, id)))}">
        <a href="${weaponUrl(era, id)}"><img src="${weaponImg(era, id)}" width="420" height="280" alt="">
        <span>${esc(w.name)}<small>${e.name}, ${e.year} · ${esc(dmg)}</small></span></a>
        ${s ? `<button class="lin-play" data-clip="${esc(s.audio)}" aria-label="Hear ${esc(w.name)} (${e.name})">${ICON.play}</button>` : ''}
      </div>`;
    }).join('');
  };
  showLineage(0);

  root.addEventListener('click', (ev) => {
    const l = ev.target.closest('[data-l]'), c = ev.target.closest('[data-clip]');
    if (l) showLineage(Number(l.dataset.l));
    if (c) pressClip(c, { over: true });
  });

  const input = $('#search input', root), count = $('#search .count', root), tiles = $$('.w-wall .w-tile', root);
  const filter = () => {
    const words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
    let n = 0;
    for (const t of tiles) { const ok = words.every((w) => t.dataset.key.includes(w)); t.hidden = !ok; n += ok; }
    $$('.wall-of', root).forEach((s) => { s.hidden = !$('.w-tile:not([hidden])', s); });
    count.textContent = words.length ? (n ? `${n} found` : 'No weapon matches') : '';
  };
  input.addEventListener('input', filter, { signal });

  weaponCompare($('.versus', root), data.weapons, table, ['ut99/shock-rifle', 'ut2004/flak-cannon']);

  const hash = (h) => {
    const m = /^#lineage=(.+)$/.exec(h);
    if (m) {
      const idx = data.lineages.findIndex((l) => l.id === m[1]);
      if (idx >= 0) { showLineage(idx); $('#evolution', root)?.scrollIntoView(); return; }
    }
    document.getElementById(h.slice(1))?.scrollIntoView();
    if (h === '#search') input.focus();
  };
  return { title: `All ${data.totals.weapons} weapons`, hash };
}
