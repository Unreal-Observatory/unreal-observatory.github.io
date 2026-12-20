/* Shared 6-Era Unreal Audio Observatory Engine (Unreal, UT2003, UT2004, UT3, UT4)
 * Real Web Audio FFT Analyzer, Arena Reverb Convolver, Multi-Voice Announcer Kill-Streak Lab,
 * Na Pali Bestiary Soundscape Mode, Voice Codex + Taunt Duel & Polyphonic Weapon Foley Bench.
 */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const CFG = window.ERA_AUDIO_CONFIG || {};
  const ERA = CFG.era || 'unreal';
  const ACCENT = CFG.accent || '#7fe3c8';
  const MAP_ATLAS_BASE = `https://bustacell.github.io/map-atlas/${ERA}/#map=`;
  const BOT_BASE = `../../bots/${ERA}/`;

  /* ==================== WEB AUDIO DSP ENGINE ==================== */
  class EraAudioEngine {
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
        this.musicEl.src = track.audio;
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

  const audio = new EraAudioEngine();

  const state = {
    data: null,
    composer: 'ALL',
    trackQuery: '',
    annCat: 'all',
    annVoice: '',
    voicePack: 'all',
    voiceCat: 'all',
    voiceQuery: '',
    // Kill-streak state
    totalFrags: 0,
    multiChain: 0,
    bestSpree: 0,
    lastFragAt: 0,
    firstBloodDone: false,
    demoTimer: null,
    duelTimers: [],
  };

  function fmtTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return '0:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  function setNowPlaying(type, title, active = true) {
    const tEl = $('#nowPlayingType');
    const tiEl = $('#nowPlayingTitle');
    const dEl = $('#audioStatusDot');
    if (tEl) tEl.textContent = type;
    if (tiEl) tiEl.textContent = title;
    if (dEl) dEl.classList.toggle('live', active);
  }

  async function init() {
    try {
      const res = await fetch('data/sounds.json?v=1');
      state.data = await res.json();

      if (state.data.announcerVoices && state.data.announcerVoices.length) {
        state.annVoice = state.data.announcerVoices[0].id;
      }

      if ($('#statTracks')) $('#statTracks').textContent = state.data.stats.tracks;
      if ($('#statAnnouncer')) $('#statAnnouncer').textContent = state.data.stats.announcer;
      if ($('#statVoiceLines')) $('#statVoiceLines').textContent = state.data.stats.voiceLines;
      if ($('#statSfx')) $('#statSfx').textContent = state.data.stats.sfx;

      initDspDeck();
      initSoundtracks();
      if (state.data.mode === 'bestiary') {
        initBestiaryLab();
      } else {
        initAnnouncerLab();
      }
      initVoiceCodex();
      initFoleyBench();
      startFftLoop();

      // Deep-link #track=<id>
      const hm = /^#track=([a-z0-9_-]+)/i.exec(window.location.hash || '');
      if (hm) {
        const card = document.querySelector(`.track-card[data-track-id="${hm[1].toLowerCase()}"]`);
        if (card) {
          setTimeout(() => {
            card.scrollIntoView({ behavior: 'smooth', block: 'center' });
            card.style.outline = `2px solid ${ACCENT}`;
            card.style.outlineOffset = '2px';
          }, 140);
        }
      }
    } catch (err) {
      console.error(`Failed to init /sounds/${ERA}:`, err);
    }
  }

  /* ==================== DSP DECK ==================== */
  function initDspDeck() {
    $('#dspSpeedGroup')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-rate]');
      if (!btn) return;
      $$('.pill-btn', $('#dspSpeedGroup')).forEach((b) => b.classList.toggle('active', b === btn));
      const r = Number(btn.dataset.rate);
      audio.setRate(r);
      $('#fftRateTag').textContent = `SPEED ${r.toFixed(2)}×${r === 1.1 ? ' · HARDCORE' : ''}`;
    });

    $('#btnReverbToggle')?.addEventListener('click', (e) => {
      const next = !audio.reverb;
      audio.setReverb(next);
      e.currentTarget.classList.toggle('active', next);
      $('#fftReverbTag').textContent = next ? 'REVERB: ARENA HALL' : 'REVERB: DRY';
    });

    $('#masterVol')?.addEventListener('input', (e) => {
      audio.setVolume(Number(e.target.value));
    });

    $('#btnStopAll')?.addEventListener('click', () => {
      audio.stopMusic();
      clearInterval(state.demoTimer);
      state.duelTimers.forEach(clearTimeout);
      state.duelTimers = [];
      setNowPlaying('WEB AUDIO DSP · STANDBY', 'Playback stopped', false);
      syncTrackPlayUI();
      if ($('#miniPlayer')) $('#miniPlayer').hidden = true;
    });

    const playHeroTrack = () => {
      const t = state.data.tracks[0];
      if (t) toggleTrack(t);
    };
    $('#btnHeroPlayMain')?.addEventListener('click', playHeroTrack);
    $('#btnHeroPlayTop')?.addEventListener('click', playHeroTrack);
    $('#btnRandomTauntTop')?.addEventListener('click', () => playRandomVoiceLine());
  }

  /* ==================== 01 · SOUNDTRACK JUKEBOX ==================== */
  function initSoundtracks() {
    const composers = ['ALL', ...new Set(state.data.tracks.map((t) => t.composer))];
    const tabs = $('#composerTabs');
    tabs.innerHTML = composers
      .map((c) => {
        const count = c === 'ALL' ? state.data.tracks.length : state.data.tracks.filter((t) => t.composer === c).length;
        const short = c === 'ALL' ? 'All Composers' : c.split(' (')[0];
        return `<button class="scope-tab${c === 'ALL' ? ' active' : ''}" data-comp="${esc(c)}" type="button">${esc(short)} <span class="tab-n">${count}</span></button>`;
      })
      .join('');

    tabs.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-comp]');
      if (!btn) return;
      state.composer = btn.dataset.comp;
      $$('.scope-tab', tabs).forEach((b) => b.classList.toggle('active', b === btn));
      renderTracks();
    });

    const sInput = $('#trackSearch');
    const sClear = $('#trackSearchClear');
    sInput?.addEventListener('input', () => {
      state.trackQuery = sInput.value.trim().toLowerCase();
      if (sClear) sClear.hidden = !state.trackQuery;
      renderTracks();
    });
    sClear?.addEventListener('click', () => {
      sInput.value = '';
      state.trackQuery = '';
      sClear.hidden = true;
      renderTracks();
    });

    $('#btnShuffleTrack')?.addEventListener('click', () => {
      const list = getFilteredTracks();
      if (!list.length) return;
      const pick = list[Math.floor(Math.random() * list.length)];
      toggleTrack(pick);
      const card = document.querySelector(`.track-card[data-track-id="${pick.id}"]`);
      if (card) card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });

    audio.musicEl.addEventListener('timeupdate', updatePlaybackProgress);
    audio.musicEl.addEventListener('ended', playNextTrack);
    audio.musicEl.addEventListener('play', syncTrackPlayUI);
    audio.musicEl.addEventListener('pause', syncTrackPlayUI);

    $('#mpPlayPause')?.addEventListener('click', () => {
      if (audio.currentTrack) toggleTrack(audio.currentTrack);
    });
    $('#mpNext')?.addEventListener('click', playNextTrack);
    $('#mpStop')?.addEventListener('click', () => {
      audio.stopMusic();
      $('#miniPlayer').hidden = true;
      setNowPlaying('WEB AUDIO DSP · STANDBY', 'Playback stopped', false);
      syncTrackPlayUI();
    });
    $('#mpProgWrap')?.addEventListener('click', (e) => {
      if (!audio.currentTrack || !audio.musicEl.duration) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      audio.musicEl.currentTime = frac * audio.musicEl.duration;
    });

    renderTracks();
  }

  function getFilteredTracks() {
    return state.data.tracks.filter((t) => {
      if (state.composer !== 'ALL' && t.composer !== state.composer) return false;
      if (state.trackQuery) {
        const hay = `${t.title} ${t.file || ''} ${t.composer} ${t.genre} ${(t.maps || []).map((m) => m.name).join(' ')}`.toLowerCase();
        if (!hay.includes(state.trackQuery)) return false;
      }
      return true;
    });
  }

  function renderTracks() {
    const grid = $('#tracksGrid');
    const list = getFilteredTracks();
    if (!list.length) {
      grid.innerHTML = `<div class="empty-msg">No tracks match “${esc(state.trackQuery)}”.</div>`;
      return;
    }

    grid.innerHTML = list
      .map((t) => {
        const isThis = audio.currentTrack?.id === t.id;
        const isPlaying = isThis && !audio.musicEl.paused;
        const bars = (t.wave || []).map((h, i) => `<i data-bi="${i}" style="height:${Math.round(h * 100)}%"></i>`).join('');
        const mapsHtml = (t.maps && t.maps.length)
          ? t.maps.slice(0, 5).map((m) => `<a class="tc-map-chip" href="${MAP_ATLAS_BASE}${encodeURIComponent(m.id)}" title="Open ${esc(m.name)} in Map Atlas">${esc(m.name)} →</a>`).join('')
          : `<span class="tc-map-none">${esc(t.genre)}</span>`;
        const sharedTag = t.sharedFrom ? `<span class="tc-shared-badge" title="Shared identically with UT2003">UT2003+2K4</span>` : '';

        return `
          <article class="track-card${isThis ? ' active' : ''}${isPlaying ? ' playing' : ''}" data-track-id="${esc(t.id)}">
            <div class="tc-top">
              <button class="tc-play" data-play-track="${esc(t.id)}" type="button" aria-label="Play ${esc(t.title)}">
                ${isPlaying ? '❚❚' : '▶'}
              </button>
              <div class="tc-meta">
                <div class="tc-title-row">
                  <h3 class="tc-title">${esc(t.title)}</h3>
                  <span class="tc-umx">${esc(t.file || '')}</span>
                  ${sharedTag}
                </div>
                <div class="tc-sub">
                  <span>${esc(t.composer)}</span>
                  <span class="sep">·</span>
                  <span>${esc(t.genre)}</span>
                  ${t.origKB ? `<span class="sep">·</span><span>${t.origKB >= 1024 ? (t.origKB/1024).toFixed(1)+' MB' : t.origKB+' KB'} orig</span>` : ''}
                </div>
              </div>
              <div class="tc-dur" data-dur="${esc(t.id)}">${fmtTime(t.duration)}</div>
            </div>
            <div class="tc-wave" data-scrub-track="${esc(t.id)}" title="Click anywhere to seek">
              ${bars}
            </div>
            <div class="tc-maps">${mapsHtml}</div>
          </article>
        `;
      })
      .join('');

    grid.onclick = (e) => {
      const pBtn = e.target.closest('[data-play-track]');
      if (pBtn) {
        const tr = state.data.tracks.find((x) => x.id === pBtn.dataset.playTrack);
        if (tr) toggleTrack(tr);
        return;
      }
      const wave = e.target.closest('[data-scrub-track]');
      if (wave) {
        const tr = state.data.tracks.find((x) => x.id === wave.dataset.scrubTrack);
        if (!tr) return;
        const rect = wave.getBoundingClientRect();
        const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        if (audio.currentTrack?.id !== tr.id) {
          toggleTrack(tr);
          const onMeta = () => {
            if (audio.musicEl.duration) audio.musicEl.currentTime = frac * audio.musicEl.duration;
            audio.musicEl.removeEventListener('loadedmetadata', onMeta);
          };
          audio.musicEl.addEventListener('loadedmetadata', onMeta);
        } else if (audio.musicEl.duration) {
          audio.musicEl.currentTime = frac * audio.musicEl.duration;
          if (audio.musicEl.paused) audio.musicEl.play().catch(() => {});
        }
      }
    };
    updatePlaybackProgress();
  }

  function toggleTrack(track) {
    const playing = audio.playTrack(track);
    if (playing) {
      setNowPlaying(`OST · ${track.composer.toUpperCase()}`, `${track.title}`, true);
      $('#miniPlayer').hidden = false;
      $('#mpTitle').textContent = track.title;
      $('#mpSub').textContent = `${track.composer} · ${track.file || ''}`;
    } else {
      setNowPlaying('SOUNDTRACK · PAUSED', track.title, false);
    }
    syncTrackPlayUI();
  }

  function playNextTrack() {
    if (!state.data?.tracks?.length) return;
    const idx = state.data.tracks.findIndex((t) => t.id === audio.currentTrack?.id);
    const next = state.data.tracks[(idx + 1) % state.data.tracks.length];
    toggleTrack(next);
  }

  function syncTrackPlayUI() {
    const cur = audio.currentTrack;
    const playing = cur && !audio.musicEl.paused;
    $$('.track-card').forEach((card) => {
      const id = card.dataset.trackId;
      const isThis = cur && cur.id === id;
      card.classList.toggle('active', Boolean(isThis));
      card.classList.toggle('playing', Boolean(isThis && playing));
      const btn = card.querySelector('.tc-play');
      if (btn) btn.textContent = isThis && playing ? '❚❚' : '▶';
    });
    if ($('#mpPlayPause')) $('#mpPlayPause').textContent = playing ? '❚❚' : '▶';
  }

  function updatePlaybackProgress() {
    const cur = audio.currentTrack;
    if (!cur) return;
    const dur = audio.musicEl.duration || cur.duration || 1;
    const ct = audio.musicEl.currentTime || 0;
    const frac = Math.max(0, Math.min(1, ct / dur));
    if ($('#mpProgFill')) $('#mpProgFill').style.width = `${(frac * 100).toFixed(2)}%`;
    if ($('#mpTime')) $('#mpTime').textContent = `${fmtTime(ct)} / ${fmtTime(dur)}`;
    const card = document.querySelector(`.track-card[data-track-id="${cur.id}"]`);
    if (card) {
      const bars = card.querySelectorAll('.tc-wave i');
      const playedIdx = Math.floor(frac * bars.length);
      bars.forEach((b, i) => b.classList.toggle('played', i <= playedIdx));
      const dEl = card.querySelector('.tc-dur');
      if (dEl) dEl.textContent = `${fmtTime(ct)} / ${fmtTime(dur)}`;
    }
  }

  /* ==================== 02A · ANNOUNCER & KILL-STREAK LAB ==================== */
  function getAnnAudio(clip) {
    if (clip.voices && state.annVoice && clip.voices[state.annVoice]) {
      return clip.voices[state.annVoice];
    }
    return clip.audio;
  }

  function initAnnouncerLab() {
    // Render multi-voice switcher if era has multiple announcer voices (UT2003 / UT2004!)
    const vGroup = $('#annVoiceGroup');
    if (vGroup && state.data.announcerVoices && state.data.announcerVoices.length > 1) {
      vGroup.hidden = false;
      vGroup.innerHTML = state.data.announcerVoices
        .map((v, i) => `<button class="pill-btn${i === 0 ? ' active' : ''}" data-avoice="${esc(v.id)}" type="button">${esc(v.label)}</button>`)
        .join('');
      vGroup.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-avoice]');
        if (!btn) return;
        state.annVoice = btn.dataset.avoice;
        $$('.pill-btn', vGroup).forEach((b) => b.classList.toggle('active', b === btn));
        renderAnnouncerPads();
        const sample = state.data.announcer.find((a) => a.id === 'monsterkill' || a.id === 'doublekill');
        if (sample) triggerAnnouncerClip(sample);
      });
    }

    $('#annCatGroup')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-acat]');
      if (!btn) return;
      state.annCat = btn.dataset.acat;
      $$('.pill-btn', $('#annCatGroup')).forEach((b) => b.classList.toggle('active', b === btn));
      renderAnnouncerPads();
    });

    $('#btnScoreFrag')?.addEventListener('click', () => scoreFrag('shock'));
    $$('.weapon-trig').forEach((btn) => {
      btn.addEventListener('click', () => scoreFrag(btn.dataset.wfrag));
    });
    $('#btnResetStreak')?.addEventListener('click', resetStreak);
    $('#btnDemoRampage')?.addEventListener('click', runAutoRampage);

    window.addEventListener('keydown', (e) => {
      if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      if (e.code === 'Space') {
        const sec = $('#announcer');
        if (sec) {
          const r = sec.getBoundingClientRect();
          if (r.top < window.innerHeight * 0.85 && r.bottom > 80) {
            e.preventDefault();
            scoreFrag('shock');
          }
        }
      } else if (/^[1-9]$/.test(e.key)) {
        const clip = state.data.announcer.find((a) => a.hotkey === e.key);
        if (clip) triggerAnnouncerClip(clip);
      }
    });

    renderAnnouncerPads();
    requestAnimationFrame(tickStreakTimer);
  }

  function renderAnnouncerPads() {
    const grid = $('#annPads');
    if (!grid) return;
    const list = state.data.announcer.filter((a) => {
      if (state.annCat === 'all') return true;
      if (state.annCat === 'multi') return a.category === 'multi' || a.category === 'event';
      return a.category === state.annCat;
    });
    grid.innerHTML = list
      .map((a) => {
        const hasCurVoice = !a.voices || !state.annVoice || Boolean(a.voices[state.annVoice]);
        return `
          <button class="ann-pad ann-cat-${esc(a.category)}" data-ann-id="${esc(a.id)}" type="button" style="${hasCurVoice ? '' : 'opacity:0.55'}">
            <span class="ap-label">${esc(a.label)}</span>
            ${a.hotkey ? `<kbd class="ap-key">${esc(a.hotkey)}</kbd>` : `<span class="ap-cat">${esc(a.category)}</span>`}
          </button>`;
      })
      .join('');

    grid.onclick = (e) => {
      const pad = e.target.closest('[data-ann-id]');
      if (!pad) return;
      const clip = state.data.announcer.find((x) => x.id === pad.dataset.annId);
      if (clip) triggerAnnouncerClip(clip, pad);
    };
  }

  function triggerAnnouncerClip(clip, padEl = null) {
    const src = getAnnAudio(clip);
    if (!src) return;
    audio.playOneShot(src, 1.05).catch(() => {});
    const vLbl = (state.data.announcerVoices || []).find((v) => v.id === state.annVoice)?.label || '';
    setNowPlaying(`ANNOUNCER${vLbl ? ' · ' + vLbl.toUpperCase() : ''}`, clip.label, true);
    const el = padEl || document.querySelector(`.ann-pad[data-ann-id="${clip.id}"]`);
    if (el) {
      el.classList.remove('firing');
      void el.offsetWidth;
      el.classList.add('firing');
    }
    const callout = $('#streakCallout');
    if (callout) {
      callout.textContent = clip.label.toUpperCase();
      callout.classList.remove('pop');
      void callout.offsetWidth;
      callout.classList.add('pop');
    }
  }

  function findSfxByKind(kind) {
    const sfx = state.data.sfx || [];
    if (!sfx.length) return null;
    const map = {
      shock: ['shock-combo', 'shock-fire'],
      sniper: ['sniper-fire', 'sniper-2k4', 'lightning-fire'],
      flak: ['flak-fire', 'flak-alt'],
      redeemer: ['redeemer-nuke', 'redeemer-fire', 'ion-cannon', 'leviathan'],
    };
    for (const id of (map[kind] || [])) {
      const hit = sfx.find((x) => x.id === id);
      if (hit) return hit;
    }
    return sfx[0];
  }

  const BOTS_FEED = ['Malcolm', 'Xan', 'Loque', 'Gorge', 'Lauren', 'Reaper', 'Akasha', 'Brock', 'Garog', 'Bishop', 'Othello', 'Rylisa'];

  function scoreFrag(weapon = 'shock') {
    const now = performance.now();
    const mult = weapon === 'redeemer' ? 3 : 1;
    const within = state.lastFragAt && (now - state.lastFragAt) <= 4000;
    state.lastFragAt = now;

    const sfx = findSfxByKind(weapon);
    if (sfx) audio.playOneShot(sfx.audio, 0.85).catch(() => {});

    state.totalFrags += mult;
    state.multiChain = within ? state.multiChain + mult : mult;
    if (state.totalFrags > state.bestSpree) state.bestSpree = state.totalFrags;

    $('#streakTotal').textContent = state.totalFrags;
    $('#streakMulti').textContent = `${state.multiChain}×`;
    $('#streakBest').textContent = state.bestSpree;

    const byId = (id) => state.data.announcer.find((a) => a.id === id);
    let clip = null;
    if (!state.firstBloodDone) {
      state.firstBloodDone = true;
      clip = byId('firstblood');
    } else if (weapon === 'sniper' && state.multiChain === 1) {
      clip = byId('headshot');
    } else if (state.multiChain >= 7) {
      clip = byId('holyshit') || byId('monsterkill');
    } else if (state.multiChain === 6) {
      clip = byId('ludicrouskill') || byId('monsterkill');
    } else if (state.multiChain === 5) {
      clip = byId('monsterkill') || byId('ultrakill');
    } else if (state.multiChain === 4) {
      clip = byId('ultrakill') || byId('megakill');
    } else if (state.multiChain === 3) {
      clip = byId('megakill') || byId('multikill');
    } else if (state.multiChain === 2) {
      clip = byId('doublekill');
    } else if (state.totalFrags === 5) clip = byId('killingspree');
    else if (state.totalFrags === 10) clip = byId('rampage');
    else if (state.totalFrags === 15) clip = byId('dominating');
    else if (state.totalFrags === 20) clip = byId('unstoppable');
    else if (state.totalFrags === 25) clip = byId('godlike');
    else if (state.totalFrags >= 30 && state.totalFrags % 5 === 0) clip = byId('wickedsick') || byId('godlike');

    if (clip) {
      setTimeout(() => triggerAnnouncerClip(clip), 140);
      $('#streakSub').textContent = `${state.multiChain}× CHAIN · ${state.totalFrags} TOTAL FRAGS`;
    } else {
      $('#streakCallout').textContent = weapon === 'sniper' ? 'HEADSHOT!' : 'FRAG SCORED';
      $('#streakSub').textContent = 'KEEP FRAGGING WITHIN 4.0s FOR MULTI-KILL';
    }

    const victim = BOTS_FEED[Math.floor(Math.random() * BOTS_FEED.length)];
    const verbs = { shock: 'vaporized', sniper: 'sniped', flak: 'shredded', redeemer: 'nuked' };
    const feed = $('#killFeed');
    if (feed) {
      const row = document.createElement('div');
      row.className = 'kf-line';
      row.innerHTML = `<span class="kf-you">You</span> ${verbs[weapon] || 'fragged'} <strong>${victim}</strong>${clip ? ` <span class="kf-tag">${esc(clip.label)}</span>` : ''}`;
      feed.prepend(row);
      while (feed.children.length > 5) feed.lastChild.remove();
    }
  }

  function resetStreak() {
    clearInterval(state.demoTimer);
    state.totalFrags = 0;
    state.multiChain = 0;
    state.lastFragAt = 0;
    state.firstBloodDone = false;
    $('#streakTotal').textContent = '0';
    $('#streakMulti').textContent = '0×';
    $('#streakCallout').textContent = 'PREPARE TO FIGHT';
    $('#streakSub').textContent = 'PRESS SPACE OR CLICK A WEAPON BELOW TO SCORE';
    if ($('#killFeed')) $('#killFeed').innerHTML = '';
  }

  function runAutoRampage() {
    resetStreak();
    const seq = ['shock', 'flak', 'sniper', 'shock', 'flak', 'redeemer', 'shock'];
    let i = 0;
    scoreFrag(seq[i++]);
    state.demoTimer = setInterval(() => {
      if (i >= seq.length) {
        clearInterval(state.demoTimer);
        return;
      }
      scoreFrag(seq[i++]);
    }, 1050);
  }

  function tickStreakTimer() {
    const fill = $('#streakTimerFill');
    const lbl = $('#streakTimerVal');
    if (fill && lbl) {
      if (state.lastFragAt) {
        const rem = Math.max(0, 4000 - (performance.now() - state.lastFragAt));
        fill.style.width = `${(rem / 4000) * 100}%`;
        lbl.textContent = rem > 0 ? `${(rem / 1000).toFixed(1)}s` : 'EXPIRED';
        if (rem === 0 && state.multiChain > 0) {
          state.multiChain = 0;
          $('#streakMulti').textContent = '0×';
        }
      } else {
        fill.style.width = '0%';
        lbl.textContent = 'READY';
      }
    }
    requestAnimationFrame(tickStreakTimer);
  }

  /* ==================== 02B · NA PALI BESTIARY & AMBIENT LAB (UNREAL 1998) ==================== */
  function initBestiaryLab() {
    $('#annCatGroup')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-acat]');
      if (!btn) return;
      state.annCat = btn.dataset.acat;
      $$('.pill-btn', $('#annCatGroup')).forEach((b) => b.classList.toggle('active', b === btn));
      renderBestiaryPads();
    });

    $('#btnRandomEncounter')?.addEventListener('click', () => {
      const list = state.data.announcer;
      if (!list.length) return;
      const amb = list.filter((x) => x.category === 'ambient');
      const mons = list.filter((x) => x.category === 'monster');
      const pickA = amb[Math.floor(Math.random() * amb.length)] || list[0];
      const pickM = mons[Math.floor(Math.random() * mons.length)] || list[0];
      audio.playOneShot(pickA.audio, 0.85).catch(() => {});
      setTimeout(() => {
        audio.playOneShot(pickM.audio, 1.05).catch(() => {});
        setNowPlaying('NA PALI ENCOUNTER', `${pickA.label} + ${pickM.label}`, true);
      }, 650);
      if ($('#encounterReadout')) {
        $('#encounterReadout').innerHTML = `Triggered: <strong>${esc(pickA.label)}</strong> → <strong>${esc(pickM.label)}</strong>`;
      }
    });

    window.addEventListener('keydown', (e) => {
      if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      if (/^[1-9]$/.test(e.key)) {
        const clip = state.data.announcer.find((a) => a.hotkey === e.key);
        if (clip) {
          audio.playOneShot(clip.audio, 1.0).catch(() => {});
          setNowPlaying('NA PALI BESTIARY', clip.label, true);
        }
      }
    });

    renderBestiaryPads();
  }

  function renderBestiaryPads() {
    const grid = $('#bestiaryGrid');
    if (!grid) return;
    const list = state.data.announcer.filter((a) => state.annCat === 'all' || a.category === state.annCat);
    grid.innerHTML = list
      .map((a) => `
        <button class="ann-pad ann-cat-${esc(a.category)}" data-bid="${esc(a.id)}" type="button">
          <span class="ap-label">${esc(a.label)}</span>
          ${a.hotkey ? `<kbd class="ap-key">${esc(a.hotkey)}</kbd>` : `<span class="ap-cat">${esc(a.category)}</span>`}
        </button>
      `)
      .join('');
    grid.onclick = (e) => {
      const btn = e.target.closest('[data-bid]');
      if (!btn) return;
      const clip = state.data.announcer.find((x) => x.id === btn.dataset.bid);
      if (!clip) return;
      audio.playOneShot(clip.audio, 1.0).catch(() => {});
      setNowPlaying(`NA PALI · ${clip.category.toUpperCase()}`, clip.label, true);
      btn.classList.remove('firing');
      void btn.offsetWidth;
      btn.classList.add('firing');
    };
  }

  /* ==================== 03 · VOICE PACK CODEX & TAUNT DUEL ==================== */
  function initVoiceCodex() {
    const cardsEl = $('#vpCards');
    const packs = state.data.voicePacks || [];
    const totalLines = packs.reduce((acc, p) => acc + p.lines.length, 0);

    const allPorts = packs.slice(0, 3).map((p) => (p.portraits && p.portraits[0]) ? `<img src="${BOT_BASE}${p.portraits[0]}" alt="" loading="lazy">` : '').join('');

    cardsEl.innerHTML = `
      <button class="vp-card active" data-vp="all" type="button" style="--vp-accent:${ACCENT}">
        <div class="vp-portraits">${allPorts}</div>
        <div class="vp-info">
          <strong>All ${packs.length} Voice Packs</strong>
          <span>${totalLines} lines · Full Codex</span>
        </div>
      </button>
      ${packs.map((p) => `
        <button class="vp-card" data-vp="${esc(p.id)}" type="button" style="--vp-accent:${esc(p.accent || ACCENT)}">
          <div class="vp-portraits">
            ${(p.portraits || []).slice(0, 3).map((pt) => `<img src="${BOT_BASE}${pt}" alt="" loading="lazy">`).join('')}
          </div>
          <div class="vp-info">
            <strong>${esc(p.label)}</strong>
            <span>${p.lines.length} clips</span>
          </div>
        </button>
      `).join('')}
    `;

    cardsEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-vp]');
      if (!btn) return;
      state.voicePack = btn.dataset.vp;
      $$('.vp-card', cardsEl).forEach((b) => b.classList.toggle('active', b === btn));
      renderVoices();
    });

    $('#voiceCatGroup')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-vcat]');
      if (!btn) return;
      state.voiceCat = btn.dataset.vcat;
      $$('.pill-btn', $('#voiceCatGroup')).forEach((b) => b.classList.toggle('active', b === btn));
      renderVoices();
    });

    $('#voiceSearch')?.addEventListener('input', (e) => {
      state.voiceQuery = e.target.value.trim().toLowerCase();
      renderVoices();
    });

    $('#btnTauntDuel')?.addEventListener('click', runTauntDuel);

    renderVoices();
  }

  function getAllVoiceLines() {
    const out = [];
    for (const p of (state.data.voicePacks || [])) {
      for (const l of p.lines) {
        out.push({ ...l, packLabel: p.label, packAccent: p.accent || ACCENT });
      }
    }
    return out;
  }

  function renderVoices() {
    const grid = $('#voiceGrid');
    const all = getAllVoiceLines();
    const list = all.filter((l) => {
      if (state.voicePack !== 'all' && l.pack !== state.voicePack) return false;
      if (state.voiceCat !== 'all' && l.category !== state.voiceCat) return false;
      if (state.voiceQuery) {
        const hay = `${l.text} ${l.packLabel} ${l.wavName || ''}`.toLowerCase();
        if (!hay.includes(state.voiceQuery)) return false;
      }
      return true;
    });

    if ($('#voiceCount')) $('#voiceCount').textContent = `Showing ${list.length} of ${all.length} clips`;
    if (!list.length) {
      grid.innerHTML = `<div class="empty-msg">No voice lines match your filters.</div>`;
      return;
    }

    grid.innerHTML = list
      .map((l) => `
        <button class="voice-chip" data-vline="${esc(l.audio)}" data-vtext="${esc(l.text)}" data-vpack="${esc(l.packLabel)}" type="button" style="--vp-accent:${esc(l.packAccent)}">
          <span class="vc-top">
            <span class="vc-pack">${esc(l.packLabel.split(' (')[0])}</span>
            <span class="vc-cat">${esc(l.category)}</span>
          </span>
          <span class="vc-text">“${esc(l.text)}”</span>
        </button>
      `)
      .join('');

    grid.onclick = (e) => {
      const btn = e.target.closest('[data-vline]');
      if (!btn) return;
      audio.playOneShot(btn.dataset.vline, 1.0).catch(() => {});
      setNowPlaying(`VOICE · ${btn.dataset.vpack.toUpperCase()}`, `“${btn.dataset.vtext}”`, true);
      btn.classList.remove('firing');
      void btn.offsetWidth;
      btn.classList.add('firing');
    };
  }

  function playRandomVoiceLine() {
    const all = getAllVoiceLines();
    const taunts = all.filter((l) => l.category === 'taunt');
    const pool = taunts.length ? taunts : all;
    if (!pool.length) return;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    audio.playOneShot(pick.audio, 1.0).catch(() => {});
    setNowPlaying(`VOICE · ${pick.packLabel.toUpperCase()}`, `“${pick.text}”`, true);
  }

  function runTauntDuel() {
    state.duelTimers.forEach(clearTimeout);
    state.duelTimers = [];
    const packs = state.data.voicePacks || [];
    if (packs.length < 2) return;
    const p1 = packs[Math.floor(Math.random() * packs.length)];
    let p2 = packs[Math.floor(Math.random() * packs.length)];
    while (p2.id === p1.id) p2 = packs[Math.floor(Math.random() * packs.length)];

    const pickFrom = (p) => {
      const ts = p.lines.filter((l) => l.category === 'taunt');
      const pool = ts.length ? ts : p.lines;
      return pool[Math.floor(Math.random() * pool.length)];
    };
    const l1 = pickFrom(p1);
    const l2 = pickFrom(p2);
    const out = $('#duelReadout');
    out.innerHTML = `<strong style="color:${esc(p1.accent)}">${esc(p1.label.split(' (')[0])}:</strong> “${esc(l1.text)}”`;
    audio.playOneShot(l1.audio, 1.0).then((dur) => {
      setNowPlaying(`TAUNT DUEL · ${p1.label.split(' (')[0].toUpperCase()}`, `“${l1.text}”`, true);
      const t = setTimeout(() => {
        audio.playOneShot(l2.audio, 1.0).catch(() => {});
        setNowPlaying(`TAUNT DUEL · ${p2.label.split(' (')[0].toUpperCase()}`, `“${l2.text}”`, true);
        out.innerHTML = `<strong style="color:${esc(p1.accent)}">${esc(p1.label.split(' (')[0])}:</strong> “${esc(l1.text)}” &nbsp;⚡&nbsp; <strong style="color:${esc(p2.accent)}">${esc(p2.label.split(' (')[0])}:</strong> “${esc(l2.text)}”`;
      }, Math.max(700, (dur || 1.1) * 1000 + 200));
      state.duelTimers.push(t);
    }).catch(() => {});
  }

  /* ==================== 04 · WEAPON & VEHICLE FOLEY BENCH ==================== */
  function initFoleyBench() {
    const grid = $('#sfxGrid');
    if (!grid) return;
    grid.innerHTML = (state.data.sfx || [])
      .map((s) => `
        <button class="sfx-pad" data-sfx-audio="${esc(s.audio)}" data-sfx-lbl="${esc(s.label)}" type="button">
          <span class="sfx-grp">${esc(s.group)}</span>
          <strong class="sfx-lbl">${esc(s.label)}</strong>
          <span class="sfx-pkg">${esc(s.pkg || '')}</span>
        </button>
      `)
      .join('');

    grid.onclick = (e) => {
      const btn = e.target.closest('[data-sfx-audio]');
      if (!btn) return;
      audio.playOneShot(btn.dataset.sfxAudio, 0.95).catch(() => {});
      setNowPlaying('FOLEY SFX', btn.dataset.sfxLbl, true);
      btn.classList.remove('firing');
      void btn.offsetWidth;
      btn.classList.add('firing');
    };
  }

  /* ==================== LIVE FFT VISUALIZER ==================== */
  function startFftLoop() {
    const canvas = $('#fftCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const freqData = new Uint8Array(128);
    const waveData = new Uint8Array(128);
    let t = 0;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const r = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(r.width * dpr));
      canvas.height = Math.max(1, Math.floor(r.height * dpr));
    }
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

      // Draw 48 spectrum bars
      const bars = 48;
      const gap = Math.max(2, w * 0.004);
      const bw = (w - gap * (bars + 1)) / bars;
      for (let i = 0; i < bars; i++) {
        const val = active
          ? freqData[Math.floor((i / bars) * 90)] / 255
          : 0.06 + 0.045 * Math.sin(t + i * 0.25) * Math.sin(t * 0.5 + i * 0.1);
        const bh = Math.max(4, val * h * 0.72);
        const x = gap + i * (bw + gap);
        const y = h - bh - 12;
        const grad = ctx.createLinearGradient(0, y, 0, h);
        grad.addColorStop(0, ACCENT);
        grad.addColorStop(1, 'rgba(82, 211, 255, 0.22)');
        ctx.fillStyle = grad;
        ctx.fillRect(x, y, bw, bh);
      }

      // Draw oscilloscope line
      ctx.beginPath();
      ctx.lineWidth = Math.max(1.5, w / 420);
      ctx.strokeStyle = active ? 'rgba(255, 255, 255, 0.85)' : 'rgba(255, 255, 255, 0.22)';
      for (let i = 0; i < 128; i++) {
        const x = (i / 127) * w;
        const v = active ? (waveData[i] - 128) / 128 : Math.sin(t * 2 + i * 0.12) * 0.04;
        const y = h * 0.34 + v * h * 0.24;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      requestAnimationFrame(draw);
    }
    requestAnimationFrame(draw);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
