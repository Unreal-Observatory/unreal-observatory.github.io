/* 6-Era Unreal Audio Observatory Hub — Live FFT Deck, Cross-Era Search, Theme Evolution & Announcer Showdown */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  class HubAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.analyser = null;
      this.dryGain = null;
      this.wetGain = null;
      this.convolver = null;
      this.bufferCache = new Map();
      this.rate = 1.0;
      this.reverb = false;
      this.volume = 0.82;
      this.musicEl = new Audio();
      this.musicEl.crossOrigin = 'anonymous';
      this.musicEl.preload = 'none';
      this.musicSrc = null;
      this.currentKey = null;
      this.currentMeta = null;
      this.accent = '#f472b6';
    }
    ensureContext() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.volume;
        this.analyser = this.ctx.createAnalyser();
        this.analyser.fftSize = 256;
        this.analyser.smoothingTimeConstant = 0.82;
        this.dryGain = this.ctx.createGain();
        this.dryGain.gain.value = 1.0;
        this.wetGain = this.ctx.createGain();
        this.wetGain.gain.value = 0.0;
        this.convolver = this.ctx.createConvolver();
        const sr = this.ctx.sampleRate;
        const len = Math.floor(sr * 1.85);
        const buf = this.ctx.createBuffer(2, len, sr);
        for (let ch = 0; ch < 2; ch++) {
          const d = buf.getChannelData(ch);
          for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.9) * 0.55;
        }
        this.convolver.buffer = buf;
        this.dryGain.connect(this.master);
        this.convolver.connect(this.wetGain);
        this.wetGain.connect(this.master);
        this.master.connect(this.analyser);
        this.analyser.connect(this.ctx.destination);
        this.musicSrc = this.ctx.createMediaElementSource(this.musicEl);
        this.musicSrc.connect(this.dryGain);
        this.musicSrc.connect(this.convolver);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    }
    setRate(r) {
      this.rate = r;
      this.musicEl.playbackRate = r;
      if ('preservesPitch' in this.musicEl) this.musicEl.preservesPitch = false;
    }
    setReverb(on) {
      this.reverb = on;
      if (this.wetGain) {
        this.wetGain.gain.value = on ? 0.52 : 0.0;
        this.dryGain.gain.value = on ? 0.82 : 1.0;
      }
    }
    setVolume(v) {
      this.volume = v;
      if (this.master) this.master.gain.value = v;
    }
    async playOneShot(url) {
      this.ensureContext();
      let buf = this.bufferCache.get(url);
      if (!buf) {
        const res = await fetch(url);
        const ab = await res.arrayBuffer();
        buf = await this.ctx.decodeAudioData(ab);
        this.bufferCache.set(url, buf);
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = this.rate;
      src.connect(this.dryGain);
      src.connect(this.convolver);
      src.start(0);
      return buf.duration / this.rate;
    }
    toggleTrack(key, meta) {
      this.ensureContext();
      if (this.currentKey === key && !this.musicEl.paused) {
        this.musicEl.pause();
        return false;
      }
      if (this.currentKey !== key) {
        this.currentKey = key;
        this.currentMeta = meta;
        this.accent = meta.accent || '#f472b6';
        this.musicEl.src = meta.audio;
        this.musicEl.playbackRate = this.rate;
        if ('preservesPitch' in this.musicEl) this.musicEl.preservesPitch = false;
      }
      this.musicEl.play().catch(() => {});
      return true;
    }
    stop() {
      this.musicEl.pause();
      this.musicEl.currentTime = 0;
    }
  }

  const audio = new HubAudio();
  const state = { data: null, eraFilter: 'all', query: '', limit: 24, rowTimers: [] };

  function fmtTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return '0:00';
    return `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
  }

  function setNowPlaying(kicker, title, active = true) {
    $('#nowPlayingType').textContent = kicker;
    $('#nowPlayingTitle').textContent = title;
    $('#audioStatusDot').classList.toggle('live', active);
  }

  function playTrackItem(key, meta) {
    const playing = audio.toggleTrack(key, meta);
    if (playing) {
      setNowPlaying(`${(meta.eraLabel || '').toUpperCase()} · ${(meta.composer || '').toUpperCase()}`, meta.title, true);
      $('#miniPlayer').hidden = false;
      $('#mpTitle').textContent = meta.title;
      $('#mpSub').textContent = `${meta.eraLabel || ''} · ${meta.composer || ''}`;
      $('#mpLabLink').href = meta.href || '#';
    } else {
      setNowPlaying('PAUSED', meta.title, false);
    }
    syncPlayStates();
  }

  function syncPlayStates() {
    const playing = !audio.musicEl.paused && Boolean(audio.currentKey);
    if ($('#mpPlayPause')) $('#mpPlayPause').textContent = playing ? '❚❚' : '▶';
    $$('[data-tkey]').forEach((el) => {
      const isThis = el.dataset.tkey === audio.currentKey && playing;
      el.classList.toggle('is-playing', isThis);
      const pbtn = el.querySelector('.tr-play');
      if (pbtn) pbtn.textContent = isThis ? '❚❚' : '▶';
    });
    $$('.des-btn').forEach((b) => b.classList.toggle('is-active', b.dataset.tkey === audio.currentKey && playing));
  }

  async function init() {
    const res = await fetch('data/hub-index.json?v=1');
    state.data = await res.json();

    const t = state.data.totals;
    $('#combTracks').textContent = t.uniqueTracks;
    $('#combAnn').textContent = t.announcers;
    $('#combVoices').textContent = `${t.voicePacks} / ${t.voiceLines}`;
    $('#combSfx').textContent = t.sfx;

    renderDeckEraStrip();
    renderPortals();
    renderSearchControls();
    renderSearchResults();
    renderEvolutions();
    renderShowdown();
    initDeckControls();
    startFftLoop();
  }

  function renderDeckEraStrip() {
    const strip = $('#deckEraStrip');
    strip.innerHTML = state.data.eras
      .map((e) => {
        const key = `${e.id}:${e.featured.id}`;
        return `
          <button type="button" class="des-btn" data-tkey="${esc(key)}" data-era-feat="${esc(e.id)}" style="--e-col:${esc(e.accent)}" title="Play ${esc(e.featured.title)}">
            <strong>${esc(e.name)}</strong>
            <span>▶ ${esc(e.featured.title.split(' (')[0].slice(0, 12))}</span>
          </button>`;
      })
      .join('');
    strip.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-era-feat]');
      if (!btn) return;
      const e = state.data.eras.find((x) => x.id === btn.dataset.eraFeat);
      if (!e) return;
      playTrackItem(`${e.id}:${e.featured.id}`, {
        ...e.featured,
        eraLabel: e.name,
        accent: e.accent,
        href: `${e.id}/#track=${e.featured.id}`,
      });
    });
  }

  function renderPortals() {
    const grid = $('#portalGrid');
    grid.innerHTML = state.data.eras
      .map((e) => {
        const key = `${e.id}:${e.featured.id}`;
        return `
          <article class="portal-card" style="--p-col:${esc(e.accent)}">
            <div class="pc-top">
              <span class="pc-year">${e.year} · ${esc(e.name.toUpperCase())}</span>
              <span class="pc-fmt">${esc(e.tagline)}</span>
            </div>
            <h2 class="pc-title"><a href="${esc(e.href)}">${esc(e.name)} Audio Lab</a></h2>
            <div class="pc-stats">
              <div class="pc-stat"><b>${e.tracks}</b><span>Tracks</span></div>
              <div class="pc-stat"><b>${e.announcer}</b><span>${e.id === 'unreal' ? 'Bestiary' : 'Announc.'}</span></div>
              <div class="pc-stat"><b>${e.voicePacks}</b><span>Voices</span></div>
              <div class="pc-stat"><b>${e.sfx}</b><span>SFX</span></div>
            </div>
            <div class="pc-actions">
              <button type="button" class="pc-preview-btn" data-tkey="${esc(key)}" data-portal-play="${esc(e.id)}">
                <span>▶</span><span>${esc(e.featured.title)}</span>
              </button>
              <a class="pc-open" href="${esc(e.href)}">Open Lab →</a>
            </div>
          </article>`;
      })
      .join('');
    grid.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-portal-play]');
      if (!btn) return;
      const e = state.data.eras.find((x) => x.id === btn.dataset.portalPlay);
      if (!e) return;
      playTrackItem(`${e.id}:${e.featured.id}`, {
        ...e.featured,
        eraLabel: e.name,
        accent: e.accent,
        href: `${e.id}/#track=${e.featured.id}`,
      });
    });
  }

  function renderSearchControls() {
    const pills = $('#eraFilterPills');
    pills.innerHTML = `
      <button type="button" class="ef-pill is-active" data-ef="all" style="--ef-col:#f472b6">All 6 (${state.data.tracks.length})</button>
      ${state.data.eras.map((e) => `<button type="button" class="ef-pill" data-ef="${esc(e.id)}" style="--ef-col:${esc(e.accent)}">${esc(e.name)} (${e.tracks})</button>`).join('')}
    `;
    pills.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-ef]');
      if (!btn) return;
      state.eraFilter = btn.dataset.ef;
      state.limit = 24;
      $$('.ef-pill', pills).forEach((b) => b.classList.toggle('is-active', b === btn));
      renderSearchResults();
    });

    const inp = $('#uniSearch');
    const clr = $('#uniClear');
    inp.addEventListener('input', () => {
      state.query = inp.value.trim().toLowerCase();
      state.limit = 24;
      clr.hidden = !state.query;
      renderSearchResults();
    });
    clr.addEventListener('click', () => {
      inp.value = '';
      state.query = '';
      clr.hidden = true;
      renderSearchResults();
    });
  }

  function renderSearchResults() {
    const list = state.data.tracks.filter((t) => {
      if (state.eraFilter !== 'all' && t.era !== state.eraFilter) return false;
      if (state.query) {
        const hay = `${t.title} ${t.composer} ${t.genre} ${t.eraLabel} ${t.file} ${(t.maps || []).join(' ')}`.toLowerCase();
        if (!hay.includes(state.query)) return false;
      }
      return true;
    });
    const shown = list.slice(0, state.limit);
    const grid = $('#uniResults');
    if (!shown.length) {
      grid.innerHTML = `<div style="color:var(--muted);padding:18px;">No tracks match “${esc(state.query)}”.</div>`;
      $('#showMoreWrap').innerHTML = '';
      return;
    }
    grid.innerHTML = shown
      .map((t) => {
        const key = `${t.era}:${t.id}`;
        const isPlay = audio.currentKey === key && !audio.musicEl.paused;
        const bars = (t.wave || []).map((h) => `<i style="height:${Math.round(h * 100)}%"></i>`).join('');
        return `
          <article class="tr-card${isPlay ? ' is-playing' : ''}" data-tkey="${esc(key)}" style="--t-col:${esc(t.accent)}">
            <div class="tr-top">
              <button type="button" class="tr-play" data-search-play="${esc(key)}" aria-label="Play ${esc(t.title)}">${isPlay ? '❚❚' : '▶'}</button>
              <div class="tr-meta">
                <h3 class="tr-title">${esc(t.title)}</h3>
                <div class="tr-sub">${esc(t.composer)} · ${esc(t.genre)}</div>
              </div>
              <span class="tr-era-badge">${esc(t.eraLabel)}</span>
            </div>
            <div class="tr-wave">${bars}</div>
            <div class="tr-foot">
              <span>${fmtTime(t.duration)}${t.maps.length ? ' · ' + esc(t.maps[0]) : ''}</span>
              <a href="${esc(t.href)}">Open in ${esc(t.eraLabel)} Lab →</a>
            </div>
          </article>`;
      })
      .join('');

    grid.onclick = (ev) => {
      const btn = ev.target.closest('[data-search-play]');
      if (!btn) return;
      const [eid, tid] = btn.dataset.searchPlay.split(':');
      const tr = state.data.tracks.find((x) => x.era === eid && x.id === tid);
      if (tr) playTrackItem(btn.dataset.searchPlay, tr);
    };

    const more = $('#showMoreWrap');
    if (list.length > shown.length) {
      more.innerHTML = `<button type="button" class="btn btn-ghost btn-sm" id="btnLoadMore">Show more (${list.length - shown.length} remaining)</button>`;
      $('#btnLoadMore').onclick = () => {
        state.limit += 36;
        renderSearchResults();
      };
    } else {
      more.innerHTML = '';
    }
  }

  function renderEvolutions() {
    const grid = $('#evoGrid');
    grid.innerHTML = state.data.evolutions
      .map((ev) => `
        <article class="evo-card">
          <div>
            <h3>${esc(ev.title)}</h3>
            <p>${esc(ev.desc)}</p>
          </div>
          <div class="evo-versions">
            ${ev.versions.map((v) => {
              const key = `${v.era}:${v.id}`;
              return `
                <button type="button" class="evo-btn" data-tkey="${esc(key)}" data-evo-play="${esc(key)}" style="--e-col:${esc(v.accent)}">
                  <span class="evo-btn-top"><span>${v.year} · ${esc(v.eraLabel)}</span><span>▶ ${fmtTime(v.duration)}</span></span>
                  <span class="evo-btn-name">${esc(v.title)}</span>
                  <span class="evo-btn-comp">${esc(v.composer)}</span>
                </button>`;
            }).join('')}
          </div>
        </article>
      `)
      .join('');

    grid.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-evo-play]');
      if (!btn) return;
      const [eid, tid] = btn.dataset.evoPlay.split(':');
      const tr = state.data.tracks.find((x) => x.era === eid && x.id === tid);
      if (tr) playTrackItem(btn.dataset.evoPlay, tr);
    });
  }

  function renderShowdown() {
    const cols = state.data.announcerColumns;
    const rows = state.data.announcerShowdown;
    const thead = `
      <tr>
        <th>Announcer Callout</th>
        ${cols.map((c) => `<th style="--c-col:${esc(c.accent)}"><span class="sh-era">${esc(c.era)}</span><span class="sh-voice">${esc(c.voice)}</span></th>`).join('')}
      </tr>`;
    const tbody = rows
      .map((r) => `
        <tr>
          <td>
            <div class="sh-callout-cell">
              <span class="sh-callout-lbl">${esc(r.label)}</span>
              <button type="button" class="sh-row-play" data-row-seq="${esc(r.id)}" title="Play ${esc(r.label)} across all eras in sequence">▶ Sequence</button>
            </div>
          </td>
          ${cols.map((c) => {
            const url = r.clips[c.id];
            if (!url) return `<td><span class="sh-miss">—</span></td>`;
            return `<td><button type="button" class="sh-pad" data-sh-url="${esc(url)}" data-sh-lbl="${esc(r.label)}" data-sh-who="${esc(c.era + ' ' + c.voice)}" data-sh-row="${esc(r.id)}" data-sh-col="${esc(c.id)}" style="--c-col:${esc(c.accent)}" aria-label="${esc(r.label + ' — ' + c.era + ' ' + c.voice)}">▶</button></td>`;
          }).join('')}
        </tr>`)
      .join('');

    $('#showdownHead').innerHTML = thead;
    $('#showdownBody').innerHTML = tbody;

    $('#showdownBody').addEventListener('click', (ev) => {
      const pad = ev.target.closest('[data-sh-url]');
      if (pad) {
        audio.playOneShot(pad.dataset.shUrl).catch(() => {});
        setNowPlaying(`ANNOUNCER · ${pad.dataset.shWho.toUpperCase()}`, pad.dataset.shLbl, true);
        pad.classList.remove('firing');
        void pad.offsetWidth;
        pad.classList.add('firing');
        setTimeout(() => pad.classList.remove('firing'), 700);
        return;
      }
      const seqBtn = ev.target.closest('[data-row-seq]');
      if (seqBtn) {
        state.rowTimers.forEach(clearTimeout);
        state.rowTimers = [];
        const row = rows.find((x) => x.id === seqBtn.dataset.rowSeq);
        if (!row) return;
        const avail = cols.filter((c) => row.clips[c.id]);
        let delay = 0;
        avail.forEach((c) => {
          const t = setTimeout(() => {
            const btn = document.querySelector(`.sh-pad[data-sh-row="${row.id}"][data-sh-col="${c.id}"]`);
            if (btn) btn.click();
          }, delay);
          state.rowTimers.push(t);
          delay += 1250;
        });
      }
    });
  }

  function initDeckControls() {
    $('#dspSpeedGroup').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-rate]');
      if (!btn) return;
      $$('.pill-btn', $('#dspSpeedGroup')).forEach((b) => b.classList.toggle('active', b === btn));
      const r = Number(btn.dataset.rate);
      audio.setRate(r);
      $('#fftRateTag').textContent = `SPEED ${r.toFixed(2)}×${r === 1.1 ? ' · HARDCORE' : ''}`;
    });
    $('#btnReverbToggle').addEventListener('click', (e) => {
      const next = !audio.reverb;
      audio.setReverb(next);
      e.currentTarget.classList.toggle('active', next);
      $('#fftReverbTag').textContent = next ? 'REVERB: ARENA HALL' : 'REVERB: DRY';
    });
    $('#masterVol').addEventListener('input', (e) => audio.setVolume(Number(e.target.value)));
    $('#btnStopAll').addEventListener('click', () => {
      audio.stop();
      state.rowTimers.forEach(clearTimeout);
      $('#miniPlayer').hidden = true;
      setNowPlaying('WEB AUDIO DSP · STANDBY', 'Playback stopped', false);
      syncPlayStates();
    });
    $('#mpPlayPause').addEventListener('click', () => {
      if (audio.currentKey && audio.currentMeta) playTrackItem(audio.currentKey, audio.currentMeta);
    });
    $('#mpStop').addEventListener('click', () => $('#btnStopAll').click());
    $('#mpProgWrap').addEventListener('click', (e) => {
      if (!audio.musicEl.duration) return;
      const r = e.currentTarget.getBoundingClientRect();
      audio.musicEl.currentTime = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * audio.musicEl.duration;
    });
    audio.musicEl.addEventListener('timeupdate', () => {
      const dur = audio.musicEl.duration || audio.currentMeta?.duration || 1;
      const ct = audio.musicEl.currentTime || 0;
      $('#mpProgFill').style.width = `${Math.min(100, (ct / dur) * 100).toFixed(2)}%`;
      $('#mpTime').textContent = `${fmtTime(ct)} / ${fmtTime(dur)}`;
    });
    audio.musicEl.addEventListener('play', syncPlayStates);
    audio.musicEl.addEventListener('pause', syncPlayStates);

    $('#btnHeroForegone').addEventListener('click', () => {
      const tr = state.data.tracks.find((x) => x.era === 'ut99' && x.id === 'foregone');
      if (tr) playTrackItem('ut99:foregone', tr);
    });
  }

  function startFftLoop() {
    const canvas = $('#fftCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const freqData = new Uint8Array(128);
    const waveData = new Uint8Array(128);
    let t = 0;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const r = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(r.width * dpr));
      canvas.height = Math.max(1, Math.floor(r.height * dpr));
    };
    resize();
    window.addEventListener('resize', resize);

    function draw() {
      t += 0.03;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      let active = false;
      if (audio.analyser) {
        audio.analyser.getByteFrequencyData(freqData);
        audio.analyser.getByteTimeDomainData(waveData);
        for (let i = 0; i < 48; i++) if (freqData[i] > 3) { active = true; break; }
      }
      const bars = 48;
      const gap = Math.max(2, w * 0.004);
      const bw = (w - gap * (bars + 1)) / bars;
      for (let i = 0; i < bars; i++) {
        const val = active
          ? freqData[Math.floor((i / bars) * 90)] / 255
          : 0.07 + 0.05 * Math.sin(t + i * 0.25) * Math.sin(t * 0.5 + i * 0.1);
        const bh = Math.max(4, val * h * 0.72);
        const x = gap + i * (bw + gap);
        const y = h - bh - 10;
        const grad = ctx.createLinearGradient(0, y, 0, h);
        grad.addColorStop(0, audio.accent || '#f472b6');
        grad.addColorStop(1, 'rgba(56, 182, 255, 0.2)');
        ctx.fillStyle = grad;
        ctx.fillRect(x, y, bw, bh);
      }
      ctx.beginPath();
      ctx.lineWidth = Math.max(1.5, w / 420);
      ctx.strokeStyle = active ? 'rgba(255, 255, 255, 0.85)' : 'rgba(255, 255, 255, 0.22)';
      for (let i = 0; i < 128; i++) {
        const x = (i / 127) * w;
        const v = active ? (waveData[i] - 128) / 128 : Math.sin(t * 2 + i * 0.12) * 0.04;
        const y = h * 0.34 + v * h * 0.24;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
      requestAnimationFrame(draw);
    }
    requestAnimationFrame(draw);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
