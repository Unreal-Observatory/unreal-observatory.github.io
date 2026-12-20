/* UT99 Audio Observatory & Sound Lab — Web Audio DSP, FFT Analyzer, Kill-Streak Engine & Voice Codex */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ==================== WEB AUDIO DSP ENGINE ==================== */
  class UTAudioEngine {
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

      // Music element (streaming MP3 routed into Web Audio analyser)
      this.musicEl = new Audio();
      this.musicEl.crossOrigin = 'anonymous';
      this.musicEl.preload = 'none';
      this.musicSrc = null;
      this.currentTrack = null;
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
        this.convolver.buffer = this._makeArenaImpulse(1.85, 2.9);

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

    _makeArenaImpulse(duration, decay) {
      const sr = this.ctx.sampleRate;
      const len = Math.floor(sr * duration);
      const buf = this.ctx.createBuffer(2, len, sr);
      for (let ch = 0; ch < 2; ch++) {
        const d = buf.getChannelData(ch);
        for (let i = 0; i < len; i++) {
          const env = Math.pow(1 - i / len, decay);
          d[i] = (Math.random() * 2 - 1) * env * 0.55;
        }
      }
      return buf;
    }

    setVolume(v) {
      this.volume = v;
      if (this.master) this.master.gain.value = v;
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

    async playOneShot(url, gainMul = 1.0) {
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
      const g = this.ctx.createGain();
      g.gain.value = gainMul;
      src.connect(g);
      g.connect(this.dryGain);
      g.connect(this.convolver);
      src.start(0);
      return buf.duration / this.rate;
    }

    playTrack(track) {
      this.ensureContext();
      if (this.currentTrack?.id === track.id && !this.musicEl.paused) {
        this.musicEl.pause();
        return false;
      }
      if (this.currentTrack?.id !== track.id) {
        this.currentTrack = track;
        this.musicEl.src = `${track.audio}?v=3`;
        this.musicEl.playbackRate = this.rate;
        if ('preservesPitch' in this.musicEl) this.musicEl.preservesPitch = false;
      }
      this.musicEl.play().catch(() => {});
      return true;
    }

    stopMusic() {
      this.musicEl.pause();
      this.musicEl.currentTime = 0;
    }
  }

  const audio = new UTAudioEngine();

  const state = {
    data: null,
    composer: 'ALL',
    trackQuery: '',
    annCat: 'all',
    annVoice: 'male',
    voicePack: 'all',
    voiceCat: 'all',
    voiceQuery: '',
    // Kill-streak engine
    totalFrags: 0,
    multiChain: 0,
    bestSpree: 0,
    lastFragAt: 0,
    firstBloodDone: false,
    demoTimer: null,
    duelTimers: [],
  };

  /* ==================== BOOT ==================== */
  async function init() {
    try {
      const res = await fetch('data/sounds.json?v=3');
      state.data = await res.json();

      $('#statTracks').textContent = state.data.stats.tracks;
      $('#statAnnouncer').textContent = state.data.stats.announcer;
      $('#statVoiceLines').textContent = state.data.stats.voiceLines;
      $('#statSfx').textContent = state.data.stats.sfx;

      initDspDeck();
      initSoundtracks();
      initAnnouncerLab();
      initVoiceCodex();
      initFoleyBench();
      initFilms();
      startFftLoop();

      // Deep-link #track=<id> support (scroll & highlight track card)
      const hm = /^#track=([a-z0-9_-]+)/i.exec(window.location.hash || '');
      if (hm) {
        const card = document.querySelector(`.track-card[data-track-id="${hm[1].toLowerCase()}"]`);
        if (card) {
          setTimeout(() => {
            card.scrollIntoView({ behavior: 'smooth', block: 'center' });
            card.style.outline = '2px solid var(--gold)';
            card.style.outlineOffset = '2px';
          }, 120);
        }
      }
    } catch (err) {
      console.error('Failed to initialize /sounds:', err);
    }
  }

  /* ==================== DSP DECK & NOW PLAYING ==================== */
  function setNowPlaying(type, title, active = true) {
    $('#nowPlayingType').textContent = type;
    $('#nowPlayingTitle').textContent = title;
    $('#audioStatusDot').classList.toggle('live', active);
  }

  function initDspDeck() {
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
      $('#fftReverbTag').textContent = next ? 'REVERB: DECK16 HALL' : 'REVERB: DRY';
    });

    $('#masterVol').addEventListener('input', (e) => audio.setVolume(Number(e.target.value)));

    const stopAll = () => {
      audio.stopMusic();
      clearTimeout(state.demoTimer);
      state.duelTimers.forEach(clearTimeout);
      state.duelTimers = [];
      $('#miniPlayer').hidden = true;
      $$('.track-card').forEach((c) => c.classList.remove('is-playing'));
      $$('.tc-play').forEach((b) => { b.textContent = '▶'; });
      setNowPlaying('WEB AUDIO DSP · STANDBY', 'Playback stopped', false);
    };
    $('#btnStopAll').addEventListener('click', stopAll);
    $('#mpStop').addEventListener('click', stopAll);

    // Mini player controls
    $('#mpPlayPause').addEventListener('click', () => {
      if (!audio.currentTrack) return;
      const playing = audio.playTrack(audio.currentTrack);
      syncTrackUi(audio.currentTrack, playing);
    });
    $('#mpNext').addEventListener('click', () => playNextTrack(1));
    $('#mpProgWrap').addEventListener('click', (e) => {
      if (!audio.musicEl.duration) return;
      const r = e.currentTarget.getBoundingClientRect();
      audio.musicEl.currentTime = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * audio.musicEl.duration;
    });

    audio.musicEl.addEventListener('ended', () => playNextTrack(1));
    audio.musicEl.addEventListener('timeupdate', () => updateTrackProgress());

    // Hero & Topbar Foregone play buttons
    const playForegone = () => {
      const fg = state.data.tracks.find((t) => t.id === 'foregone') || state.data.tracks[0];
      if (!fg) return;
      const playing = audio.playTrack(fg);
      syncTrackUi(fg, playing);
    };
    $('#btnHeroPlayMain').addEventListener('click', playForegone);
    $('#btnHeroPlayTop').addEventListener('click', playForegone);
  }

  function startFftLoop() {
    const canvas = $('#fftCanvas');
    const ctx = canvas.getContext('2d');
    const freqData = new Uint8Array(128);
    const waveData = new Uint8Array(256);

    const draw = (now) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = Math.max(1, Math.round(canvas.clientWidth * dpr));
      const ch = Math.max(1, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const W = canvas.clientWidth, H = canvas.clientHeight;

      ctx.clearRect(0, 0, W, H);

      // Subtle center horizon line
      ctx.strokeStyle = 'rgba(82, 211, 255, 0.1)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, H * 0.68);
      ctx.lineTo(W, H * 0.68);
      ctx.stroke();

      const hasAnalyser = !!audio.analyser;
      let energy = 0;
      if (hasAnalyser) {
        audio.analyser.getByteFrequencyData(freqData);
        audio.analyser.getByteTimeDomainData(waveData);
        for (let i = 0; i < 48; i++) energy += freqData[i];
      }

      // 48-bar FFT Spectrum
      const bars = 48;
      const gap = 3;
      const barW = (W - 28 - gap * (bars - 1)) / bars;
      const baseLine = H * 0.88;
      const maxH = H * 0.68;

      for (let i = 0; i < bars; i++) {
        let v = 0;
        if (hasAnalyser && energy > 12) {
          v = freqData[i] / 255;
        } else {
          // Gentle ambient breathing idle spectrum
          v = 0.06 + 0.05 * Math.sin(now * 0.0022 + i * 0.28) + 0.03 * Math.cos(now * 0.0014 - i * 0.16);
        }
        const h = Math.max(3, v * maxH);
        const x = 14 + i * (barW + gap);
        const t = i / (bars - 1);
        const r = Math.round(244 * (1 - t) + 82 * t);
        const g = Math.round(183 * (1 - t) + 211 * t);
        const b = Math.round(64 * (1 - t) + 255 * t);

        ctx.fillStyle = `rgba(${r},${g},${b},${0.35 + v * 0.65})`;
        ctx.fillRect(x, baseLine - h, barW, h);
        // Peak cap
        ctx.fillStyle = `rgba(255,255,255,${0.25 + v * 0.65})`;
        ctx.fillRect(x, baseLine - h - 2, barW, 2);
      }

      // Stereo Oscilloscope ribbon across upper half
      ctx.beginPath();
      const samples = 96;
      for (let i = 0; i < samples; i++) {
        const x = (i / (samples - 1)) * W;
        let yOff = 0;
        if (hasAnalyser && energy > 12) {
          const idx = Math.floor((i / samples) * waveData.length);
          yOff = ((waveData[idx] - 128) / 128) * (H * 0.24);
        } else {
          yOff = Math.sin(now * 0.003 + i * 0.14) * 5;
        }
        const y = H * 0.34 + yOff;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = energy > 12 ? 'rgba(82, 211, 255, 0.85)' : 'rgba(82, 211, 255, 0.28)';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      requestAnimationFrame(draw);
    };
    requestAnimationFrame(draw);
  }

  /* ==================== SECTION 01: SOUNDTRACKS ==================== */
  function initSoundtracks() {
    const counts = new Map();
    state.data.tracks.forEach((t) => counts.set(t.composer, (counts.get(t.composer) || 0) + 1));
    const composers = ['ALL', ...[...counts.entries()].sort((a, b) => b[1] - a[1]).map((e) => e[0])];

    const tabs = $('#composerTabs');
    tabs.innerHTML = composers.map((c) => `
      <button class="scope-btn${c === 'ALL' ? ' active' : ''}" data-comp="${esc(c)}" type="button">
        ${esc(c === 'ALL' ? 'All Tracks' : c.split(' (')[0])} <span>${c === 'ALL' ? state.data.tracks.length : counts.get(c)}</span>
      </button>
    `).join('');

    tabs.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-comp]');
      if (!btn) return;
      state.composer = btn.dataset.comp;
      $$('.scope-btn', tabs).forEach((b) => b.classList.toggle('active', b === btn));
      renderTracks();
    });

    const inp = $('#trackSearch'), clr = $('#trackSearchClear');
    inp.addEventListener('input', () => {
      state.trackQuery = inp.value.trim().toLowerCase();
      clr.hidden = !state.trackQuery;
      renderTracks();
    });
    clr.addEventListener('click', () => { inp.value = ''; state.trackQuery = ''; clr.hidden = true; renderTracks(); });

    $('#btnShuffleTrack').addEventListener('click', () => {
      const list = state.data.tracks;
      const pick = list[Math.floor(Math.random() * list.length)];
      const playing = audio.playTrack(pick);
      syncTrackUi(pick, playing);
    });

    $('#tracksGrid').addEventListener('click', (e) => {
      const wave = e.target.closest('[data-wave-tid]');
      if (wave) {
        const track = state.data.tracks.find((t) => t.id === wave.dataset.waveTid);
        if (!track) return;
        const r = wave.getBoundingClientRect();
        const frac = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
        if (audio.currentTrack?.id !== track.id) {
          audio.playTrack(track);
          syncTrackUi(track, true);
        }
        const seek = () => {
          if (audio.musicEl.duration) audio.musicEl.currentTime = frac * audio.musicEl.duration;
        };
        if (audio.musicEl.readyState >= 1) seek();
        else audio.musicEl.addEventListener('loadedmetadata', seek, { once: true });
        return;
      }
      const btn = e.target.closest('[data-play-tid]');
      if (btn) {
        const track = state.data.tracks.find((t) => t.id === btn.dataset.playTid);
        if (!track) return;
        const playing = audio.playTrack(track);
        syncTrackUi(track, playing);
      }
    });

    renderTracks();
  }

  const fmtDur = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  function renderTracks() {
    const q = state.trackQuery;
    const list = state.data.tracks.filter((t) => {
      if (state.composer !== 'ALL' && t.composer !== state.composer) return false;
      if (q) {
        const hay = `${t.title} ${t.umx} ${t.composer} ${t.genre} ${t.maps.map((m) => m.name).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    $('#tracksGrid').innerHTML = list.map((t) => {
      const active = audio.currentTrack?.id === t.id && !audio.musicEl.paused;
      const barsHtml = t.wave.map((v, i) => `<span class="tc-bar" data-bi="${i}" style="height:${Math.round(16 + v * 84)}%"></span>`).join('');
      const mapsHtml = t.maps.length
        ? t.maps.slice(0, 5).map((m) => `<a class="tc-map-chip" href="https://bustacell.github.io/map-atlas/ut99/#map=${encodeURIComponent(m.id)}" title="Open ${esc(m.name)} in UT99 Map Atlas">${esc(m.name)} →</a>`).join('')
        : `<span class="tc-map-chip">Menu / Campaign Theme</span>`;

      return `
        <article class="track-card${active ? ' is-playing' : ''}" data-tid="${t.id}">
          <div class="tc-top">
            <button class="tc-play" data-play-tid="${t.id}" type="button" aria-label="Play ${esc(t.title)}">${active ? '❚❚' : '▶'}</button>
            <div class="tc-info">
              <div class="tc-title">${esc(t.title)}</div>
              <div class="tc-sub">${esc(t.composer)} · ${fmtDur(t.duration)}</div>
            </div>
            <span class="tc-umx" title="Original 1999 Impulse Tracker module size">${esc(t.umx)} · ${t.umxKB} KB</span>
          </div>
          <div class="tc-wave" data-wave-tid="${t.id}" title="Click to play or scrub">${barsHtml}</div>
          <div class="tc-maps">${mapsHtml}<span class="tc-genre-pill">${esc(t.genre)}</span></div>
        </article>
      `;
    }).join('');
  }

  function syncTrackUi(track, playing) {
    $$('.track-card').forEach((c) => {
      const match = c.dataset.tid === track.id && playing;
      c.classList.toggle('is-playing', match);
      const b = c.querySelector('.tc-play');
      if (b) b.textContent = match ? '❚❚' : '▶';
    });

    const mp = $('#miniPlayer');
    mp.hidden = false;
    $('#mpPlayPause').textContent = playing ? '❚❚' : '▶';
    $('#mpTitle').textContent = track.title;
    $('#mpSub').textContent = `${track.composer} · ${track.umx}`;
    const cur = audio.musicEl.currentTime || 0;
    const dur = Number.isFinite(audio.musicEl.duration) && audio.musicEl.duration > 0
      ? audio.musicEl.duration
      : track.duration;
    $('#mpTime').textContent = `${fmtDur(cur)} / ${fmtDur(dur)}`;
    if (cur === 0) $('#mpProgFill').style.width = '0%';
    setNowPlaying(playing ? 'TRACKER MUSIC · PLAYING' : 'TRACKER MUSIC · PAUSED', `${track.title} — ${track.composer}`, playing);
  }

  function playNextTrack(delta) {
    const list = state.data.tracks;
    if (!list.length) return;
    const idx = Math.max(0, list.findIndex((t) => t.id === audio.currentTrack?.id));
    const next = list[(idx + delta + list.length) % list.length];
    const playing = audio.playTrack(next);
    syncTrackUi(next, playing);
  }

  function updateTrackProgress() {
    if (!audio.currentTrack || !audio.musicEl.duration) return;
    const cur = audio.musicEl.currentTime;
    const dur = audio.musicEl.duration;
    const frac = Math.max(0, Math.min(1, cur / dur));
    $('#mpProgFill').style.width = `${(frac * 100).toFixed(1)}%`;
    $('#mpTime').textContent = `${fmtDur(cur)} / ${fmtDur(dur)}`;

    const card = $(`.track-card[data-tid="${audio.currentTrack.id}"]`);
    if (card) {
      const bars = $$('.tc-bar', card);
      const cut = Math.floor(frac * bars.length);
      bars.forEach((b, i) => b.classList.toggle('passed', i <= cut));
    }
  }

  /* ==================== SECTION 02: ANNOUNCER & KILL-STREAK LAB ==================== */
  function initAnnouncerLab() {
    const annById = new Map(state.data.announcer.map((a) => [a.id, a]));
    const sfxById = new Map(state.data.sfx.map((s) => [s.id, s]));

    const renderPads = () => {
      const list = state.data.announcer.filter((a) => state.annCat === 'all' || a.category === state.annCat);
      $('#annPads').innerHTML = list.map((a) => {
        const hasDual = !!a.audioFemale;
        const genderBtns = hasDual ? `
          <button class="ann-g-btn${state.annVoice === 'male' ? ' is-active' : ''}" data-ann-g="${a.id}" data-g="male" type="button" title="Play Male ${esc(a.label)}">♂</button>
          <button class="ann-g-btn${state.annVoice === 'female' ? ' is-active' : ''}" data-ann-g="${a.id}" data-g="female" type="button" title="Play Female ${esc(a.label)}">♀</button>
        ` : '';
        return `
          <div class="ann-pad" data-ann-wrap="${a.id}">
            <button class="ann-pad-main" data-ann="${a.id}" type="button"><strong>${esc(a.label)}</strong></button>
            <span class="ann-pad-right">${genderBtns}${a.hotkey ? `<kbd>${a.hotkey}</kbd>` : ''}</span>
          </div>
        `;
      }).join('');
    };

    $('#annVoiceGroup').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-avoice]');
      if (!btn) return;
      state.annVoice = btn.dataset.avoice;
      $$('.pill-btn', $('#annVoiceGroup')).forEach((b) => b.classList.toggle('active', b === btn));
      renderPads();
    });

    $('#annCatGroup').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-acat]');
      if (!btn) return;
      state.annCat = btn.dataset.acat;
      $$('.pill-btn', $('#annCatGroup')).forEach((b) => b.classList.toggle('active', b === btn));
      renderPads();
    });

    const annAudioFor = (clip, forcedVoice = null) => {
      const voice = forcedVoice || state.annVoice;
      if (clip.audioFemale && voice === 'female') return { url: `${clip.audioFemale}?v=2`, voiceTag: 'Female' };
      return { url: `${clip.audio}?v=2`, voiceTag: clip.audioFemale ? 'Male' : '' };
    };

    const fireAnnouncer = (id, forcedVoice = null) => {
      const clip = annById.get(id);
      if (!clip) return;
      const { url, voiceTag } = annAudioFor(clip, forcedVoice);
      audio.playOneShot(url, 1.0);
      const disp = voiceTag ? `${clip.label} (${voiceTag})` : clip.label;
      setNowPlaying('ANNOUNCER.UAX · CALLOUT', disp, true);
      showStreakCallout(clip.label.toUpperCase(), voiceTag ? `ANNOUNCER · ${voiceTag.toUpperCase()} VOICE` : 'DIRECT ANNOUNCER TRIGGER');
      const pad = $(`.ann-pad[data-ann-wrap="${id}"]`);
      if (pad) {
        pad.classList.add('firing');
        setTimeout(() => pad.classList.remove('firing'), 240);
      }
    };

    $('#annPads').addEventListener('click', (e) => {
      const gbtn = e.target.closest('[data-ann-g]');
      if (gbtn) {
        e.stopPropagation();
        fireAnnouncer(gbtn.dataset.annG, gbtn.dataset.g);
        return;
      }
      const pad = e.target.closest('[data-ann]');
      if (pad) fireAnnouncer(pad.dataset.ann);
    });

    // Kill-Streak Engine
    const BOTS_VICTIMS = ['Xan', 'Loque', 'Malcom', 'Brock', 'Lauren', 'Kyla', 'Blake', 'Cryss', 'Tamerlane', 'Arkon'];
    const scoreFrag = (weaponKind = 'shock', count = 1) => {
      const now = performance.now();
      const sfxMap = {
        shock: 'shock-combo',
        sniper: 'sniper-fire',
        flak: 'flak-fire',
        redeemer: 'redeemer-nuke',
      };
      const wClip = sfxById.get(sfxMap[weaponKind]) || sfxById.get('shock-combo');
      if (wClip) audio.playOneShot(wClip.audio, 0.72);

      const inWindow = (now - state.lastFragAt) <= 4000;
      state.multiChain = inWindow ? state.multiChain + count : count;
      state.totalFrags += count;
      state.bestSpree = Math.max(state.bestSpree, state.totalFrags);
      state.lastFragAt = now;

      let annId = null;
      let label = `${state.multiChain}× FRAG`;

      if (!state.firstBloodDone) {
        state.firstBloodDone = true;
        annId = 'firstblood';
        label = 'FIRST BLOOD!';
      } else if (weaponKind === 'sniper' && state.multiChain === 1) {
        annId = 'headshot';
        label = 'HEAD SHOT!';
      } else if (state.multiChain === 2) { annId = 'doublekill'; label = 'DOUBLE KILL!'; }
      else if (state.multiChain === 3) { annId = 'triplekill'; label = 'TRIPLE KILL!'; }
      else if (state.multiChain === 4) { annId = 'multikill'; label = 'MULTI KILL!'; }
      else if (state.multiChain === 5) { annId = 'megakill'; label = 'MEGA KILL!'; }
      else if (state.multiChain === 6) { annId = 'ultrakill'; label = 'ULTRA KILL!'; }
      else if (state.multiChain >= 7) { annId = 'monsterkill'; label = 'M-M-M-MONSTER KILL!'; }

      // Check Spree milestones (5, 10, 15, 20, 25)
      const prev = state.totalFrags - count;
      let spreeAnn = null, spreeLbl = null;
      const milestones = [[5, 'killingspree', 'KILLING SPREE!'], [10, 'rampage', 'RAMPAGE!'], [15, 'dominating', 'DOMINATING!'], [20, 'unstoppable', 'UNSTOPPABLE!'], [25, 'godlike', 'GODLIKE!']];
      for (const [m, aid, ml] of milestones) {
        if (prev < m && state.totalFrags >= m) { spreeAnn = aid; spreeLbl = ml; }
      }

      if (annId && annById.has(annId)) {
        const { url } = annAudioFor(annById.get(annId));
        setTimeout(() => audio.playOneShot(url, 1.0), 140);
      }
      if (spreeAnn && annById.has(spreeAnn)) {
        setTimeout(() => {
          const chime = sfxById.get('spree-chime');
          if (chime) audio.playOneShot(chime.audio, 0.7);
          audio.playOneShot(annById.get(spreeAnn).audio, 1.0);
          showStreakCallout(spreeLbl, `SPREE MILESTONE · ${state.totalFrags} FRAGS`);
        }, annId ? 950 : 160);
      }

      const victim = BOTS_VICTIMS[Math.floor(Math.random() * BOTS_VICTIMS.length)];
      const wName = { shock: 'Shock Combo', sniper: 'Sniper Headshot', flak: 'Flak Cannon', redeemer: 'Redeemer' }[weaponKind] || 'Shock Combo';
      showStreakCallout(label, `YOU FRAGGED ${victim.toUpperCase()} (${wName.toUpperCase()})`);
      setNowPlaying('KILL-STREAK SEQUENCER', `${label} · ${state.totalFrags} frags`, true);

      $('#streakTotal').textContent = state.totalFrags;
      $('#streakMulti').textContent = `${state.multiChain}×`;
      $('#streakBest').textContent = state.bestSpree;

      const kf = $('#killFeed');
      const line = document.createElement('div');
      line.className = 'kf-line';
      line.innerHTML = `<b>You</b> eliminated <em>${esc(victim)}</em> via ${esc(wName)}${count > 1 ? ` (+${count} multi-frag)` : ''} — <b>${esc(label)}</b>`;
      kf.prepend(line);
      while (kf.children.length > 8) kf.lastChild.remove();
    };

    $('#btnScoreFrag').addEventListener('click', () => scoreFrag('shock', 1));
    $$('[data-wfrag]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const k = btn.dataset.wfrag;
        scoreFrag(k, k === 'redeemer' ? 3 : 1);
      });
    });

    $('#btnResetStreak').addEventListener('click', () => {
      clearTimeout(state.demoTimer);
      state.totalFrags = 0; state.multiChain = 0; state.lastFragAt = 0; state.firstBloodDone = false;
      $('#streakTotal').textContent = '0';
      $('#streakMulti').textContent = '0×';
      $('#killFeed').innerHTML = '';
      showStreakCallout('PREPARE TO FIGHT', 'STREAK RESET · PRESS SPACE TO START');
    });

    $('#btnDemoRampage').addEventListener('click', () => {
      clearTimeout(state.demoTimer);
      const seq = [
        [0, 'sniper', 1], [1150, 'shock', 1], [2350, 'flak', 1],
        [3600, 'shock', 1], [4900, 'shock', 1], [6300, 'redeemer', 3],
      ];
      seq.forEach(([ms, wk, c]) => {
        state.demoTimer = setTimeout(() => scoreFrag(wk, c), ms);
      });
    });

    // 4.0s Multi-kill countdown bar RAF
    const tickWindow = () => {
      if (state.lastFragAt > 0) {
        const rem = Math.max(0, 4000 - (performance.now() - state.lastFragAt));
        const pct = (rem / 4000) * 100;
        $('#streakTimerFill').style.width = `${pct.toFixed(1)}%`;
        $('#streakTimerVal').textContent = rem > 0 ? `${(rem / 1000).toFixed(2)}s` : 'EXPIRED';
      }
      requestAnimationFrame(tickWindow);
    };
    requestAnimationFrame(tickWindow);

    // Hotkeys: 1-9 for Announcer pads, Space for Score Frag (when not typing)
    window.addEventListener('keydown', (e) => {
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
      if (e.code === 'Space' && $('#announcer').getBoundingClientRect().top < window.innerHeight && $('#announcer').getBoundingClientRect().bottom > 0) {
        e.preventDefault();
        scoreFrag('shock', 1);
      } else if (e.key >= '1' && e.key <= '9') {
        const hit = state.data.announcer.find((a) => a.hotkey === e.key);
        if (hit) fireAnnouncer(hit.id);
      }
    });

    renderPads();
  }

  function showStreakCallout(title, sub) {
    const el = $('#streakCallout');
    const stage = $('#streakStage');
    el.textContent = title;
    $('#streakSub').textContent = sub;
    el.classList.remove('pop');
    stage.classList.remove('flash');
    void el.offsetWidth;
    el.classList.add('pop');
    stage.classList.add('flash');
    setTimeout(() => { el.classList.remove('pop'); stage.classList.remove('flash'); }, 220);
  }

  /* ==================== SECTION 03: 5-VOICE-PACK TAUNT CODEX ==================== */
  function initVoiceCodex() {
    const packs = state.data.voicePacks;
    const allLines = packs.flatMap((p) => p.lines.map((l) => ({ ...l, packLabel: p.label, accent: p.accent })));
    state._allVoices = allLines;

    const cardsWrap = $('#vpCards');
    cardsWrap.innerHTML = `
      <button class="vp-card active" data-vp="all" style="--vp-accent:var(--gold)" type="button">
        <div class="vp-top"><span class="vp-name">All 5 Packs</span><span class="vp-cnt">${allLines.length}</span></div>
        <div class="vp-avatars">
          <img src="../../bots/ut99/img/portraits/boss-boss-xan.webp" alt="Xan" loading="lazy">
          <img src="../../bots/ut99/img/portraits/soldier-blkt-malcom.webp" alt="Malcom" loading="lazy">
          <img src="../../bots/ut99/img/portraits/sgirl-army-lauren.webp" alt="Lauren" loading="lazy">
        </div>
      </button>
      ${packs.map((p) => `
        <button class="vp-card" data-vp="${p.id}" style="--vp-accent:${p.accent}" type="button">
          <div class="vp-top"><span class="vp-name">${esc(p.label.split(' (')[0])}</span><span class="vp-cnt">${p.count}</span></div>
          <div class="vp-avatars">
            ${p.sampleBots.map((bid) => `<img src="../../bots/ut99/img/portraits/${bid}.webp" alt="" loading="lazy">`).join('')}
          </div>
        </button>
      `).join('')}
    `;

    cardsWrap.addEventListener('click', (e) => {
      const card = e.target.closest('[data-vp]');
      if (!card) return;
      state.voicePack = card.dataset.vp;
      $$('.vp-card', cardsWrap).forEach((c) => c.classList.toggle('active', c === card));
      renderVoices();
    });

    $('#voiceCatGroup').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-vcat]');
      if (!btn) return;
      state.voiceCat = btn.dataset.vcat;
      $$('.pill-btn', $('#voiceCatGroup')).forEach((b) => b.classList.toggle('active', b === btn));
      renderVoices();
    });

    $('#voiceSearch').addEventListener('input', (e) => {
      state.voiceQuery = e.target.value.trim().toLowerCase();
      renderVoices();
    });

    const playVoice = async (line) => {
      const card = $(`.voice-card[data-vid="${line.id}"]`);
      if (card) {
        card.classList.add('firing');
        setTimeout(() => card.classList.remove('firing'), 600);
      }
      setNowPlaying(`${line.packLabel.toUpperCase()} · ${line.category.toUpperCase()}`, `“${line.text}”`, true);
      return audio.playOneShot(line.audio, 1.0);
    };

    $('#voiceGrid').addEventListener('click', (e) => {
      const card = e.target.closest('[data-vid]');
      if (!card) return;
      const line = allLines.find((l) => l.id === card.dataset.vid);
      if (line) playVoice(line);
    });

    const fireRandomTaunt = () => {
      const taunts = allLines.filter((l) => l.category === 'taunt');
      const pick = taunts[Math.floor(Math.random() * taunts.length)];
      if (pick) playVoice(pick);
    };
    $('#btnRandomTauntTop').addEventListener('click', fireRandomTaunt);

    // Random Taunt Duel (2 random packs roast each other!)
    $('#btnTauntDuel').addEventListener('click', async () => {
      state.duelTimers.forEach(clearTimeout);
      state.duelTimers = [];
      const taunts = allLines.filter((l) => l.category === 'taunt');
      const a = taunts[Math.floor(Math.random() * taunts.length)];
      const others = taunts.filter((l) => l.pack !== a.pack);
      const b = others[Math.floor(Math.random() * others.length)];
      $('#duelReadout').innerHTML = `<b>${esc(a.packLabel.split(' (')[0])}:</b> “${esc(a.text)}” &nbsp;→&nbsp; <em>${esc(b.packLabel.split(' (')[0])}:</em> “${esc(b.text)}”`;
      const durA = await playVoice(a);
      state.duelTimers.push(setTimeout(() => playVoice(b), Math.round((durA + 0.25) * 1000)));
    });

    renderVoices();
  }

  function renderVoices() {
    const q = state.voiceQuery;
    const filtered = state._allVoices.filter((l) => {
      if (state.voicePack !== 'all' && l.pack !== state.voicePack) return false;
      if (state.voiceCat !== 'all' && l.category !== state.voiceCat) return false;
      if (q && !`${l.text} ${l.packLabel} ${l.wavName} ${l.category}`.toLowerCase().includes(q)) return false;
      return true;
    });

    $('#voiceCount').textContent = `Showing ${filtered.length} of ${state._allVoices.length} voice lines`;
    $('#voiceGrid').innerHTML = filtered.map((l) => `
      <button class="voice-card" data-vid="${l.id}" style="--vc-accent:${l.accent}" type="button">
        <div class="vc-head">
          <span class="vc-pack">${esc(l.packLabel.split(' (')[0])}</span>
          <span class="vc-cat">${esc(l.category)} #${l.idx}</span>
        </div>
        <div class="vc-text">“${esc(l.text)}”</div>
        <div class="vc-wav">▶ ${esc(l.wavName)}</div>
      </button>
    `).join('');
  }

  /* ==================== SECTION 04: FOLEY BENCH ==================== */
  function initFoleyBench() {
    const wrap = $('#sfxGrid');
    wrap.innerHTML = state.data.sfx.map((s) => `
      <button class="sfx-pad" data-sfx="${s.id}" type="button">
        <span class="sfx-grp">${esc(s.group)}</span>
        <span class="sfx-name">${esc(s.label)}</span>
        <span class="sfx-pkg">${esc(s.pkg)}</span>
      </button>
    `).join('');

    wrap.addEventListener('click', (e) => {
      const pad = e.target.closest('[data-sfx]');
      if (!pad) return;
      const item = state.data.sfx.find((s) => s.id === pad.dataset.sfx);
      if (!item) return;
      audio.playOneShot(item.audio, 0.95);
      setNowPlaying(`FOLEY · ${item.group.toUpperCase()}`, item.label, true);
      pad.classList.add('firing');
      setTimeout(() => pad.classList.remove('firing'), 220);
    });
  }

  /* ==================== SECTION 05: FILMS ==================== */
  function initFilms() {
    $('#filmsGrid').innerHTML = state.data.films.map((f) => `
      <a class="film-card" href="https://www.youtube.com/watch?v=${esc(f.id)}" target="_blank" rel="noopener">
        <img src="https://i.ytimg.com/vi/${esc(f.id)}/hqdefault.jpg" alt="${esc(f.title)}" loading="lazy" width="480" height="360">
        <div class="film-scrim"></div>
        <span class="film-badge">▶ ${esc(f.dur)}</span>
        <div class="film-cap">
          <span>${esc(f.tag)}</span>
          <strong>${esc(f.title)}</strong>
        </div>
      </a>
    `).join('');
  }

  init();
})();
