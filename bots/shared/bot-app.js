/* Unreal 6-Era Bot Studio & Brain Lab — Shared Interactive Era Application
 * Powers /bots/unreal/, /bots/ut2003/, /bots/ut2004/, /bots/ut3/, and /bots/ut4/
 * Driven declaratively by each era's data/bots.json, data/brain.json, and data/voices.json.
 */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const state = {
    era: document.body.dataset.era || 'ut2004',
    accent: document.body.dataset.accent || '#38b6ff',
    data: null,
    brain: null,
    voices: null,
    voicePackById: new Map(),
    voiceCursor: new Map(),
    voiceAudio: null,
    bots: [],
    byId: new Map(),
    selectedId: null,
    heroStage: null,
    studioStage: null,
    filterTeam: 'ALL',
    filterSub: 'ALL',
    searchQuery: '',
    vsA: null,
    vsB: null,
    sortKey: 'num',
    sortDir: 1,
    activeFsm: 0,
  };

  async function init() {
    try {
      const [botsRes, brainRes, voicesRes] = await Promise.all([
        fetch('data/bots.json'),
        fetch('data/brain.json').catch(() => null),
        fetch('data/voices.json').catch(() => null),
      ]);
      state.data = await botsRes.json();
      state.bots = state.data.bots || [];
      state.bots.forEach((b) => state.byId.set(b.id, b));
      if (brainRes && brainRes.ok) state.brain = await brainRes.json();
      if (voicesRes && voicesRes.ok) {
        state.voices = await voicesRes.json();
        (state.voices.packs || []).forEach((p) => state.voicePackById.set(p.id, p));
      }

      initHeroStage();
      initStudio();
      initBrainLab();
      initYearbook();
      initComparatorAndLedger();
      handleDeepLink();
      window.addEventListener('hashchange', handleDeepLink);
    } catch (err) {
      console.error('Failed to initialize bot era page:', err);
    }
  }

  /* ==================== HERO 3D STAGE ==================== */
  function initHeroStage() {
    const heroCanvas = $('#heroCanvas');
    if (!heroCanvas || !state.bots.length) return;
    state.heroStage = new window.UTBotStage(heroCanvas, {
      accent: state.accent,
      initialYaw: -0.42,
      initialPitch: 0.10,
      turntable: true,
      turntableSpeed: 0.36,
    });

    const featuredIds = (state.data.featuredIds && state.data.featuredIds.length)
      ? state.data.featuredIds.filter((id) => state.byId.has(id))
      : state.bots.slice(0, 5).map((b) => b.id);

    const pills = $('#heroSpecimens');
    if (pills) {
      pills.innerHTML = featuredIds.map((id, idx) => {
        const b = state.byId.get(id);
        return `<button class="spec-pill ${idx === 0 ? 'active' : ''}" data-hid="${esc(id)}" type="button">${esc(b.name)}</button>`;
      }).join('');
      pills.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-hid]');
        if (!btn) return;
        loadHeroBot(btn.dataset.hid);
      });
    }

    const hbBtn = $('#btnHeroHitbox');
    hbBtn?.addEventListener('click', () => {
      state.heroStage.showHitbox = !state.heroStage.showHitbox;
      hbBtn.classList.toggle('active', state.heroStage.showHitbox);
    });

    if (featuredIds[0]) loadHeroBot(featuredIds[0]);
  }

  function formatCollision(bot) {
    const c = bot.collision || state.data.defaultCollision || { r: 25, h: 88, hs: 0.65 };
    return `r=${c.r} uu · h=${c.h} uu · HS > ${Math.round((c.hs ?? 0.65) * 100)}%`;
  }

  async function loadHeroBot(id) {
    const bot = state.byId.get(id);
    if (!bot || !state.heroStage) return;
    $$('.spec-pill').forEach((p) => p.classList.toggle('active', p.dataset.hid === id));
    const nm = $('#heroBotName');
    const mt = $('#heroBotMeta');
    const hr = $('#heroHitboxReadout');
    if (nm) nm.textContent = bot.name;
    if (mt) mt.textContent = `${bot.species || bot.classification || bot.mesh} · ${bot.team}`;
    if (hr) hr.textContent = formatCollision(bot);
    await state.heroStage.loadBot(bot);
  }

  /* ==================== 3D STUDIO & DOSSIER ==================== */
  function initStudio() {
    const canvas = $('#studioCanvas');
    if (!canvas || !state.bots.length) return;

    state.studioStage = new window.UTBotStage(canvas, {
      accent: state.accent,
      initialYaw: -0.38,
      initialPitch: 0.08,
      turntable: true,
      turntableSpeed: 0.30,
      preserveDrawingBuffer: true,
      onCameraChange: ({ isFace, turntable }) => {
        $$('#camFocusGroup .pill-btn').forEach((b) => {
          b.classList.toggle('active', b.dataset.focus === (isFace ? 'face' : 'body'));
        });
        $('#btnTurntable')?.classList.toggle('active', turntable);
      },
      onSeqsReady: (seqs, activeId) => renderAnimPills(seqs, activeId),
    });

    // Populate Jump-To dropdown
    const sel = $('#studioBotSelect');
    if (sel) {
      sel.innerHTML = state.bots.map((b) =>
        `<option value="${esc(b.id)}">#${String(b.num).padStart(2, '0')} · ${esc(b.name)} (${esc(b.team)})</option>`
      ).join('');
      sel.addEventListener('change', () => selectStudioBot(sel.value, false));
    }

    const cycle = (delta) => {
      const idx = state.bots.findIndex((b) => b.id === state.selectedId);
      const next = (idx + delta + state.bots.length) % state.bots.length;
      selectStudioBot(state.bots[next].id, false);
    };
    const pickRandom = (scroll) => {
      const b = state.bots[Math.floor(Math.random() * state.bots.length)];
      selectStudioBot(b.id, scroll);
    };

    $('#btnPrevBot')?.addEventListener('click', () => cycle(-1));
    $('#btnNextBot')?.addEventListener('click', () => cycle(1));
    $('#btnRandomStudio')?.addEventListener('click', () => pickRandom(false));
    $('#btnRandomTop')?.addEventListener('click', () => pickRandom(true));

    // Shaders
    $('#shaderGroup')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-mode]');
      if (!btn) return;
      const mode = Number(btn.dataset.mode);
      $$('#shaderGroup .seg-btn').forEach((b) => b.classList.toggle('active', b === btn));
      state.studioStage.setMode(mode);
      const hbLeg = $('#hitboxLegend');
      if (hbLeg) hbLeg.hidden = !(mode === 3 || state.studioStage.showHitbox);
    });

    // Float tools
    $('#btnTurntable')?.addEventListener('click', (e) => {
      state.studioStage.turntable = !state.studioStage.turntable;
      e.currentTarget.classList.toggle('active', state.studioStage.turntable);
    });
    $('#btnHitboxOverlay')?.addEventListener('click', (e) => {
      state.studioStage.showHitbox = !state.studioStage.showHitbox;
      e.currentTarget.classList.toggle('active', state.studioStage.showHitbox);
      const hbLeg = $('#hitboxLegend');
      if (hbLeg) hbLeg.hidden = !(state.studioStage.showHitbox || state.studioStage.mode === 3);
    });
    $('#btnResetOrbit')?.addEventListener('click', () => state.studioStage.resetCamera(true));
    $('#btnSnapshotStudio')?.addEventListener('click', () => {
      const bot = state.byId.get(state.selectedId);
      const url = state.studioStage.snapshotDataUrl();
      const a = document.createElement('a');
      a.href = url;
      a.download = `${state.era}-${bot ? bot.id : 'bot'}-3d.png`;
      a.click();
    });

    // Animation play/pause, speed, camera framing, team tints
    $('#btnAnimPlay')?.addEventListener('click', (e) => {
      state.studioStage.playing = !state.studioStage.playing;
      e.currentTarget.textContent = state.studioStage.playing ? '❚❚ Pause' : '▶ Play';
    });
    $('#animSpeedGroup')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-speed]');
      if (!btn) return;
      $$('#animSpeedGroup .pill-btn').forEach((b) => b.classList.toggle('active', b === btn));
      state.studioStage.speed = Number(btn.dataset.speed);
    });
    $('#camFocusGroup')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-focus]');
      if (!btn) return;
      $$('#camFocusGroup .pill-btn').forEach((b) => b.classList.toggle('active', b === btn));
      if (btn.dataset.focus === 'face') state.studioStage.focusFace(true);
      else state.studioStage.resetCamera(true);
    });
    $('#teamTintGroup')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-team]');
      if (!btn) return;
      $$('#teamTintGroup .swatch-btn').forEach((b) => b.classList.toggle('active', b === btn));
      state.studioStage.setTeam(btn.dataset.team);
    });

    // Voice buttons
    $('#btnPlayTaunt')?.addEventListener('click', () => playCurrentVoice(false));
    $('#btnNextTaunt')?.addEventListener('click', () => playCurrentVoice(true));
    $('#voiceChips')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-vidx]');
      if (!btn) return;
      playCurrentVoice(false, Number(btn.dataset.vidx));
    });

    // Compare button
    $('#btnSendToVs')?.addEventListener('click', () => {
      if (!state.selectedId) return;
      state.vsA = state.selectedId;
      const selA = $('#vsSelectA');
      if (selA) selA.value = state.vsA;
      renderComparator();
      $('#versus')?.scrollIntoView({ behavior: 'smooth' });
    });

    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      if (e.target.matches('input, textarea, select')) return;
      if (e.key === 'ArrowRight') cycle(1);
      else if (e.key === 'ArrowLeft') cycle(-1);
      else if (e.key.toLowerCase() === 'r') state.studioStage.resetCamera(true);
      else if (e.key.toLowerCase() === 'f') state.studioStage.focusFace(true);
    });

    const initHash = (window.location.hash || '').replace(/^#/, '').match(/^bot=([^&]+)/i);
    const initId = initHash ? decodeURIComponent(initHash[1]) : null;
    if (initId && state.byId.has(initId)) {
      selectStudioBot(initId, true);
    } else {
      selectStudioBot(state.bots[0].id, false);
    }
  }

  function renderAnimPills(seqs, activeId) {
    const wrap = $('#animPills');
    if (!wrap) return;
    wrap.innerHTML = (seqs || []).map((s) =>
      `<button class="anim-pill ${s.id === activeId ? 'active' : ''}" data-anim="${esc(s.id)}" type="button">${esc(s.label || s.id)}</button>`
    ).join('');
    wrap.onclick = (e) => {
      const btn = e.target.closest('[data-anim]');
      if (!btn) return;
      $$('.anim-pill', wrap).forEach((b) => b.classList.toggle('active', b === btn));
      state.studioStage.setAnimation(btn.dataset.anim);
      state.studioStage.playing = true;
      const playBtn = $('#btnAnimPlay');
      if (playBtn) playBtn.textContent = '❚❚ Pause';
    };
  }

  function getVoiceLines(bot) {
    if (!bot) return [];
    const pid = bot.voicePackId || '';
    const pack = state.voicePackById.get(pid);
    return (pack && pack.lines) ? pack.lines : [];
  }

  function playCurrentVoice(advance = false, explicitIdx = null) {
    const bot = state.byId.get(state.selectedId);
    const lines = getVoiceLines(bot);
    if (!lines.length) return;
    const pid = bot.voicePackId;
    let idx = state.voiceCursor.get(pid) || 0;
    if (explicitIdx !== null) idx = explicitIdx % lines.length;
    else if (advance) idx = (idx + 1) % lines.length;
    state.voiceCursor.set(pid, idx);
    const line = lines[idx];

    const txt = $('#dosTauntText');
    if (txt) txt.textContent = `“${line.text}”`;
    $$('#voiceChips .voice-chip').forEach((c, i) => c.classList.toggle('active', i === idx));

    if (state.voiceAudio) {
      state.voiceAudio.pause();
      state.voiceAudio = null;
    }
    const audio = new Audio(line.audio);
    state.voiceAudio = audio;
    const btn = $('#btnPlayTaunt');
    if (btn) {
      btn.classList.add('is-playing');
      btn.textContent = '🔊 Playing…';
      audio.onended = audio.onerror = () => {
        btn.classList.remove('is-playing');
        btn.textContent = '▶ Play Voice';
      };
    }
    audio.play().catch(() => {
      if (btn) {
        btn.classList.remove('is-playing');
        btn.textContent = '▶ Play Voice';
      }
    });
  }

  async function selectStudioBot(id, scrollToStudio = false) {
    const bot = state.byId.get(id);
    if (!bot) return;
    state.selectedId = id;

    const sel = $('#studioBotSelect');
    if (sel) sel.value = id;

    $('#studioNum').textContent = `#${String(bot.num).padStart(2, '0')}`;
    $('#studioName').textContent = bot.name;
    $('#studioSub').textContent = `${bot.team} · ${bot.classification || bot.species || ''} · ${bot.meshLabel || bot.mesh}`;

    const tp = $('#dosTeamPill');
    const col = bot.accent || state.accent;
    tp.textContent = bot.team;
    tp.style.color = col;
    tp.style.borderColor = `${col}66`;
    tp.style.background = `${col}1f`;
    $('#dosName').textContent = bot.name;

    const al = $('#dosAlias');
    if (bot.subtitle) {
      al.textContent = bot.subtitle;
      al.hidden = false;
    } else {
      al.hidden = true;
    }

    // Voice & Taunts
    const lines = getVoiceLines(bot);
    $('#dosVoice').textContent = bot.voicePack || 'Default';
    const curIdx = (state.voiceCursor.get(bot.voicePackId) || 0) % Math.max(1, lines.length);
    const curLine = lines[curIdx];
    $('#dosTauntText').textContent = `“${curLine ? curLine.text : (bot.taunt || 'Ready for combat.')}”`;
    const playBtn = $('#btnPlayTaunt');
    const nextBtn = $('#btnNextTaunt');
    if (playBtn) playBtn.disabled = !lines.length;
    if (nextBtn) nextBtn.disabled = lines.length < 2;
    const chips = $('#voiceChips');
    if (chips) {
      if (lines.length > 1) {
        chips.hidden = false;
        chips.innerHTML = lines.slice(0, 5).map((l, i) =>
          `<button class="voice-chip ${i === curIdx ? 'active' : ''}" data-vidx="${i}" type="button">♪ ${esc(l.label || l.text.slice(0, 22))}</button>`
        ).join('');
      } else {
        chips.hidden = true;
        chips.innerHTML = '';
      }
    }

    $('#dosBio').textContent = bot.bio || 'Official archive entry.';

    // Spec cards
    const specs = bot.specs || [
      ['FACTION', bot.team],
      ['SPECIES / CLASS', bot.species || bot.classification || '—'],
      ['FAV WEAPON', bot.ai?.favWeapon || 'Adaptive'],
      ['3D MESH', bot.meshLabel || bot.mesh || '—'],
    ];
    $('#dosSpecs').innerHTML = specs.map(([k, v]) =>
      `<div class="dos-spec"><span>${esc(k)}</span><strong>${esc(v)}</strong></div>`
    ).join('');

    // Collision legend update
    const hbLeg = $('#hitboxLegend');
    if (hbLeg) {
      const c = bot.collision || state.data.defaultCollision || { r: 25, h: 88, hs: 0.65 };
      hbLeg.innerHTML = `
        <span><i class="hl-cyan"></i> Collision Cylinder (r=${c.r} uu, h=${c.h} uu)</span>
        <span><i class="hl-rose"></i> Headshot Zone (&gt;${Math.round((c.hs ?? 0.65) * 100)}% height)</span>
        <span><i class="hl-gold"></i> Eye-Height Gaze Vector</span>
      `;
    }

    // Radar
    const rw = $('#dosRadarWrap');
    const axes = state.data.radarAxes || ['Accuracy', 'Aggression', 'Strafe', 'Tactics', 'Reaction'];
    if (bot.radar && bot.radar.length) {
      $('#dosAiSrc').textContent = bot.ai?.source || state.data.aiSourceLabel || 'Engine Profile';
      rw.innerHTML = `
        ${renderRadarSvg([{ values: bot.radar, color: col, fill: `${col}33` }], axes)}
        <div class="radar-pills">
          ${(bot.pills || []).map(([k, v]) => `<span class="rpill">${esc(k)}: <b>${esc(v)}</b></span>`).join('')}
        </div>
      `;
    } else {
      $('#dosAiSrc').textContent = 'Default Profile';
      rw.innerHTML = `<div class="radar-empty"><strong>Adaptive Profile</strong><span>Scales dynamically with match skill level.</span></div>`;
    }

    // Highlight Yearbook card
    $$('.yb-card').forEach((c) => c.classList.toggle('is-selected', c.dataset.bid === id));
    if (scrollToStudio) $('#studio')?.scrollIntoView({ behavior: 'smooth' });

    // Load 3D
    const loader = $('#studioLoading');
    if (loader) loader.hidden = false;
    await state.studioStage.loadBot(bot);
    if (loader) loader.hidden = true;
  }

  function renderRadarSvg(seriesList, axes) {
    const labels = axes || ['Accuracy', 'Aggression', 'Strafe', 'Tactics', 'Reaction'];
    const cx = 130, cy = 112, R = 76;
    const n = labels.length;
    const pt = (i, frac) => {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / n;
      return [cx + Math.cos(a) * R * frac, cy + Math.sin(a) * R * frac];
    };
    const rings = [0.25, 0.5, 0.75, 1.0].map((r) => {
      const d = labels.map((_, i) => pt(i, r).map((v) => v.toFixed(1)).join(',')).join(' ');
      return `<polygon points="${d}" fill="none" stroke="rgba(255,255,255,0.10)" stroke-width="1"/>`;
    }).join('');
    const spokes = labels.map((lbl, i) => {
      const [x, y] = pt(i, 1);
      const [lx, ly] = pt(i, 1.24);
      return `
        <line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="rgba(255,255,255,0.10)" stroke-width="1"/>
        <text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" fill="rgba(220,232,250,0.82)" font-size="9.5" font-family="JetBrains Mono, monospace" text-anchor="middle" dominant-baseline="middle">${esc(lbl)}</text>
      `;
    }).join('');
    const polys = seriesList.map((s) => {
      const vals = s.values.map((v) => Math.max(0.06, Math.min(1, Number(v) || 0)));
      const d = vals.map((v, i) => pt(i, v).map((n2) => n2.toFixed(1)).join(',')).join(' ');
      const dots = vals.map((v, i) => {
        const [x, y] = pt(i, v);
        return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.2" fill="${s.color}"/>`;
      }).join('');
      return `<polygon points="${d}" fill="${s.fill}" stroke="${s.color}" stroke-width="2"/>${dots}`;
    }).join('');
    return `<svg class="radar-svg" viewBox="0 0 260 228" aria-label="AI personality radar chart">${rings}${spokes}${polys}</svg>`;
  }

  /* ==================== PER-ERA AI BRAIN LAB ==================== */
  function initBrainLab() {
    const b = state.brain;
    if (!b) return;
    const grid = $('#brainLabGrid');
    if (grid && Array.isArray(b.labs)) {
      grid.innerHTML = b.labs.map((lab, li) => `
        <article class="lab-card" data-lab-idx="${li}">
          <div class="lab-card-head">
            <span class="lab-tag">${esc(lab.tag)}</span>
            <h3>${esc(lab.title)}</h3>
            <p>${lab.desc}</p>
          </div>
          <div class="formula-box"><code>${esc(lab.formula)}</code></div>
          <div class="lab-sliders">
            ${(lab.sliders || []).map((sl, si) => `
              <div class="slider-row">
                <label for="lab_${li}_${si}">${esc(sl.label)}</label>
                <span class="slider-readout" id="labVal_${li}_${si}">${esc(sl.value)}${esc(sl.unit || '')}</span>
                <input type="range" id="lab_${li}_${si}" data-li="${li}" data-si="${si}"
                  min="${sl.min}" max="${sl.max}" step="${sl.step}" value="${sl.value}">
              </div>
            `).join('')}
          </div>
          <div class="nerve-verdict" id="labVerdict_${li}">
            <div class="nv-pill" id="labPill_${li}">READY</div>
            <div class="nv-detail" id="labDetail_${li}"></div>
          </div>
          <div class="lab-metric-bar" id="labMetrics_${li}"></div>
        </article>
      `).join('');

      b.labs.forEach((lab, li) => {
        const update = () => evalBrainLab(lab, li);
        (lab.sliders || []).forEach((_, si) => {
          $(`#lab_${li}_${si}`)?.addEventListener('input', update);
        });
        update();
      });
    }

    // FSM Explorer
    const nodes = $('#fsmNodes');
    const detail = $('#fsmDetail');
    if (nodes && detail && Array.isArray(b.fsm) && b.fsm.length) {
      const renderFsm = (idx) => {
        state.activeFsm = idx;
        nodes.innerHTML = b.fsm.map((st, i) => `
          <button class="fsm-node ${i === idx ? 'active' : ''}" data-fi="${i}" type="button">
            <div class="fn-top">
              <span class="fn-name">${esc(st.id)}</span>
              <span class="fn-pct">${esc(st.badge || st.tag.split('·')[0].trim())}</span>
            </div>
            <span class="fn-tag">${esc(st.tag)}</span>
          </button>
        `).join('');
        const st = b.fsm[idx];
        detail.innerHTML = `
          <div class="fd-kicker">${esc(st.tag)}</div>
          <h4 class="fd-title">${esc(st.id)}</h4>
          <p class="fd-desc">${esc(st.desc)}</p>
          <div class="fd-grid">
            <div class="fd-box"><span>ENGINE TRIGGER</span><p>${esc(st.trigger)}</p></div>
            <div class="fd-box"><span>BEHAVIOR</span><p>${esc(st.behavior)}</p></div>
            <div class="fd-box"><span>TACTICAL COUNTER</span><p>${esc(st.counter)}</p></div>
          </div>
        `;
      };
      nodes.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-fi]');
        if (!btn) return;
        renderFsm(Number(btn.dataset.fi));
      });
      renderFsm(0);
    }
  }

  function evalBrainLab(lab, li) {
    const vals = {};
    (lab.sliders || []).forEach((sl, si) => {
      const v = Number($(`#lab_${li}_${si}`)?.value ?? sl.value);
      vals[sl.key] = v;
      const ro = $(`#labVal_${li}_${si}`);
      if (ro) ro.textContent = `${Number.isInteger(sl.step) ? v : v.toFixed(sl.decimals ?? 2)}${sl.unit || ''}`;
    });

    const pill = $(`#labPill_${li}`);
    const det = $(`#labDetail_${li}`);
    const met = $(`#labMetrics_${li}`);
    const k = lab.kind;

    let pillText = '', detailText = '', isAlert = false, bars = [];

    if (k === 'unreal-attitude') {
      // Unreal 1998 ScriptedPawn Attitude & Engagement
      const dist = vals.dist, sight = vals.sight, aggr = vals.aggr, hp = vals.hp;
      const sees = dist <= sight;
      const fearThreshold = 0.28 - aggr * 0.22;
      const hpFrac = hp / 100;
      const retreats = sees && hpFrac < fearThreshold;
      const aggroScore = Math.max(0, Math.min(100, Math.round((aggr * 0.65 + hpFrac * 0.35) * 100)));
      if (!sees) {
        pillText = 'STATE: WANDERING / WAITING';
        detailText = `Distance ${dist} uu > SightRadius ${sight} uu — Pawn unaware unless HearNoise() triggers.`;
      } else if (retreats) {
        pillText = 'ATTITUDE: FEAR → RETREATING';
        detailText = `Health ${hp}% dropped below courage floor ${Math.round(fearThreshold * 100)}% (Aggressiveness ${aggr.toFixed(2)}).`;
        isAlert = true;
      } else {
        pillText = 'ATTITUDE: HATE → ATTACKING';
        detailText = `Target acquired inside ${sight} uu SightRadius — commits to TacticalMove / RangedAttack.`;
      }
      bars = [
        ['Sight Coverage', Math.min(100, Math.round((sight / Math.max(1, dist)) * 65)), sees ? 'IN LOS' : 'OUT OF RANGE'],
        ['Combat Commitment', aggroScore, `${aggroScore}%`],
      ];
    } else if (k === 'unreal-fire') {
      const skill = vals.skill, tba = vals.tba, lead = vals.lead;
      const effectiveDelay = Math.max(0.15, tba * (1.25 - skill * 0.25));
      const dpsRate = Math.min(100, Math.round((1.4 / effectiveDelay) * 45));
      const leadPct = Math.round(Math.min(1, lead * (0.45 + skill * 0.18)) * 100);
      pillText = skill >= 2.5 ? 'UNREAL SKILL · LETHAL CADENCE' : `CADENCE: ${effectiveDelay.toFixed(2)}s / BURST`;
      detailText = `Effective TimeBetweenAttacks ≈ ${effectiveDelay.toFixed(2)}s · Projectile Lead Accuracy ≈ ${leadPct}%.`;
      isAlert = skill >= 2.5;
      bars = [
        ['Attack Cadence Intensity', dpsRate, `${effectiveDelay.toFixed(2)}s`],
        ['Projectile Lead Prediction', leadPct, `${leadPct}%`],
      ];
    } else if (k === 'ue2-dodge') {
      // UT2003 / UT2004 Bot.uc Dodge & Adrenaline
      const skill = vals.skill, strafe = vals.strafe, jump = vals.jump;
      const dodgeChance = Math.max(0, Math.min(1, (skill * 0.11 + strafe * 0.35 + jump * 0.2)));
      const doubleJump = skill >= 3.0 && (strafe + jump > 0.3);
      const comboReady = skill >= 2.0;
      pillText = doubleJump ? 'DOUBLE-JUMP & WALL-DODGE ACTIVE' : (dodgeChance > 0.45 ? 'ACTIVE EVASIVE DODGING' : 'BASIC STRAFE FOOTWORK');
      detailText = `Dodge-projectile trigger ≈ ${Math.round(dodgeChance * 100)}% · Adrenaline Combos: ${comboReady ? 'Enabled (Speed/Booster/Berserk)' : 'Skill too low'}.`;
      isAlert = dodgeChance > 0.72;
      bars = [
        ['Projectile Dodge Roll', Math.round(dodgeChance * 100), `${Math.round(dodgeChance * 100)}%`],
        ['Strafe / Air-Control Rating', Math.round(Math.min(1, (strafe + 1) / 2 * 0.65 + skill / 7 * 0.35) * 100), `Skill ${skill.toFixed(1)}`],
      ];
    } else if (k === 'ue2-aim') {
      const skill = vals.skill, acc = vals.acc, react = vals.react;
      const spreadDeg = Math.max(0.4, (7 - skill) * 1.15 - acc * 2.2);
      const reactMs = Math.max(80, Math.round(420 - skill * 42 - react * 95));
      pillText = spreadDeg < 2.0 ? 'GODLIKE TRACKING LOCK' : `AIM SPREAD: ±${spreadDeg.toFixed(1)}°`;
      detailText = `Reaction window ≈ ${reactMs} ms · Effective hitscan cone ±${spreadDeg.toFixed(1)}° (UPL Accuracy ${acc >= 0 ? '+' : ''}${acc.toFixed(2)}).`;
      isAlert = spreadDeg < 2.0;
      bars = [
        ['Tracking Precision', Math.round(Math.max(5, Math.min(100, (1 - spreadDeg / 10) * 100))), `±${spreadDeg.toFixed(1)}°`],
        ['Target Acquisition Speed', Math.round(Math.max(10, Math.min(100, (1 - reactMs / 550) * 100))), `${reactMs} ms`],
      ];
    } else if (k === 'ut3-warfare') {
      const skill = vals.skill, tactics = vals.tactics, dist = vals.dist;
      const useHover = dist >= 1600;
      const orbPriority = Math.min(100, Math.round((0.45 + tactics * 0.25 + skill * 0.05) * 100));
      pillText = useHover ? 'MOUNT HOVERBOARD → NODE RUSH' : 'ON-FOOT TACTICAL ENGAGEMENT';
      detailText = `At ${dist} uu to Prime Node, UTBot ${useHover ? 'mounts Hoverboard (unless under heavy fire)' : 'advances on foot with weapon ready'} · Squad Objective Score ${orbPriority}%.`;
      isAlert = orbPriority >= 85;
      bars = [
        ['Objective / Orb Priority', orbPriority, `${orbPriority}%`],
        ['Hoverboard Deploy Trigger', Math.min(100, Math.round((dist / 2400) * 100)), useHover ? 'DEPLOY' : 'FOOT'],
      ];
    } else if (k === 'ut4-aim') {
      const skill = vals.skill, acc = vals.acc, speed = vals.speed;
      const trackTime = Math.max(0.06, 0.52 - skill * 0.062);
      const errorDeg = Math.max(0.5, (7 - skill) * 1.25 - acc * 2.4 + (speed / 1000) * 1.8);
      pillText = errorDeg < 2.2 ? 'ELITE C++ TRACKING' : `AIM ERROR CONE: ±${errorDeg.toFixed(1)}°`;
      detailText = `UTBot::AdjustAim() lag ≈ ${Math.round(trackTime * 1000)} ms against ${speed} uu/s target velocity.`;
      isAlert = errorDeg < 2.2;
      bars = [
        ['Hit Probability Index', Math.round(Math.max(8, Math.min(100, (1 - errorDeg / 11) * 100))), `±${errorDeg.toFixed(1)}°`],
        ['Tracking Reaction', Math.round(Math.max(10, Math.min(100, (1 - trackTime / 0.6) * 100))), `${Math.round(trackTime * 1000)} ms`],
      ];
    } else {
      // Generic weighted formula evaluator
      const skill = vals.skill ?? 4;
      const pct = Math.max(5, Math.min(100, Math.round((skill / 7) * 100)));
      pillText = `SCORE: ${pct}%`;
      detailText = `Evaluated at Skill ${skill}.`;
      bars = [['Engine Rating', pct, `${pct}%`]];
    }

    if (pill) {
      pill.textContent = pillText;
      pill.classList.toggle('is-fear', isAlert);
    }
    if (det) det.textContent = detailText;
    if (met) {
      met.innerHTML = bars.map(([lbl, pct, val]) => `
        <div class="lab-metric-row"><span>${esc(lbl)}</span><strong>${esc(val)}</strong></div>
        <div class="lab-metric-track"><div class="lab-metric-fill" style="width:${Math.max(2, Math.min(100, pct))}%"></div></div>
      `).join('');
    }
  }

  /* ==================== YEARBOOK GALLERY ==================== */
  function initYearbook() {
    const teamTabs = $('#teamFilterTabs');
    const subPills = $('#subFilterPills');
    const teams = Object.entries(state.data.teams || {});

    if (teamTabs) {
      teamTabs.innerHTML = [
        `<button class="scope-tab active" data-team="ALL" type="button">All (${state.bots.length})</button>`,
        ...teams.map(([name, info]) =>
          `<button class="scope-tab" data-team="${esc(name)}" type="button">${esc(name)} (${info.count})</button>`
        ),
      ].join('');
      teamTabs.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-team]');
        if (!btn) return;
        state.filterTeam = btn.dataset.team;
        $$('.scope-tab', teamTabs).forEach((b) => b.classList.toggle('active', b === btn));
        renderYearbook();
      });
    }

    if (subPills && Array.isArray(state.data.subFilters) && state.data.subFilters.length) {
      subPills.innerHTML = [
        `<button class="qpill active" data-sub="ALL" type="button">All Types</button>`,
        ...state.data.subFilters.map((f) =>
          `<button class="qpill" data-sub="${esc(f.id)}" type="button">${esc(f.label)} (${f.count})</button>`
        ),
      ].join('');
      subPills.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-sub]');
        if (!btn) return;
        state.filterSub = btn.dataset.sub;
        $$('.qpill', subPills).forEach((b) => b.classList.toggle('active', b === btn));
        renderYearbook();
      });
    }

    const inp = $('#ybSearch');
    const clr = $('#ybSearchClear');
    inp?.addEventListener('input', () => {
      state.searchQuery = inp.value.trim().toLowerCase();
      if (clr) clr.hidden = !state.searchQuery;
      renderYearbook();
    });
    clr?.addEventListener('click', () => {
      if (inp) inp.value = '';
      state.searchQuery = '';
      clr.hidden = true;
      renderYearbook();
    });

    $('#yearbookGrid')?.addEventListener('click', (e) => {
      const vsBtn = e.target.closest('[data-vs-id]');
      if (vsBtn) {
        e.stopPropagation();
        state.vsB = vsBtn.dataset.vsId;
        const selB = $('#vsSelectB');
        if (selB) selB.value = state.vsB;
        renderComparator();
        $('#versus')?.scrollIntoView({ behavior: 'smooth' });
        return;
      }
      const card = e.target.closest('.yb-card');
      if (card) selectStudioBot(card.dataset.bid, true);
    });

    renderYearbook();
  }

  function renderYearbook() {
    const q = state.searchQuery;
    const filtered = state.bots.filter((b) => {
      if (state.filterTeam !== 'ALL' && b.team !== state.filterTeam) return false;
      if (state.filterSub !== 'ALL' && b.subFilter !== state.filterSub) return false;
      if (q) {
        const hay = `${b.name} ${b.team} ${b.species || ''} ${b.classification || ''} ${b.bio || ''} ${b.ai?.favWeapon || ''} ${b.voicePack || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const cnt = $('#ybCount');
    if (cnt) cnt.textContent = `Showing ${filtered.length} of ${state.bots.length}`;

    const grid = $('#yearbookGrid');
    if (!grid) return;
    grid.innerHTML = filtered.map((b) => `
      <article class="yb-card ${b.id === state.selectedId ? 'is-selected' : ''}" data-bid="${esc(b.id)}" style="--card-accent:${esc(b.accent || state.accent)}">
        <div class="yb-img-wrap">
          <img src="${esc(b.portraitImg)}" alt="${esc(b.name)}" loading="lazy">
          <span class="yb-num">#${String(b.num).padStart(2, '0')}</span>
          ${b.kindTag ? `<span class="yb-ai-dot" title="${esc(b.kindTag)}">${esc(b.kindTag)}</span>` : ''}
          <button class="yb-vs-btn" data-vs-id="${esc(b.id)}" type="button" title="Load into Versus Comparator">VS</button>
        </div>
        <div class="yb-body">
          <div class="yb-name">${esc(b.name)}</div>
          <div class="yb-meta">
            <span class="yb-team" style="color:${esc(b.accent || state.accent)}">${esc(b.team)}</span>
            <span class="yb-mesh">${esc(b.species || b.classification || b.meshLabel || '')}</span>
          </div>
        </div>
      </article>
    `).join('');
  }

  /* ==================== COMPARATOR & LEDGER ==================== */
  function initComparatorAndLedger() {
    if (state.bots.length < 2) return;
    const defaultA = (state.data.defaultVs && state.byId.has(state.data.defaultVs[0])) ? state.data.defaultVs[0] : state.bots[0].id;
    const defaultB = (state.data.defaultVs && state.byId.has(state.data.defaultVs[1])) ? state.data.defaultVs[1] : state.bots[1].id;
    state.vsA = defaultA;
    state.vsB = defaultB;

    const optsHtml = state.bots.map((b) => `<option value="${esc(b.id)}">${esc(b.name)} (${esc(b.team)})</option>`).join('');
    const selA = $('#vsSelectA');
    const selB = $('#vsSelectB');
    if (selA && selB) {
      selA.innerHTML = optsHtml;
      selB.innerHTML = optsHtml;
      selA.value = state.vsA;
      selB.value = state.vsB;
      selA.addEventListener('change', () => { state.vsA = selA.value; renderComparator(); });
      selB.addEventListener('change', () => { state.vsB = selB.value; renderComparator(); });
      $('#btnVsSwap')?.addEventListener('click', () => {
        [state.vsA, state.vsB] = [state.vsB, state.vsA];
        selA.value = state.vsA;
        selB.value = state.vsB;
        renderComparator();
      });
    }
    renderComparator();

    // Sortable ledger
    const tbl = $('#rosterTable');
    if (tbl) {
      tbl.querySelector('thead')?.addEventListener('click', (e) => {
        const th = e.target.closest('th.sortable');
        if (!th) return;
        const k = th.dataset.sort;
        if (state.sortKey === k) state.sortDir *= -1;
        else { state.sortKey = k; state.sortDir = (k === 'name' || k === 'team' || k === 'favWeapon') ? 1 : -1; }
        $$('th.sortable', tbl).forEach((el) => {
          el.classList.toggle('active-sort', el === th);
          const ic = el.querySelector('.sort-ic');
          if (ic) ic.textContent = el === th ? (state.sortDir > 0 ? '▲' : '▼') : '';
        });
        renderLedger();
      });
      $('#rosterBody')?.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-inspect-id]');
        if (!btn) return;
        selectStudioBot(btn.dataset.inspectId, true);
      });
      renderLedger();
    }
  }

  function renderComparator() {
    const a = state.byId.get(state.vsA);
    const b = state.byId.get(state.vsB);
    const arena = $('#vsArena');
    if (!a || !b || !arena) return;
    const axes = state.data.radarAxes || ['Accuracy', 'Aggression', 'Strafe', 'Tactics', 'Reaction'];
    const rA = a.radar || [0.5, 0.5, 0.5, 0.5, 0.5];
    const rB = b.radar || [0.5, 0.5, 0.5, 0.5, 0.5];
    const sumA = rA.reduce((s, v) => s + v, 0);
    const sumB = rB.reduce((s, v) => s + v, 0);
    const verdict = Math.abs(sumA - sumB) < 0.08
      ? 'Dead-even matchup across engine metrics'
      : (sumA > sumB ? `${a.name} holds the overall stat edge (+${((sumA - sumB) * 20).toFixed(0)} pts)` : `${b.name} holds the overall stat edge (+${((sumB - sumA) * 20).toFixed(0)} pts)`);

    const card = (bot, vals, color) => `
      <div class="vs-card" style="border-color:${color}44">
        <div class="vs-head">
          <img src="${esc(bot.portraitImg)}" alt="${esc(bot.name)}" class="vs-thumb">
          <div>
            <div class="vs-name" style="color:${color}">${esc(bot.name)}</div>
            <div class="vs-sub">${esc(bot.team)} · ${esc(bot.species || bot.classification || '')}</div>
          </div>
        </div>
        <div class="vs-bars">
          ${axes.map((lbl, i) => `
            <div class="vs-bar-row">
              <span>${esc(lbl)}</span>
              <div class="vs-bar-track"><div class="vs-bar-fill" style="width:${Math.round((vals[i] || 0) * 100)}%;background:${color}"></div></div>
              <b>${Math.round((vals[i] || 0) * 100)}</b>
            </div>
          `).join('')}
        </div>
        <div class="vs-foot">Fav Weapon: <strong>${esc(bot.ai?.favWeapon || 'Adaptive')}</strong></div>
      </div>
    `;

    arena.innerHTML = `
      ${card(a, rA, state.accent)}
      <div class="vs-center">
        ${renderRadarSvg([
          { values: rA, color: state.accent, fill: `${state.accent}38` },
          { values: rB, color: '#52d3ff', fill: 'rgba(82,211,255,0.22)' },
        ], axes)}
        <div class="vs-verdict">${esc(verdict)}</div>
      </div>
      ${card(b, rB, '#52d3ff')}
    `;
  }

  function renderLedger() {
    const body = $('#rosterBody');
    if (!body) return;
    const rows = state.bots.map((b) => ({
      id: b.id,
      num: b.num,
      name: b.name,
      team: b.team,
      species: b.species || b.classification || '—',
      s0: b.ledger?.[0] ?? (b.radar?.[0] ?? 0),
      s1: b.ledger?.[1] ?? (b.radar?.[1] ?? 0),
      s2: b.ledger?.[2] ?? (b.radar?.[2] ?? 0),
      s3: b.ledger?.[3] ?? (b.radar?.[3] ?? 0),
      favWeapon: b.ai?.favWeapon || '—',
      fmt: b.ledgerFmt || null,
    }));

    const k = state.sortKey, d = state.sortDir;
    rows.sort((a, b) => {
      const va = a[k], vb = b[k];
      if (typeof va === 'string') return va.localeCompare(vb) * d;
      return (Number(va) - Number(vb)) * d;
    });

    const fmtNum = (val, fmtStr) => {
      if (fmtStr) return `<td class="td-num">${esc(fmtStr)}</td>`;
      const v = Number(val) || 0;
      const cls = v > 0.65 ? 'td-pos' : (v < 0.25 ? 'td-neg' : '');
      return `<td class="td-num ${cls}">${Math.round(v * 100)}</td>`;
    };

    body.innerHTML = rows.map((r) => `
      <tr>
        <td class="td-num" style="color:var(--dim)">${String(r.num).padStart(2, '0')}</td>
        <td><strong>${esc(r.name)}</strong></td>
        <td>${esc(r.team)}</td>
        <td>${esc(r.species)}</td>
        ${fmtNum(r.s0, r.fmt?.[0])}
        ${fmtNum(r.s1, r.fmt?.[1])}
        ${fmtNum(r.s2, r.fmt?.[2])}
        ${fmtNum(r.s3, r.fmt?.[3])}
        <td>${esc(r.favWeapon)}</td>
        <td><button class="btn btn-ghost btn-xs" data-inspect-id="${esc(r.id)}" type="button">3D →</button></td>
      </tr>
    `).join('');
  }

  function handleDeepLink() {
    const h = (window.location.hash || '').replace(/^#/, '');
    const mBot = h.match(/^bot=([^&]+)/i);
    if (mBot) {
      const id = decodeURIComponent(mBot[1]);
      if (state.byId.has(id) && state.selectedId !== id) selectStudioBot(id, true);
    }
    const mVs = h.match(/^vs=([^,&]+),([^&]+)/i);
    if (mVs) {
      const a = decodeURIComponent(mVs[1]);
      const b = decodeURIComponent(mVs[2]);
      if (state.byId.has(a) && state.byId.has(b)) {
        state.vsA = a; state.vsB = b;
        if ($('#vsSelectA')) $('#vsSelectA').value = a;
        if ($('#vsSelectB')) $('#vsSelectB').value = b;
        renderComparator();
        $('#versus')?.scrollIntoView({ behavior: 'smooth' });
      }
    }
  }

  init();
})();
