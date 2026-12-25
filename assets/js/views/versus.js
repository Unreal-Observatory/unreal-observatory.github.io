/* Two characters side by side, from any of the six games. */
import { backdrop, paperStyle, era as eraOf, ERAS } from '../paper.js';
import { $, esc, autoTone, figure, botUrl, splitName } from '../ui.js';

const ROWS = [['accuracy', 'Accuracy'], ['aggression', 'Aggression'], ['tactics', 'Tactics'], ['mobility', 'Movement'], ['awareness', 'Awareness']];

export function versus(root, bots, table, [a, b]) {
  const key = (x) => `${x.era}/${x.id}`, by = new Map(bots.map((x) => [key(x), x]));
  const games = ERAS.filter((e) => bots.some((x) => x.era === e.id));
  const options = (sel) => games.map((e) => `<optgroup label="${e.long}">${bots.filter((x) => x.era === e.id).map((x) => `<option value="${key(x)}"${key(x) === sel ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</optgroup>`).join('');
  root.innerHTML = `<h2>Side by side</h2><p>The numbers come from each game's own bot settings, scaled from 0 to 100 so they can be compared.</p>
    <div class="pair"><div class="one" data-side="0"></div><div class="bars"></div><div class="one" data-side="1"></div></div>`;
  const now = [by.has(a) ? a : key(bots[0]), by.has(b) ? b : key(bots[1])];
  const sides = [...root.querySelectorAll('.one')];
  sides.forEach((el, i) => {
    el.innerHTML = `<label><span class="sr">Character ${i + 1}</span><select>${options(now[i])}</select></label><a class="tile"></a>`;
    $('select', el).addEventListener('change', (e) => { now[i] = e.target.value; draw(); });
  });
  const draw = () => {
    const two = now.map((k) => by.get(k));
    two.forEach((x, i) => {
      const t = $('.tile', sides[i]);
      t.href = botUrl(x.era, x.id);
      t.style.cssText = paperStyle(backdrop(x.era, autoTone(table, x.era, x.id)));
      t.innerHTML = `<img src="${figure(x.era, x.id)}" width="300" height="400" alt=""><span>${esc(splitName(x.name)[0])}<small>${esc(x.team)}, ${eraOf(x.era).name}</small></span>`;
    });
    $('.bars', root).innerHTML = ROWS.map(([k, label]) => {
      const v = two.map((x) => Math.round((x.stats?.[k] ?? 0) * 100));
      return `<div class="duel"><b>${v[0]}</b><i style="--v:${v[0]}%"></i><span>${label}</span><i style="--v:${v[1]}%"></i><b>${v[1]}</b></div>`;
    }).join('') + `<p>${two.filter((x) => x.favWeapon && !/adaptive|any/i.test(x.favWeapon)).map((x) => `${esc(splitName(x.name)[0])} (${eraOf(x.era).name}) likes the ${esc(x.favWeapon)} best.`).join(' ')}</p>`;
  };
  draw();
}

const PRESETS = [
  {
    name: 'UT99 Legends vs UT4 Black Legion',
    red: ['ut99/boss-boss-xan', 'ut99/soldier-blkt-malcom', 'ut99/sgirl-army-lauren', 'ut99/commando-goth-grail'],
    blue: ['ut4/blacklegion-loque', 'ut4/blacklegion-necroth', 'ut4/blacklegion-raven', 'ut4/ironskull-garog'],
  },
  {
    name: 'Na Pali Monsters vs UT2004 All-Stars',
    red: ['unreal/sp-skaarj-warrior', 'unreal/sp-warlord', 'unreal/sp-titan', 'unreal/sp-krall'],
    blue: ['ut2004/xan', 'ut2004/malcolm', 'ut2004/lauren', 'ut2004/clanlord'],
  },
  {
    name: 'UT2003 Champions vs UT3 Ronin & Necris',
    red: ['ut2003/gorge', 'ut2003/malcolm', 'ut2003/brock', 'ut2003/sapphire'],
    blue: ['ut3/reaper', 'ut3/akasha', 'ut3/lauren', 'ut3/matrix'],
  },
];

export function squadMatchup(root, bots, table) {
  const key = (x) => `${x.era}/${x.id}`, by = new Map(bots.map((x) => [key(x), x]));
  const games = ERAS.filter((e) => bots.some((x) => x.era === e.id));
  const opts = (sel) => games.map((e) => `<optgroup label="${e.long}">${bots.filter((x) => x.era === e.id).map((x) => `<option value="${key(x)}"${key(x) === sel ? ' selected' : ''}>${esc(splitName(x.name)[0])}</option>`).join('')}</optgroup>`).join('');
  const safe = (ids, fallback) => ids.map((id, i) => (by.has(id) ? id : key(bots[(fallback + i * 7) % bots.length])));
  let teams = [safe(PRESETS[0].red, 0), safe(PRESETS[0].blue, 20)];

  root.innerHTML = `<h2>4v4 Squad Builder</h2>
    <p>Assemble two four-fighter squads from any era and compare their combined accuracy, aggression, tactics, movement and awareness.</p>
    <div class="squad-presets">${PRESETS.map((p, i) => `<button data-preset="${i}">${esc(p.name)}</button>`).join('')}<button data-preset="random">Random 4v4</button></div>
    <div class="squad-grid">
      <div class="squad-col" data-team="0"><h3>Red Squad</h3><div class="squad-slots"></div></div>
      <div class="squad-mid"></div>
      <div class="squad-col" data-team="1"><h3>Blue Squad</h3><div class="squad-slots"></div></div>
    </div>`;

  const draw = () => {
    const picked = teams.map((list) => list.map((k) => by.get(k)));
    teams.forEach((list, ti) => {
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

  root.addEventListener('change', (ev) => {
    const sel = ev.target.closest('select[data-t]');
    if (!sel) return;
    teams[Number(sel.dataset.t)][Number(sel.dataset.s)] = sel.value;
    draw();
  });
  root.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-preset]');
    if (!b) return;
    if (b.dataset.preset === 'random') {
      const pool = [...bots].sort(() => Math.random() - 0.5).slice(0, 8).map(key);
      teams = [pool.slice(0, 4), pool.slice(4, 8)];
    } else {
      const p = PRESETS[Number(b.dataset.preset)];
      teams = [safe(p.red, 0), safe(p.blue, 20)];
    }
    draw();
  });
  draw();
}
