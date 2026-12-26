/* /sounds/: every track of every game, theme remakes and the announcers next to each other. */
import { ERAS, backdrop, paperStyle, era as eraOf } from '../paper.js';
import { $, $$, esc, json, eraNav, wave, ICON, clock } from '../ui.js';
import { song, playSong, toggle, state, same, playing, clip, pressClip, setShuffle } from '../player.js';

export const trackRow = (t, i, { game = false } = {}) => `<li class="track" data-i="${i}" data-key="${esc(`${t.title} ${t.composer} ${eraOf(t.era).name} ${eraOf(t.era).year} ${t.maps.map((m) => m.name || m).join(' ')}`.toLowerCase())}">
  <button class="go"><span class="ic">${ICON.play}</span><b>${esc(t.title)}</b><span class="by">${esc(t.composer)}${game ? `, ${eraOf(t.era).name}` : ''}</span>${wave(t.wave)}<span class="time">${clock(t.duration)}</span></button></li>`;

// Keeps the play marks in a list in step with the player.
export function follow(rows, songs, signal) {
  const sync = () => rows.forEach((r) => {
    const me = same(state.track, songs[r.dataset.i]), on = me && playing();
    r.classList.toggle('on', me);
    const ic = $('.ic', r);
    if (ic.dataset.on !== String(on)) { ic.dataset.on = on; ic.innerHTML = on ? ICON.pause : ICON.play; }
  });
  document.addEventListener('music', sync, { signal });
  sync();
}

export default async function themes(root, { signal, colour }) {
  const hub = await json('/sounds/data/hub-index.json');
  colour(backdrop('ut2003', 'dark'));
  const all = hub.tracks.map((t) => song(t.era, t, '/sounds/'));
  const remakes = hub.evolutions.map((v) => ({ ...v, songs: v.versions.map((x) => song(x.era, x, '/sounds/')) }));
  const flat = remakes.flatMap((r) => r.songs);
  const menus = remakes.find((v) => v.id === 'main-menus')?.songs || [];
  const playlists = [
    { id: 'shuffle', name: 'Shuffle all six games', note: 'Random order across every era', shuffle: true, tracks: all },
    { id: 'menus', name: 'Six title screens', note: 'Every main menu theme, 1998 to 2016', tracks: menus },
    { id: 'vandenbos', name: 'Michiel van den Bos', note: 'Unreal, UT99 & UT4 classics', tracks: all.filter((t) => /van den bos/i.test(t.composer)) },
    { id: 'brandon', name: 'Alexander Brandon', note: 'Unreal, UT99 & UT4 highlights', tracks: all.filter((t) => /brandon/i.test(t.composer)) },
    { id: 'riepl', name: 'Kevin Riepl & Starsky Partridge', note: 'UT2003 & UT2004 arena energy', tracks: all.filter((t) => /riepl|partridge/i.test(t.composer)) },
    { id: 'kyd', name: 'Jesper Kyd & Rom Di Prisco', note: 'UT3 & UT4, orchestral and industrial', tracks: all.filter((t) => /kyd|di prisco/i.test(t.composer)) },
  ].filter((p) => p.tracks.length);
  const mins = (list) => `${Math.round(list.reduce((s, t) => s + (t.duration || 0), 0) / 60)} min`;
  root.innerHTML = `${eraNav('sounds')}
    <div class="head"><h1>${hub.totals.uniqueTracks} unique pieces of music, start to finish</h1>
      <p>The full soundtracks of six Unreal games (${hub.totals.trackSlots} track slots across all six games, with 34 UT2003 themes carried into UT2004). The announcers, voices and weapons are on each game's own page.</p></div>
    <section class="playlists" id="playlists"><h2>Put something on</h2>
      <p>Pick a radio queue — the player stays pinned at the bottom while you browse bots or weapons.</p>
      <div class="pl-grid">${playlists.map((p, i) => `<button class="pl-card" data-pl="${i}"><span class="ic">${ICON.play}</span><b>${esc(p.name)}</b><span>${esc(p.note)}</span><small>${p.tracks.length} tracks · ${mins(p.tracks)}</small></button>`).join('')}</div></section>
    <section class="remakes" id="evolution"><h2>The same tune, years later</h2>
      ${remakes.map((r) => `<div class="remake"><h3>${esc(r.title.replace(/\s*\(.*\)$/, ''))}</h3><div class="strips">${r.songs.map((t) => {
        const e = eraOf(t.era);
        return `<button class="strip track" data-i="${flat.indexOf(t)}" style="${paperStyle(backdrop(t.era, 'grey'))}"><span class="ic"></span><b>${esc(t.title)}</b><span>${e.name}, ${e.year}</span>${wave(t.wave)}<span class="time">${clock(t.duration)}</span></button>`;
      }).join('')}</div></div>`).join('')}</section>
    <section class="showdown" id="showdown"><h2>Eight announcers, one word</h2><p>Pick a word to hear all eight in a row, or a single voice.</p>
      <div class="table"><table><thead><tr><th></th>${hub.announcerColumns.map((c) => `<th>${esc(c.era)}<small>${esc(c.voice.replace(' 2K4', ''))}</small></th>`).join('')}</tr></thead>
      <tbody>${hub.announcerShowdown.map((r) => `<tr><th><button data-row="${r.id}">${esc(r.label)}</button></th>${hub.announcerColumns.map((c) => `<td>${r.clips[c.id] ? `<button data-clip="/sounds/${esc(r.clips[c.id])}" aria-label="${esc(`${r.label} ${c.era} ${c.voice}`)}">${ICON.play}</button>` : ''}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>
    <section class="all-tracks" id="search"><h2>Everything</h2>
      <div class="filters"><label>Find <input type="search" placeholder="Title, composer, map or game" autocomplete="off"></label><span class="count" role="status"></span></div>
      ${ERAS.map((e) => `<div class="of" style="${paperStyle(backdrop(e.id, 'dark'))}"><h3><a href="/sounds/${e.id}/">${esc(e.long)}</a> <small>${e.year}</small></h3><ol class="tracks">${all.map((t, i) => (t.era === e.id ? trackRow(t, i) : '')).join('')}</ol></div>`).join('')}</section>`;
  const rows = $$('.all-tracks .track', root);
  follow(rows, all, signal);
  follow($$('.remakes .track', root), flat, signal);
  const input = $('input[type=search]', root);
  input.addEventListener('input', () => {
    const words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
    let n = 0;
    rows.forEach((r) => { const ok = words.every((w) => r.dataset.key.includes(w)); r.hidden = !ok; n += ok; });
    $$('.of', root).forEach((o) => { o.hidden = !$('.track:not([hidden])', o); });
    $('.count', root).textContent = words.length ? (n ? `${n} found` : 'No track by that name') : '';
  });
  let run = 0;
  root.addEventListener('click', async (e) => {
    const pl = e.target.closest('[data-pl]'), s = e.target.closest('.remakes .track'), t = e.target.closest('.all-tracks .track'), c = e.target.closest('[data-clip]'), r = e.target.closest('[data-row]');
    if (pl) {
      const p = playlists[Number(pl.dataset.pl)];
      setShuffle(!!p.shuffle);
      const start = p.shuffle ? p.tracks[Math.floor(Math.random() * p.tracks.length)] : p.tracks[0];
      playSong(start, p.tracks);
      return;
    }
    if (s) { const v = flat[s.dataset.i]; toggle(v, remakes.find((x) => x.songs.includes(v)).songs); }
    if (t) toggle(all[t.dataset.i], rows.filter((x) => !x.hidden).map((x) => all[x.dataset.i]));
    if (c) { run++; pressClip(c); }
    if (r) {
      const mine = ++run;
      for (const b of $$('[data-clip]', r.closest('tr'))) {
        if (mine !== run || signal.aborted) return;
        b.classList.add('on');
        await clip(b.dataset.clip).catch(() => {});
        b.classList.remove('on');
      }
    }
  });
  return { title: `Music from six Unreal games`, hash: (h) => { document.getElementById(h.slice(1))?.scrollIntoView(); if (h === '#search') input.focus(); } };
}
