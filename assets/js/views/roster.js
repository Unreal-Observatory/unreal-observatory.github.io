/* /bots/: everyone on one wall, plus two characters side by side. */
import { ERAS, backdrop } from '../paper.js';
import { $, $$, esc, json, skins, tile, eraNav } from '../ui.js';
import { versus } from './versus.js';

export default async function roster(root, { signal, colour }) {
  const [table, hub] = await Promise.all([skins(), json('/bots/data/hub-index.json')]);
  colour(backdrop('ut3', 'grey'));
  root.innerHTML = `${eraNav('bots')}
    <div class="head split"><h1>All ${hub.bots.length} bots and monsters</h1>
      <div><p>Every opponent from six games, photographed the same way. Dark skins stand on light paper, light skins on dark paper.</p>
      <div class="filters" id="search"><label>Find <input type="search" placeholder="Name, team or game" autocomplete="off"></label><span class="count" role="status"></span></div></div></div>
    ${ERAS.map((e) => `<section class="wall-of" data-era="${e.id}"><h2><a href="/bots/${e.id}/">${esc(e.long)}</a> <small>${e.year}</small></h2>
      <div class="wall">${hub.bots.filter((b) => b.era === e.id).map((b) => tile(table, e.id, b)).join('')}</div></section>`).join('')}
    <section class="versus" id="compare"></section>`;
  const input = $('input[type=search]', root), count = $('.count', root), tiles = $$('.tile', root);
  const filter = () => {
    const words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
    let n = 0;
    for (const t of tiles) { const ok = words.every((w) => t.dataset.key.includes(w)); t.hidden = !ok; n += ok; }
    $$('.wall-of', root).forEach((s) => { s.hidden = !$('.tile:not([hidden])', s); });
    count.textContent = words.length ? (n ? `${n} found` : 'Nobody by that name') : '';
  };
  input.addEventListener('input', filter, { signal });
  versus($('.versus', root), hub.bots, table, ['ut99/boss-boss-xan', 'ut2003/malcolm']);
  const hash = (h) => {
    document.getElementById(h.slice(1))?.scrollIntoView();
    if (h === '#search') input.focus();
  };
  return { title: `All ${hub.bots.length} bots and monsters`, hash };
}
