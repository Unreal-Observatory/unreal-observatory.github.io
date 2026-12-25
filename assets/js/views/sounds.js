/* /sounds/<game>/: the record player, then announcer, voices and weapons of one game. */
import { backdrop, era as eraOf } from '../paper.js';
import { $, $$, esc, json, at, eraNav, wave, ICON, clock, line, pick } from '../ui.js';
import { song, toggle, state, same, playing, position, levels, scrubber, clip, pressClip, setSpeed, setEcho, setBand } from '../player.js';
import { trackRow, follow } from './themes.js';

const KINDS = { event: 'Moments', multi: 'Kills in a row', spree: 'Without dying', match: 'The match', monster: 'Monsters', nali: 'Nali', ambient: 'Na Pali itself' };
const TALK = { taunt: 'Taunts', order: 'Orders', ack: 'Answers', comm: 'Radio', ffire: 'Friendly fire', pain: 'Pain', death: 'Death' };
const STREAK = ['firstblood', 'doublekill', 'triplekill', 'multikill', 'megakill', 'ultrakill', 'monsterkill'];
const VOICES = { male: 'Male', female: 'Female', classic: 'Classic', sexy: 'Sexy', evil: 'Evil' };
const group = (list, key) => list.reduce((m, x) => m.set(x[key], [...(m.get(x[key]) || []), x]), new Map());

export default async function sounds(root, { era, signal, colour, hash: firstHash }) {
  const e = eraOf(era), base = `/sounds/${era}/`, d = await json(`${base}data/sounds.json`);
  colour(backdrop(era, 'dark'));
  const songs = d.tracks.map((t) => song(era, t, base)), wild = era === 'unreal';
  const composers = [...new Set(songs.map((t) => t.composer))].sort();
  let shown = songs.find((t) => t.id === /^#track=(.+)$/.exec(decodeURIComponent(firstHash || ''))?.[1]) || songs.find((t) => same(t, state.track)) || songs[0];

  root.innerHTML = `${eraNav('sounds', era)}
    <section class="deck" id="music"><h1></h1><p class="by"></p>
      <button class="big" aria-label="Play or pause"></button>
      <div class="scrub" role="slider" tabindex="0" aria-label="Position" aria-valuemin="0" aria-valuemax="100"></div>
      <div class="deck-foot"><span class="time"></span><span class="on-maps"></span>
        <div class="options"><span>Speed</span>${[0.8, 1, 1.1, 1.25].map((v) => `<button data-speed="${v}">${v}×</button>`).join('')}<span class="opt-sep">Mix</span>${[['all', 'Full'], ['bass', 'Bass'], ['mid', 'Mid'], ['high', 'High']].map(([k, l]) => `<button data-band="${k}">${l}</button>`).join('')}<button data-do="echo">Arena echo</button></div></div></section>
    <section class="list"><h2>${songs.length} tracks from ${esc(e.long)}</h2>
      <div class="filters"><label>Find <input type="search" placeholder="Title or map" autocomplete="off"></label>
        <label>Composer <select><option value="">All</option>${composers.map((c) => `<option>${esc(c)}</option>`).join('')}</select></label><span class="count" role="status"></span></div>
      <ol class="tracks">${songs.map((t, i) => trackRow(t, i)).join('')}</ol></section>
    <section class="calls" id="announcer"><h2>${wild ? 'Creatures and places' : 'The announcer'}</h2>
      ${wild ? '<p><button class="wide" data-do="wander">Take a walk on Na Pali</button> Birds, thunder, and something in the bushes.</p>'
        : `<p><button class="wide" data-do="frag">Frag someone</button> <span class="streak" role="status">Keep going without a break of more than four seconds.</span></p>
        ${d.announcerVoices ? `<div class="voices-of"><span>Voice</span>${d.announcerVoices.map((v, i) => `<button data-voice="${v.id}" aria-pressed="${!i}">${VOICES[v.id] || esc(v.label)}</button>`).join('')}</div>` : ''}`}
      ${[...group(d.announcer, 'category')].map(([k, list]) => `<div class="shouts"><h3>${KINDS[k] || esc(k)}</h3><div>${list.map((a) => `<button data-shout="${a.id}">${esc(a.label)}</button>`).join('')}</div></div>`).join('')}</section>
    <section class="talk" id="voices"><h2>Voices</h2><div class="packs">${d.voicePacks.map((p, i) => `<button data-pack="${i}">${esc(p.label.replace(/\s*\(.*\)$/, ''))}</button>`).join('')}</div>
      <p class="cast-of"></p><div class="filters"><label>Find <input type="search" placeholder="A word they say" autocomplete="off"></label>
        <button data-do="duel">Let two of them argue</button></div><div class="said" role="status"></div><div class="lines"></div></section>
    <section class="arms" id="sfx"><h2>Weapons and more</h2>${[...group(d.sfx, 'group')].map(([k, list]) => `<div class="shouts"><h3>${esc(k.split(' · ').pop())}</h3><div>${list.map((s) => `<button data-clip="${esc(at(base, s.audio))}">${esc(s.label)}</button>`).join('')}</div></div>`).join('')}</section>
    ${d.films ? `<section class="films" id="films"><h2>Films made from these sounds</h2><div>${d.films.map((f) => `<button data-film="${esc(f.id)}"><b>${esc(f.title)}</b><span>${esc(f.dur.replace(/^0/, ''))}</span></button>`).join('')}</div><div class="film-box"></div></section>` : ''}`;

  /* The deck shows the playing track of this game, or the last one picked. */
  const deck = $('.deck', root), rows = $$('.list .track', root);
  scrubber($('.deck .scrub', root));
  const queue = () => rows.filter((r) => !r.hidden).map((r) => songs[r.dataset.i]);
  const face = () => {
    const live = songs.find((t) => same(t, state.track));
    if (live) shown = live;
    if (deck.dataset.id !== shown.id) {
      deck.dataset.id = shown.id;
      $('h1', deck).textContent = shown.title;
      $('h1', deck).style.setProperty('--n', Math.max(10, shown.title.length));
      $('.by', deck).textContent = shown.composer;
      $('.scrub', deck).innerHTML = wave(shown.wave, 0.7) + wave(shown.wave, 0.7);
      $('.on-maps', deck).innerHTML = shown.maps.length ? `Heard on ${shown.maps.slice(0, 5).map((m) => (m.id ? `<a href="https://bustacell.github.io/map-atlas/${era}/#map=${encodeURIComponent(m.id)}">${esc(m.name)}</a>` : esc(m.name || m))).join(', ')}` : '';
    }
    $('.big', deck).innerHTML = same(shown, state.track) && playing() ? ICON.pause : ICON.play;
    $$('[data-speed]', deck).forEach((b) => b.setAttribute('aria-pressed', Number(b.dataset.speed) === state.speed));
    $$('[data-band]', deck).forEach((b) => b.setAttribute('aria-pressed', b.dataset.band === state.band));
    $('[data-do=echo]', deck).setAttribute('aria-pressed', state.echo);
  };
  document.addEventListener('music', face, { signal });
  face();
  follow(rows, songs, signal);
  const loop = () => {
    if (signal.aborted) return;
    const mine = same(shown, state.track), p = mine ? position() : 0;
    deck.style.setProperty('--at', `${p * 100}%`);
    $('.time', deck).textContent = `${clock(p * shown.duration)} / ${clock(shown.duration)}`;
    const l = mine && levels(1);
    deck.style.setProperty('--beat', (l ? 0.82 + l[0] * 0.3 : 0.9).toFixed(3));
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);

  const find = $('.list input', root), by = $('.list select', root);
  const filter = () => {
    const words = find.value.toLowerCase().split(/\s+/).filter(Boolean);
    let n = 0;
    rows.forEach((r) => { const ok = (!by.value || songs[r.dataset.i].composer === by.value) && words.every((w) => r.dataset.key.includes(w)); r.hidden = !ok; n += ok; });
    $('.list .count', root).textContent = n === rows.length ? '' : n ? `${n} shown` : 'No track matches';
  };
  find.addEventListener('input', filter);
  by.addEventListener('change', filter);

  /* Announcer */
  let voice = d.announcerVoices?.[0].id || '';
  const calls = new Map(d.announcer.map((a) => [a.id, a]));
  const src = (a) => at(base, a.voices?.[voice] || a.audio);
  const shout = async (id) => {
    const a = calls.get(id), b = $(`[data-shout="${id}"]`, root);
    if (!a) return;
    b?.classList.add('on');
    await clip(src(a)).catch(() => {});
    b?.classList.remove('on');
  };
  const chain = STREAK.filter((s) => calls.has(s));
  let kills = 0, when = 0;
  const frag = () => {
    const now = performance.now();
    kills = now - when > 4000 ? (kills ? 1 : 0) : kills + 1;
    when = now;
    const id = chain[Math.min(kills, chain.length - 1)];
    $('.streak', root).textContent = calls.get(id).label;
    shout(id);
  };

  /* Voices */
  let pack = 0, arguing = 0;
  const packs = d.voicePacks, word = $('.talk input', root);
  const showPack = () => {
    const p = packs[pack], w = word.value.toLowerCase();
    $$('[data-pack]', root).forEach((b, i) => b.setAttribute('aria-pressed', i === pack));
    $('.cast-of', root).textContent = /\((.*)\)/.exec(p.label)?.[1] || '';
    const hits = p.lines.filter((l) => !w || l.text.toLowerCase().includes(w));
    $('.lines', root).innerHTML = [...group(hits, 'category')].map(([k, list]) => `<div class="shouts"><h3>${TALK[k] || esc(k)}</h3><div>${list.map((l) => `<button data-clip="${esc(at(base, l.audio))}"${line(l.text) ? '' : ' class="raw"'}>${esc(l.text)}</button>`).join('')}</div></div>`).join('') || '<p>They never say that.</p>';
  };
  word.addEventListener('input', showPack);
  showPack();
  const argue = async () => {
    const mine = ++arguing, a = packs[pack], b = pick(packs.filter((p) => p !== a));
    for (let i = 0; i < 6; i++) {
      const p = i % 2 ? b : a, l = pick(p.lines.filter((x) => line(x.text)).length ? p.lines.filter((x) => line(x.text)) : p.lines);
      if (mine !== arguing || signal.aborted) return;
      $('.said', root).textContent = `${p.label.replace(/\s*\(.*\)$/, '')}: “${l.text}”`;
      await clip(at(base, l.audio)).catch(() => {});
      await new Promise((r) => setTimeout(r, 250));
    }
    if (mine === arguing) $('.said', root).textContent = '';
  };
  const wander = async (b) => {
    b.disabled = true;
    const of = (k) => d.announcer.filter((a) => a.category === k);
    for (const a of [...of('ambient').sort(() => Math.random() - 0.5).slice(0, 2), pick([...of('monster'), ...of('nali')])]) {
      if (signal.aborted) return;
      await shout(a.id);
    }
    b.disabled = false;
  };

  root.addEventListener('click', (ev) => {
    const row = ev.target.closest('.list .track'), b = ev.target.closest('button');
    if (row) { toggle(songs[row.dataset.i], queue()); return; }
    if (!b) return;
    const x = b.dataset;
    if (b.classList.contains('big')) toggle(shown, queue());
    if (x.speed) setSpeed(Number(x.speed));
    if (x.band) setBand(x.band);
    if (x.shout) shout(x.shout);
    if (x.voice) { voice = x.voice; $$('[data-voice]', root).forEach((v) => v.setAttribute('aria-pressed', v === b)); shout('godlike'); }
    if (x.pack) { pack = Number(x.pack); arguing++; showPack(); }
    if (x.clip) { arguing++; pressClip(b, { over: !!b.closest('.arms') }); }
    if (x.do === 'echo') setEcho(!state.echo);
    if (x.do === 'frag') frag();
    if (x.do === 'duel') argue();
    if (x.do === 'wander') wander(b);
    if (x.film) {
      const box = $('.film-box', root);
      const was = b.getAttribute('aria-pressed') === 'true';
      $$('[data-film]', root).forEach((f) => f.setAttribute('aria-pressed', 'false'));
      if (was) { box.innerHTML = ''; return; }
      b.setAttribute('aria-pressed', 'true');
      box.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${x.film}?autoplay=1" title="${esc($('b', b).textContent)}" allow="autoplay; encrypted-media; fullscreen" allowfullscreen></iframe>`;
      box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  });
  if (!wild) {
    const keys = new Map(d.announcer.filter((a) => a.hotkey).map((a) => [String(a.hotkey), a.id]));
    document.addEventListener('keydown', (ev) => {
      if (ev.target.closest('input, select, textarea, dialog') || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      if (keys.has(ev.key)) shout(keys.get(ev.key));
    }, { signal });
  }
  const hash = (h, first) => {
    const id = /^#track=(.+)$/.exec(decodeURIComponent(h))?.[1], t = songs.find((s) => s.id === id);
    if (t) { shown = t; deck.dataset.id = ''; face(); if (!first) scrollTo({ top: 0, behavior: 'smooth' }); return; }
    if (h.length > 1) document.getElementById(h.slice(1))?.scrollIntoView();
  };
  return { title: `${e.long}: ${songs.length} tracks and every voice`, hash };
}
