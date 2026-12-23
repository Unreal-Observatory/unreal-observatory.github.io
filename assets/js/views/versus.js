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
