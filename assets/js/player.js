/* One music player for the whole site plus short clips (voices, announcers, weapons).
 * Everything runs through the same Web Audio graph, so echo and volume apply to all of it.
 * State changes are announced as a "music" event on document.
 */
import { ICON, clock, esc, json, store, wave, $ } from './ui.js';
import { era as eraOf } from './paper.js';

const music = new Audio();
music.preload = 'metadata';
export const state = { track: null, queue: [], speed: 1, echo: false, band: 'all', shuffle: false, volume: Number(store.get('volume', 0.8)) };

let ctx, musicGain, musicFilter, clipGain, wet, master, analyser, bins;
function tuneFilter() {
  if (!musicFilter || !ctx) return;
  const now = ctx.currentTime;
  if (state.band === 'bass') { musicFilter.type = 'lowpass'; musicFilter.frequency.setTargetAtTime(260, now, 0.04); musicFilter.Q.setTargetAtTime(0.9, now, 0.04); }
  else if (state.band === 'mid') { musicFilter.type = 'bandpass'; musicFilter.frequency.setTargetAtTime(950, now, 0.04); musicFilter.Q.setTargetAtTime(0.75, now, 0.04); }
  else if (state.band === 'high') { musicFilter.type = 'highpass'; musicFilter.frequency.setTargetAtTime(2400, now, 0.04); musicFilter.Q.setTargetAtTime(0.9, now, 0.04); }
  else { musicFilter.type = 'allpass'; musicFilter.frequency.setTargetAtTime(1000, now, 0.04); musicFilter.Q.setTargetAtTime(0.7, now, 0.04); }
}
function graph() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  const gain = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; };
  musicGain = gain(1); clipGain = gain(1); wet = gain(state.echo ? 0.6 : 0); master = gain(state.volume);
  musicFilter = ctx.createBiquadFilter();
  tuneFilter();
  analyser = ctx.createAnalyser();
  analyser.fftSize = 256;
  analyser.smoothingTimeConstant = 0.82;
  bins = new Uint8Array(analyser.frequencyBinCount);
  const hall = ctx.createConvolver(), len = ctx.sampleRate * 2.6;
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2;
  }
  hall.buffer = buf;
  ctx.createMediaElementSource(music).connect(musicFilter).connect(musicGain);
  for (const g of [musicGain, clipGain]) { g.connect(master); g.connect(hall); }
  hall.connect(wet).connect(master);
  master.connect(analyser).connect(ctx.destination);
}

export const playing = () => !!state.track && !music.paused;
export const position = () => (music.duration ? music.currentTime / music.duration : 0);
export function levels(n) {
  if (!analyser || !playing()) return null;
  analyser.getByteFrequencyData(bins);
  return Array.from({ length: n }, (_, i) => bins[Math.floor((i / n) ** 1.4 * bins.length * 0.8) + 1] / 255);
}
const say = () => document.dispatchEvent(new Event('music'));

// Track lists come in two shapes (one game, all games); both become this.
export const song = (era, t, base) => ({
  era, id: t.id, title: t.title, composer: t.composer, duration: t.duration, wave: t.wave, maps: t.maps || [],
  src: new URL(t.audio, `${location.origin}${base}`).pathname, href: `/sounds/${era}/#track=${t.id}`,
});
export const same = (a, b) => !!a && !!b && a.src === b.src;

export function playSong(track, queue = state.queue) {
  graph();
  state.queue = queue;
  if (!same(state.track, track)) {
    state.track = track;
    music.src = track.src;
    music.playbackRate = state.speed;
  }
  bar();
  say();
  return music.play().catch(() => say());
}
export function toggle(track, queue) {
  if (track && !same(state.track, track)) return playSong(track, queue);
  if (!state.track) return null;
  if (music.paused) { graph(); return music.play().catch(() => {}); }
  return music.pause();
}
export function step(by) {
  const q = state.queue, i = q.findIndex((t) => same(t, state.track));
  if (!q.length) return;
  if (state.shuffle && q.length > 1) {
    let n = i;
    while (n === i) n = Math.floor(Math.random() * q.length);
    playSong(q[n], q);
    return;
  }
  playSong(q[(i + by + q.length) % q.length], q);
}
export function seek(f) { if (music.duration) { music.currentTime = Math.min(0.999, Math.max(0, f)) * music.duration; say(); } }
export function setSpeed(v) { state.speed = v; music.playbackRate = v; say(); }
export function setEcho(on) { state.echo = on; graph(); wet.gain.setTargetAtTime(on ? 0.6 : 0, ctx.currentTime, 0.05); say(); }
export function setBand(b) { state.band = b; graph(); tuneFilter(); say(); }
export function setShuffle(on) { state.shuffle = on; paint(); say(); }
export function setVolume(v) { state.volume = v; store.set('volume', v); if (master) master.gain.value = v; }
export function stop() { music.pause(); state.track = null; music.removeAttribute('src'); bar(); say(); }

/* Clips: decoded once, music steps back while they play. */
const sounds = new Map();
let voice = null, ducked = 0;
export async function clip(url, { over = false } = {}) {
  graph();
  if (!sounds.has(url)) {
    sounds.set(url, fetch(url).then((r) => { if (!r.ok) throw new Error(url); return r.arrayBuffer(); }).then((b) => ctx.decodeAudioData(b))
      .catch((e) => { sounds.delete(url); throw e; }));
  }
  const buf = await sounds.get(url);
  if (!over && voice) try { voice.stop(); } catch { /* already over */ }
  const node = ctx.createBufferSource();
  node.buffer = buf;
  node.connect(clipGain);
  if (!over) voice = node;
  ducked++;
  musicGain.gain.setTargetAtTime(0.3, ctx.currentTime, 0.04);
  node.start();
  return new Promise((done) => {
    node.onended = () => {
      if (--ducked <= 0) { ducked = 0; musicGain.gain.setTargetAtTime(1, ctx.currentTime, 0.25); }
      done();
    };
  });
}
// Buttons with data-clip play it and light up while it runs.
export async function pressClip(btn, opts) {
  btn.classList.add('on');
  try { await clip(btn.dataset.clip, opts); } catch { btn.title = 'This clip could not be loaded'; }
  btn.classList.remove('on');
}

/* The bar at the bottom of the screen. */
function bar() {
  const el = $('#player'), t = state.track;
  document.body.classList.toggle('has-player', !!t);
  if (!t) { el.hidden = true; el.innerHTML = ''; return; }
  el.hidden = false;
  if (el.dataset.src === t.src && el.firstChild) return;
  el.dataset.src = t.src;
  el.innerHTML = `<button data-do="prev" aria-label="Previous track"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h4v16H4zM20 4v16l-11-8z"/></svg></button>
    <button data-do="toggle" aria-label="Play or pause"></button>
    <a class="now" href="${t.href}"><b>${esc(t.title)}</b><span>${esc(t.composer)}, ${eraOf(t.era).name}</span></a>
    <div class="scrub" role="slider" tabindex="0" aria-label="Position" aria-valuemin="0" aria-valuemax="100">${wave(t.wave)}${wave(t.wave)}</div>
    <span class="time"></span>
    <button data-do="next" aria-label="Next track"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4v16l11-8zM16 4h4v16h-4z"/></svg></button>
    <button data-do="shuffle" aria-label="Shuffle queue" aria-pressed="${state.shuffle}">Shuffle</button>
    <label class="vol">Volume <input type="range" min="0" max="1" step="0.01" value="${state.volume}"></label>
    <button data-do="stop" aria-label="Close player">Close</button>`;
}
function paint() {
  const el = $('#player');
  if (!el || el.hidden || !el.firstChild) return;
  const b = $('[data-do=toggle]', el), on = playing();
  if (b.dataset.on !== String(on)) { b.dataset.on = on; b.innerHTML = on ? ICON.pause : ICON.play; }
  const sh = $('[data-do=shuffle]', el);
  if (sh) sh.setAttribute('aria-pressed', state.shuffle);
  const p = position();
  el.style.setProperty('--at', `${p * 100}%`);
  $('.scrub', el).setAttribute('aria-valuenow', Math.round(p * 100));
  $('.time', el).textContent = `${clock(music.currentTime || 0)} / ${clock(music.duration || state.track.duration || 0)}`;
}
export function scrubber(el) {
  const go = (e) => { const r = el.getBoundingClientRect(); seek((e.clientX - r.left) / r.width); };
  el.addEventListener('pointerdown', (e) => { el.setPointerCapture(e.pointerId); go(e); });
  el.addEventListener('pointermove', (e) => { if (e.buttons) go(e); });
  el.addEventListener('keydown', (e) => {
    const d = { ArrowRight: 0.02, ArrowLeft: -0.02 }[e.key];
    if (d) { e.preventDefault(); e.stopPropagation(); seek(position() + d); }
  });
}
export function startPlayer() {
  const el = $('#player');
  el.addEventListener('click', (e) => {
    const d = e.target.closest('[data-do]')?.dataset.do;
    if (d === 'prev') step(-1);
    if (d === 'toggle') toggle();
    if (d === 'next') step(1);
    if (d === 'shuffle') setShuffle(!state.shuffle);
    if (d === 'stop') stop();
  });
  el.addEventListener('input', (e) => { if (e.target.matches('.vol input')) setVolume(Number(e.target.value)); });
  new MutationObserver(() => { const s = $('.scrub', el); if (s && !s.dataset.live) { s.dataset.live = 1; scrubber(s); } }).observe(el, { childList: true });
  for (const n of ['play', 'pause', 'loadedmetadata', 'seeked']) music.addEventListener(n, () => { paint(); say(); });
  music.addEventListener('timeupdate', paint);
  music.addEventListener('ended', () => step(1));
}
export const allSongs = async () => (await json('/sounds/data/hub-index.json')).tracks.map((t) => song(t.era, t, '/sounds/'));
