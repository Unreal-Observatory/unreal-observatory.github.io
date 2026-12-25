/* /bots/: everyone on one wall, plus two characters side by side. */
import { ERAS, backdrop } from '../paper.js';
import { $, $$, esc, json, skins, tile, eraNav } from '../ui.js';
import { versus, squadMatchup } from './versus.js';

const AI_ERAS = [
  ['unreal', 'Unreal (1998)', 'ScriptedPawn', 'Side-strafe & leap', 'Sight radius + courage health floor', 'Solo predators & pack alerts'],
  ['ut99', 'UT99 (1999)', 'Bot / DeathMatchPlus', 'Single dodge & impact-jump', 'RelativeStrength vs nerve + shock combo die', 'Role orders (Attack, Defend, Freelance)'],
  ['ut2003', 'UT2003 (2002)', 'xBot / SquadAI', 'Dodge-jump & wall-dodge', 'Skill-scaled aim error & reaction ms', 'Dedicated SquadAI objective planner'],
  ['ut2004', 'UT2004 (2004)', 'xBot / ONSSquadAI', 'Dodge-jump + vehicle crew', 'SquadAI + PowerNode link graph scoring', 'Driver/gunner pairing & node defense'],
  ['ut3', 'UT3 (2007)', 'UTBot / UTSquadAI', 'Hoverboard & wall-dodge', 'Distance threshold for hoverboard vs foot', 'Warfare Orb carrier escorts & nodes'],
  ['ut4', 'UT4 (2016)', 'UTBot (UE4 C++)', 'Wall-run, wall-dodge & slide', 'Velocity-aware tracking lag & spread', 'NavMesh + UTPathNode tactical routes'],
];

export default async function roster(root, { signal, colour }) {
  const [table, hub] = await Promise.all([skins(), json('/bots/data/hub-index.json')]);
  colour(backdrop('ut3', 'grey'));
  root.innerHTML = `${eraNav('bots')}
    <div class="head split"><h1>All ${hub.bots.length} bots and monsters</h1>
      <div><p>Every opponent from six games, photographed the same way. Dark skins stand on light paper, light skins on dark paper.</p>
      <div class="filters" id="search"><label>Find <input type="search" placeholder="Name, team or game" autocomplete="off"></label><span class="count" role="status"></span></div></div></div>
    ${ERAS.map((e) => `<section class="wall-of" data-era="${e.id}"><h2><a href="/bots/${e.id}/">${esc(e.long)}</a> <small>${e.year}</small></h2>
      <div class="wall">${hub.bots.filter((b) => b.era === e.id).map((b) => tile(table, e.id, b)).join('')}</div></section>`).join('')}
    <section class="versus" id="compare"></section>
    <section class="squads" id="squads"></section>
    <section class="ai-evo" id="ai-evolution">
      <h2>Six generations of bot brains</h2>
      <p>How Epic's UnrealScript and C++ opponent code evolved from Na Pali monsters to UE4 arena bots. Open any game to try its live code labs.</p>
      <div class="table"><table><thead><tr><th>Game</th><th>AI class</th><th>Movement</th><th>Core rule</th><th>Team &amp; objective logic</th><th>Lab</th></tr></thead>
      <tbody>${AI_ERAS.map(([id, name, cls, move, core, team]) => `<tr><td><b>${esc(name)}</b></td><td><code>${esc(cls)}</code></td><td>${esc(move)}</td><td>${esc(core)}</td><td>${esc(team)}</td><td><a href="/bots/${id}/#brain-lab">Open lab →</a></td></tr>`).join('')}</tbody></table></div>
    </section>`;
  const input = $('input[type=search]', root), count = $('.count', root), tiles = $$('.tile', root);
  const filter = () => {
    const words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
    let n = 0;
    for (const t of tiles) { const ok = words.every((w) => t.dataset.key.includes(w)); t.hidden = !ok; n += ok; }
    $$('.wall-of', root).forEach((s) => { s.hidden = !$('.tile:not([hidden])', s); });
    count.textContent = words.length ? (n ? `${n} found` : 'Nobody by that name') : '';
  };
  input.addEventListener('input', filter, { signal });
  versus($('.versus', root), hub.bots, table, ['ut99/boss-boss-xan', 'ut2003/malcolm'], signal);
  squadMatchup($('.squads', root), hub.bots, table, signal);
  const hash = (h) => {
    document.getElementById(h.slice(1))?.scrollIntoView();
    if (h === '#search') input.focus();
  };
  return { title: `All ${hub.bots.length} bots and monsters`, hash };
}
