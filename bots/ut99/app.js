/* UT99 Bot Yearbook & Mind Lab — Main Interactive Application */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const ANIMS = [
    { id: 'Breath1', label: 'Idle' },
    { id: 'Taunt1', label: 'Taunt' },
    { id: 'Victory1', label: 'Victory' },
    { id: 'Wave', label: 'Wave' },
    { id: 'Thrust', label: 'Celebrate' },
    { id: 'RunLg', label: 'Sprint' },
    { id: 'Look', label: 'Scan' },
    { id: 'Flip', label: 'Flip' },
    { id: 'Dead1', label: 'Fragged' },
  ];

  const FSM_INFO = [
    {
      id: 'Roaming',
      tag: 'NAVIGATION · INVENTORY',
      desc: 'Default patrol state when no enemy is in sight. The bot queries Unreal NavigationPoints via FindBestInventoryPath() and evaluates item desirability.',
      trigger: 'Spawned, lost enemy for > 5 s, or finished eliminating target.',
      behavior: 'Follows ReachSpec graph toward highest-weight pickup (Shield Belt, Redeemer, Flak, Health). Emits Epic\'s famous "Nothing cool, so camp" GoalString when nothing scores above threshold.',
      counter: 'Intercept the bot along predictable ReachSpec routes between Shield Belt, Armor, and Bio/Flak rooms.'
    },
    {
      id: 'Hunting',
      tag: 'PURSUIT · LASTSEENPOS',
      desc: 'Active pursuit after losing line of sight to an enemy while Attitude is still HATE. The bot navigates toward its remembered LastSeenPos.',
      trigger: 'Enemy breaks LOS while bot is aggressive (att == 1) and not hurt.',
      behavior: 'Runs toward the Belief Ghost (LastSeenPos) and searches nearby paths. If you flank silently, the bot keeps staring at your old phantom for several seconds.',
      counter: 'Break sight around a corner and double-back from elevation — the bot commits hard to your LastSeenPos.'
    },
    {
      id: 'Retreating',
      tag: 'FEAR · SELF-PRESERVATION',
      desc: 'Triggered the instant AssessBotAttitude() returns ATTITUDE_Fear because enemy RelativeStrength exceeds Aggressiveness + 0.2 − Skill × 0.06.',
      trigger: 'Low HP, weak weapon vs heavy enemy weapon, or sudden burst damage.',
      behavior: 'Backpedals while firing suppressing shots, then breaks off toward nearest health/armor node along the ReachSpec graph.',
      counter: 'Push aggressively when you hold Flak/Rockets/Minigun against an Enforcer — you force an instant Nerve Break.'
    },
    {
      id: 'TacticalMove',
      tag: 'STRAFE · COMBAT FOOTWORK',
      desc: 'Mid-fight lateral strafing, dodging, and micro-positioning scaled directly by StrafingAbility and CombatStyle.',
      trigger: 'Active duel with LOS, especially when opponent fires projectiles or closes distance.',
      behavior: 'Picks perpendicular MoveTarget offsets, weaves between cover, and triggers double-tap dodges at higher skill levels.',
      counter: 'Lead shots or use splash weapons (Flak/Rockets/Shock Combo) — pure hitscan suffers most against high-Strafe bots like Loque.'
    },
    {
      id: 'Charging',
      tag: 'AGGRESSION · CLOSE RANGE',
      desc: 'High-aggression rush straight toward the enemy when CombatStyle is high or the bot holds a close-quarters weapon like Flak Cannon.',
      trigger: 'Positive CombatStyle + strong weapon + enemy within engagement range.',
      behavior: 'Closes distance directly while firing; high-Jumpy bots (like Xan) bunny-hop unpredictably during the push.',
      counter: 'Backpedal with Shock Rifle or Pulse secondary; Charging bots run straight into waiting Shock Cores.'
    },
    {
      id: 'VictoryDance',
      tag: 'TAUNT · POST-FRAG',
      desc: 'After scoring a kill with no immediate second threat, the bot briefly celebrates with Victory1 / Taunt1 / Thrust animations and fires an AutoTaunt voice line.',
      trigger: 'ScoreKill() with clear surroundings and positive momentum.',
      behavior: 'Plays a Gesture animation from its LodMesh and broadcasts a VoicePack TauntString index.',
      counter: 'In multi-bot FFA, a celebrating bot has lowered reaction awareness for ~1.5 seconds.'
    },
    {
      id: 'Acquisition',
      tag: 'TARGET LOCK · REACTION',
      desc: 'Brief reaction window when a bot first spots or hears an enemy, turning its ViewRotation toward the threat before committing to Attack/Retreat.',
      trigger: 'SeePlayer() or HearNoise() event fires in UnrealScript.',
      behavior: 'Calls AssessBotAttitude() and Weapon.RateSelf(), locking Enemy and stamping initial LastSeenPos.',
      counter: 'First-shot burst advantage happens inside this 0.1–0.3 s Acquisition window.'
    },
    {
      id: 'RangedAttack',
      tag: 'FIRE · LINE OF SIGHT',
      desc: 'Stationary or slow-moving ranged engagement when the bot prefers Sniper, Shock Rifle, or long-range suppression over rushing.',
      trigger: 'Enemy visible at medium/long distance with favorable ranged weapon.',
      behavior: 'Holds firing lane, rolls ShockRifle ComboMove odds (0.30 + 0.35 × Skill), and tracks enemy velocity.',
      counter: 'Never cross an open corridor in a straight line against high-Accuracy bots like Loque (Accuracy 1.0).'
    },
  ];

  const state = {
    botsData: null,
    bots: [],
    byId: new Map(),
    selectedBot: null,
    heroStage: null,
    studioStage: null,
    // Yearbook filters
    ybTeam: 'ALL',
    ybMesh: 'ALL',
    ybSearch: '',
    // Comparator
    vsA: null,
    vsB: null,
    // Practice table sort
    pSortKey: 'slot',
    pSortDir: 1,
    // Mind replay
    duel: null,
    mapGeo: null,
    mindTime: 0,
    mindPlaying: true,
    mindSpeed: 1.0,
    mindLayers: { ghosts: true, cones: true, trails: true, dest: true },
    mindTrails: { p1: [], p2: [] },
    mindLastSampleIdx: -1,
    mindActiveMoment: -1,
  };

  /* ==================== BOOT ==================== */
  async function init() {
    try {
      const [botsRes, duelRes, mapRes, soundsRes] = await Promise.all([
        fetch('data/bots.json'),
        fetch('data/mind-duel.json'),
        fetch('../../map-atlas/ut99/data/maps/dm-deck16-2.json'),
        fetch('../../sounds/ut99/data/sounds.json').catch(() => null),
      ]);
      state.botsData = await botsRes.json();
      state.bots = state.botsData.bots;
      state.bots.forEach((b) => state.byId.set(b.id, b));

      state.duel = await duelRes.json();
      state.mapGeo = await mapRes.json();

      state.voiceMap = new Map();
      state.voiceCursor = new Map();
      state.voiceAudio = null;
      if (soundsRes && soundsRes.ok) {
        try {
          const sdata = await soundsRes.json();
          (sdata.voicePacks || []).forEach((vp) => {
            const taunts = (vp.lines || []).filter((l) => l.category === 'taunt');
            state.voiceMap.set(vp.id, taunts.length ? taunts : (vp.lines || []));
          });
        } catch {}
      }

      initHeroStage();
      initStudio();
      initMindReplay();
      initBrainLab();
      initYearbook();
      initComparatorAndLedger();
      initExtras();

      // Support deep links like /bots/ut99/#bot=boss-boss-xan
      const applyHashBot = () => {
        const hashBot = (window.location.hash || '').match(/^#bot=([^&]+)/i);
        if (hashBot) {
          const target = state.byId.get(decodeURIComponent(hashBot[1]));
          if (target && state.selectedBot?.id !== target.id) selectBot(target.id, true);
        }
      };
      applyHashBot();
      window.addEventListener('hashchange', applyHashBot);
    } catch (err) {
      console.error('Failed to initialize /bots/ut99:', err);
    }
  }

  /* ==================== HERO 3D STAGE ==================== */
  function initHeroStage() {
    const heroCanvas = $('#heroCanvas');
    state.heroStage = new window.UTBotStage(heroCanvas, {
      initialYaw: -0.42,
      initialPitch: 0.10,
      initialDist: 3.15,
      turntable: true,
      turntableSpeed: 0.36,
    });

    const featuredIds = [
      { id: 'boss-boss-xan', label: 'Xan' },
      { id: 'soldier-blkt-malcom', label: 'Malcom' },
      { id: 'sgirl-army-lauren', label: 'Lauren' },
      { id: 'soldier-sldr-brock', label: 'Brock' },
      { id: 'fcommando-daco-kyla', label: 'Kyla' },
      { id: 'commando-goth-grail', label: 'Loque*' },
    ].filter((x) => state.byId.has(x.id));

    const wrap = $('#heroSpecimens');
    wrap.innerHTML = featuredIds.map((f, i) =>
      `<button class="spec-pill${i === 0 ? ' active' : ''}" data-hid="${f.id}" type="button">${esc(f.label)}</button>`
    ).join('');

    const loadHeroBot = async (id) => {
      const bot = state.byId.get(id) || state.bots[0];
      $$('.spec-pill', wrap).forEach((b) => b.classList.toggle('active', b.dataset.hid === bot.id));
      $('#heroBotName').textContent = bot.id === 'commando-goth-grail' ? 'Grail (Loque)' : (bot.name === 'Xan' ? 'Xan Kriegor' : bot.name);
      $('#heroBotMeta').textContent = `${bot.mesh} · ${bot.team}`;
      await state.heroStage.loadBot(bot);
    };

    wrap.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-hid]');
      if (btn) loadHeroBot(btn.dataset.hid);
    });

    const btnHb = $('#btnHeroHitbox');
    btnHb.addEventListener('click', () => {
      const next = !state.heroStage.showHitbox;
      state.heroStage.showHitbox = next;
      state.heroStage.setMode(next ? 3 : 0);
      btnHb.classList.toggle('btn-glass', next);
      btnHb.classList.toggle('btn-ghost', !next);
    });

    loadHeroBot(featuredIds[0]?.id || state.bots[0].id);
  }

  /* ==================== SECTION 01: 3D BOT STUDIO ==================== */
  function initStudio() {
    const syncCamUi = ({ isFace, turntable }) => {
      $$('.pill-btn', $('#camFocusGroup')).forEach((b) =>
        b.classList.toggle('active', b.dataset.focus === (isFace ? 'face' : 'body'))
      );
      $('#btnTurntable').classList.toggle('active', turntable);
    };

    state.studioStage = new window.UTBotStage($('#studioCanvas'), {
      initialYaw: -0.45,
      initialPitch: 0.10,
      initialDist: 3.35,
      turntable: true,
      turntableSpeed: 0.28,
      preserveDrawingBuffer: true,
      onCameraChange: syncCamUi,
    });

    // Populate quick dropdown grouped by team
    const sel = $('#studioBotSelect');
    const byTeam = new Map();
    state.bots.forEach((b) => {
      if (!byTeam.has(b.team)) byTeam.set(b.team, []);
      byTeam.get(b.team).push(b);
    });
    sel.innerHTML = [...byTeam.entries()].map(([team, list]) =>
      `<optgroup label="${esc(team)} (${list.length})">${list.map((b) =>
        `<option value="${b.id}">#${String(b.num).padStart(2, '0')} · ${esc(b.name)}${b.ladderAliases.length ? ` (as ${esc(b.ladderAliases[0])})` : ''} · ${b.mesh}</option>`
      ).join('')}</optgroup>`
    ).join('');

    // Populate animation pills
    const ap = $('#animPills');
    ap.innerHTML = ANIMS.map((a, i) =>
      `<button class="anim-pill${i === 0 ? ' active' : ''}" data-anim="${a.id}" type="button">${esc(a.label)}</button>`
    ).join('');

    ap.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-anim]');
      if (!btn) return;
      $$('.anim-pill', ap).forEach((x) => x.classList.toggle('active', x === btn));
      state.studioStage.setAnimation(btn.dataset.anim);
      state.studioStage.playing = true;
      $('#btnAnimPlay').textContent = '❚❚ Pause';
    });

    // Shader switcher
    $('#shaderGroup').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-mode]');
      if (!btn) return;
      $$('.seg-btn', $('#shaderGroup')).forEach((x) => x.classList.toggle('active', x === btn));
      const mode = Number(btn.dataset.mode);
      state.studioStage.setMode(mode);
      $('#hitboxLegend').hidden = !(mode === 3 || state.studioStage.showHitbox);
    });

    // Playback controls
    $('#btnAnimPlay').addEventListener('click', () => {
      state.studioStage.playing = !state.studioStage.playing;
      $('#btnAnimPlay').textContent = state.studioStage.playing ? '❚❚ Pause' : '▶ Play';
    });

    $('#animSpeedGroup').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-speed]');
      if (!btn) return;
      $$('.pill-btn', $('#animSpeedGroup')).forEach((x) => x.classList.toggle('active', x === btn));
      state.studioStage.speed = Number(btn.dataset.speed);
    });

    // Camera framing (Full Body / Face Close-Up)
    $('#camFocusGroup').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-focus]');
      if (!btn) return;
      if (btn.dataset.focus === 'face') {
        state.studioStage.focusFace(true);
      } else {
        state.studioStage.resetCamera(true);
      }
    });

    // Floating viewport tools
    $('#btnTurntable').addEventListener('click', (e) => {
      state.studioStage.turntable = !state.studioStage.turntable;
      e.currentTarget.classList.toggle('active', state.studioStage.turntable);
    });
    $('#btnHitboxOverlay').addEventListener('click', (e) => {
      state.studioStage.showHitbox = !state.studioStage.showHitbox;
      e.currentTarget.classList.toggle('active', state.studioStage.showHitbox);
      $('#hitboxLegend').hidden = !(state.studioStage.showHitbox || state.studioStage.mode === 3);
    });
    $('#btnResetOrbit').addEventListener('click', () => state.studioStage.resetCamera(true));
    $('#btnSnapshotStudio').addEventListener('click', () => {
      const url = state.studioStage.snapshotDataUrl();
      const a = document.createElement('a');
      a.href = url;
      a.download = `${state.selectedBot?.id || 'ut99-bot'}-3d.png`;
      a.click();
    });

    // Roster nav
    sel.addEventListener('change', () => selectBot(sel.value));
    $('#btnPrevBot').addEventListener('click', () => stepBot(-1));
    $('#btnNextBot').addEventListener('click', () => stepBot(1));
    const pickRandom = () => {
      const b = state.bots[Math.floor(Math.random() * state.bots.length)];
      selectBot(b.id, true);
    };
    $('#btnRandomStudio').addEventListener('click', pickRandom);
    $('#btnRandomTop').addEventListener('click', pickRandom);

    $('#btnSendToVs').addEventListener('click', () => {
      if (!state.selectedBot) return;
      setComparatorBot('B', state.selectedBot.id);
      $('#versus').scrollIntoView({ behavior: 'smooth' });
    });

    // Keyboard shortcuts (when not typing in inputs)
    window.addEventListener('keydown', (e) => {
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
      if (e.key === 'ArrowLeft') stepBot(-1);
      else if (e.key === 'ArrowRight') stepBot(1);
      else if (e.key.toLowerCase() === 'r') state.studioStage.resetCamera(true);
      else if (e.key.toLowerCase() === 'f') state.studioStage.focusFace(true);
    });

    // Initial bot (check #bot= hash or ?bot= query param, else default to Xan)
    const hBot = (window.location.hash || '').match(/^#bot=([^&]+)/i);
    const qBot = (hBot ? decodeURIComponent(hBot[1]) : null) || new URLSearchParams(location.search).get('bot');
    selectBot(state.byId.has(qBot) ? qBot : state.bots[0].id, Boolean(hBot && state.byId.has(qBot)));
  }

  function stepBot(delta) {
    if (!state.selectedBot) return;
    const idx = state.bots.findIndex((b) => b.id === state.selectedBot.id);
    const next = state.bots[(idx + delta + state.bots.length) % state.bots.length];
    selectBot(next.id);
  }

  async function selectBot(botId, scrollToStudio = false) {
    const bot = state.byId.get(botId) || state.bots[0];
    state.selectedBot = bot;

    $('#studioBotSelect').value = bot.id;
    $('#studioNum').textContent = `#${String(bot.num).padStart(2, '0')}`;
    $('#studioName').textContent = bot.name;
    $('#studioSub').textContent = `${bot.team} · ${bot.classification} · ${bot.mesh} Mesh`;

    // Update Dossier Panel
    const tp = $('#dosTeamPill');
    tp.textContent = bot.team;
    tp.style.color = bot.accent;
    tp.style.background = `${bot.accent}1f`;
    $('#dosName').textContent = bot.name;

    const aliasBits = [];
    if (bot.ladderAliases.length) aliasBits.push(`Ladder alias: ${bot.ladderAliases.join(', ')}`);
    if (bot.practiceNames.length) {
      const diff = bot.practiceNames.filter((n) => n.toLowerCase() !== bot.name.toLowerCase());
      if (diff.length) aliasBits.push(`Worn in Practice by: ${diff.join(', ')}`);
    }
    const al = $('#dosAlias');
    if (aliasBits.length) {
      al.textContent = aliasBits.join(' · ');
      al.hidden = false;
    } else {
      al.hidden = true;
    }

    $('#dosVoice').textContent = bot.voicePack;
    const vpKey = voicePackKey(bot.voicePack);
    const vpLines = state.voiceMap?.get(vpKey) || [];
    const curLine = vpLines.length ? vpLines[(state.voiceCursor.get(vpKey) || 0) % vpLines.length] : null;
    $('#dosTauntText').textContent = `“${curLine ? curLine.text : bot.taunt}”`;
    const playBtn = $('#btnPlayTaunt');
    const nextBtn = $('#btnNextTaunt');
    if (playBtn) playBtn.disabled = !curLine;
    if (nextBtn) nextBtn.disabled = vpLines.length < 2;
    $('#dosBio').textContent = bot.bio;

    $('#dosSpecs').innerHTML = `
      <div class="dos-spec"><span>MESH CLASS</span><strong>${esc(bot.mesh)}</strong></div>
      <div class="dos-spec"><span>SKIN / FACE</span><strong>${esc(bot.skin)} / ${esc(bot.face)}</strong></div>
      <div class="dos-spec"><span>CLASSIFICATION</span><strong>${esc(bot.classification)}</strong></div>
      <div class="dos-spec"><span>VOICE PACK</span><strong>${esc(bot.voicePack)}</strong></div>
    `;

    // AI Radar
    const rw = $('#dosRadarWrap');
    if (bot.ai) {
      $('#dosAiSrc').textContent = bot.ai.source;
      const stats = normalizeAi(bot.ai);
      rw.innerHTML = `
        ${renderRadarSvg([{ values: stats, color: bot.accent, fill: `${bot.accent}33` }])}
        <div class="radar-pills">
          <span class="rpill">FAV: <b>${esc(bot.ai.favWeapon)}</b></span>
          <span class="rpill">JUMPY: <b>${bot.ai.jumpy ? 'YES' : 'NO'}</b></span>
          <span class="rpill">PRACTICE AS: <b>${esc(bot.ai.practiceName)}</b></span>
        </div>
      `;
    } else {
      $('#dosAiSrc').textContent = 'Ladder / Contender';
      rw.innerHTML = `
        <div class="radar-empty">
          <strong>Adaptive Ladder AI</strong>
          <span>This bot uses dynamic tournament ladder scaling rather than a fixed User.ini practice slot. Try their live decision equations in the <a class="inline-link" href="#brain-lab">Brain Lab ↓</a>.</span>
        </div>
      `;
    }

    // Highlight selected card in Yearbook
    $$('.yb-card').forEach((c) => c.classList.toggle('is-selected', c.dataset.bid === bot.id));

    if (scrollToStudio) {
      $('#studio').scrollIntoView({ behavior: 'smooth' });
    }

    // Load 3D mesh & skin
    const loader = $('#studioLoading');
    loader.hidden = false;
    await state.studioStage.loadBot(bot);
    loader.hidden = true;
  }

  function normalizeAi(ai) {
    // Map UT99 ChallengeBotInfo ranges into [0.08..1.0] for clean radar polygons
    const clamp01 = (v) => Math.max(0.08, Math.min(1, v));
    return [
      clamp01((ai.accuracy + 1) / 2),       // Accuracy: -1..+1 (often 0..1)
      clamp01((ai.combatStyle + 1) / 2),    // Aggression/CombatStyle: -1..+1
      clamp01((ai.strafing + 1) / 2),       // Strafing: -1..+1
      clamp01((ai.alertness + 1) / 2),      // Alertness: -1..+1
      clamp01(ai.camping),                  // Camping: 0..1
      ai.jumpy ? 0.92 : 0.22,               // Agility / Jumpy
    ];
  }

  function renderRadarSvg(seriesList) {
    const labels = ['ACCURACY', 'STYLE', 'STRAFE', 'ALERT', 'CAMP', 'JUMPY'];
    const cx = 130, cy = 122, R = 82;
    const pt = (i, r) => {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / labels.length;
      return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
    };

    const rings = [0.25, 0.5, 0.75, 1.0].map((f) => {
      const pts = labels.map((_, i) => pt(i, R * f).map((v) => v.toFixed(1)).join(',')).join(' ');
      return `<polygon points="${pts}" fill="none" stroke="rgba(255,255,255,${f === 1 ? 0.16 : 0.07})" stroke-width="1"/>`;
    }).join('');

    const spokes = labels.map((lbl, i) => {
      const [x, y] = pt(i, R);
      const [lx, ly] = pt(i, R + 18);
      return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="rgba(255,255,255,0.08)" stroke-width="1"/>
              <text x="${lx.toFixed(1)}" y="${(ly + 3).toFixed(1)}" text-anchor="middle" fill="#98a3b8" font-family="JetBrains Mono, monospace" font-size="8.5" font-weight="600">${lbl}</text>`;
    }).join('');

    const polys = seriesList.map((s) => {
      const pts = s.values.map((v, i) => pt(i, R * v).map((n) => n.toFixed(1)).join(',')).join(' ');
      const dots = s.values.map((v, i) => {
        const [x, y] = pt(i, R * v);
        return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.2" fill="${s.color}"/>`;
      }).join('');
      return `<polygon points="${pts}" fill="${s.fill}" stroke="${s.color}" stroke-width="2"/>${dots}`;
    }).join('');

    return `<svg class="radar-svg" viewBox="0 0 260 245" role="img" aria-label="AI personality radar chart">${rings}${spokes}${polys}</svg>`;
  }

  /* ==================== SECTION 02: LIVE INSIDE THE MIND REPLAY ==================== */
  function initMindReplay() {
    const duel = state.duel;
    if (!duel || !state.mapGeo) return;

    $('#heroMindSamples').textContent = duel.samples.length.toLocaleString();
    $('#mindDuration').textContent = fmtClock(duel.duration);

    // Threshold markers for Loque (sk=3, aggr=0.20 => 0.22) and Xan (sk=3, aggr=0.375 => 0.395)
    const p1Th = (duel.bots.p1?.aggr ?? 0.2) + 0.2 - (duel.bots.p1?.skill ?? 3) * 0.06;
    const p2Th = (duel.bots.p2?.aggr ?? 0.375) + 0.2 - (duel.bots.p2?.skill ?? 3) * 0.06;
    $('#p1Thresh').textContent = p1Th.toFixed(2);
    $('#p2Thresh').textContent = p2Th.toFixed(2);
    const rsToPct = (rs) => Math.max(0, Math.min(100, ((rs + 1.0) / 2.6) * 100));
    const p1Pct = rsToPct(p1Th), p2Pct = rsToPct(p2Th);
    $('#p1ThreshLine').style.left = `${p1Pct}%`;
    $('#p1FearZone').style.width = `${100 - p1Pct}%`;
    $('#p2ThreshLine').style.left = `${p2Pct}%`;
    $('#p2FearZone').style.width = `${100 - p2Pct}%`;

    // Key moments strip
    const ms = $('#momentsStrip');
    ms.innerHTML = duel.moments.map((m, i) => `
      <button class="moment-btn" data-midx="${i}" type="button">
        <div class="mo-top"><span>${esc(m.tag)}</span><span class="mo-t">${fmtClock(m.t)}</span></div>
        <div class="mo-title">${esc(m.title)}</div>
        <div class="mo-desc">${esc(m.desc)}</div>
      </button>
    `).join('');
    ms.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-midx]');
      if (!btn) return;
      const i = Number(btn.dataset.midx);
      state.mindActiveMoment = i;
      $$('.moment-btn', ms).forEach((b, idx) => b.classList.toggle('active', idx === i));
      jumpMindTo(duel.moments[i].t);
    });

    // Scrubber markers (kills & combos/goals)
    const markers = $('#mindMarkers');
    markers.innerHTML = duel.events.filter((e) => ['kill', 'combo', 'goal'].includes(e.kind)).map((e) => {
      const left = Math.min(99.5, (e.t / duel.duration) * 100);
      const col = e.kind === 'kill' ? '#ff5a48' : (e.kind === 'combo' ? '#52d3ff' : '#f4b740');
      return `<i style="left:${left.toFixed(2)}%;background:${col}"></i>`;
    }).join('');

    // Populate thought & event log (filtered to interesting events: kill, combo, voice, goal, major fear breaks)
    const interesting = duel.events.filter((e) => e.kind !== 'fear' || e.rs > 0.75);
    const list = $('#mindEventList');
    list.innerHTML = interesting.map((e, i) => {
      let tag = e.kind.toUpperCase(), cls = `tag-${e.kind}`, txt = '';
      if (e.kind === 'kill') {
        const k = e.killer === 'p1' ? 'Loque' : (e.killer === 'p2' ? 'Xan' : 'World');
        const v = e.victim === 'p1' ? 'Loque' : (e.victim === 'p2' ? 'Xan' : e.victim);
        txt = `${k} fragged ${v}`;
      } else if (e.kind === 'combo') {
        txt = `${e.bot === 'p1' ? 'Loque' : 'Xan'} triggered Shock ComboMove!`;
      } else if (e.kind === 'voice') {
        txt = `${e.bot === 'p1' ? 'Loque' : 'Xan'}: “${e.text}”`;
      } else if (e.kind === 'goal') {
        txt = `${e.bot === 'p1' ? 'Loque' : 'Xan'} GoalString: “${e.text}”`;
      } else if (e.kind === 'fear') {
        txt = `${e.bot === 'p1' ? 'Loque' : 'Xan'} broke into FEAR (RS +${e.rs.toFixed(2)})`;
      }
      return `<button class="tl-item" data-et="${e.t}" data-ei="${i}" type="button">
        <span class="tl-t">${fmtClock(e.t)}</span>
        <span class="tl-tag ${cls}">${tag}</span>
        <span>${esc(txt)}</span>
      </button>`;
    }).join('');

    list.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-et]');
      if (btn) jumpMindTo(Math.max(0, Number(btn.dataset.et) - 1.5));
    });

    // Scrubber drag
    const track = $('#mindScrubber');
    const seekFromEvent = (e) => {
      const r = track.getBoundingClientRect();
      const frac = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
      jumpMindTo(frac * duel.duration);
    };
    let scrubbing = false;
    track.addEventListener('pointerdown', (e) => { scrubbing = true; track.setPointerCapture(e.pointerId); seekFromEvent(e); });
    track.addEventListener('pointermove', (e) => { if (scrubbing) seekFromEvent(e); });
    track.addEventListener('pointerup', () => { scrubbing = false; });

    // Play / speed / layers
    $('#btnMindPlay').addEventListener('click', () => {
      state.mindPlaying = !state.mindPlaying;
      $('#btnMindPlay').textContent = state.mindPlaying ? '❚❚ Pause' : '▶ Play';
    });
    $('#btnMindRestart').addEventListener('click', () => jumpMindTo(0));
    $('#mindSpeedGroup').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-speed]');
      if (!btn) return;
      $$('.pill-btn', $('#mindSpeedGroup')).forEach((x) => x.classList.toggle('active', x === btn));
      state.mindSpeed = Number(btn.dataset.speed);
    });
    $$('[data-mlayer]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const k = btn.dataset.mlayer;
        state.mindLayers[k] = !state.mindLayers[k];
        btn.classList.toggle('active', state.mindLayers[k]);
      });
    });

    // Prepare rotated DM-Deck16][ floor polygons & projection cache
    const ang = state.mapGeo.ang || 0;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const rot = (x, y) => [x * ca - y * sa, x * sa + y * ca];

    let minx = Infinity, maxx = -Infinity, miny = Infinity, maxy = -Infinity;
    const rotFloors = state.mapGeo.floors.map((poly) => {
      const ring = Array.isArray(poly[0][0]) ? poly[0] : poly;
      return ring.map((p) => {
        const rp = rot(p[0], p[1]);
        if (rp[0] < minx) minx = rp[0];
        if (rp[0] > maxx) maxx = rp[0];
        if (rp[1] < miny) miny = rp[1];
        if (rp[1] > maxy) maxy = rp[1];
        return rp;
      });
    });
    state._deckProj = { rot, ang, rotFloors, minx, maxx, miny, maxy };

    // Jump right to first exciting moment (~6.5s) so visitors immediately see action!
    jumpMindTo(duel.moments[0]?.t ?? 6.0);

    // Start Mind Replay RAF loop (pauses when scrolled offscreen)
    const canvas = $('#mindCanvas');
    let visible = true;
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((es) => { visible = es[0]?.isIntersecting ?? true; }, { threshold: 0.02 }).observe(canvas);
    }
    let lastT = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;
      if (visible) {
        if (state.mindPlaying && !scrubbing) {
          state.mindTime += dt * state.mindSpeed;
          if (state.mindTime > duel.duration) {
            state.mindTime = 0;
            state.mindTrails = { p1: [], p2: [] };
          }
        }
        renderMindFrame(canvas);
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  function jumpMindTo(t) {
    state.mindTime = Math.max(0, Math.min(state.duel.duration, t));
    state.mindTrails = { p1: [], p2: [] };
    state.mindLastSampleIdx = -1;
  }

  function fmtClock(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
  }

  function findSampleIndex(samples, t) {
    let lo = 0, hi = samples.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (samples[mid].t <= t) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  }

  function renderMindFrame(canvas) {
    const duel = state.duel;
    const proj = state._deckProj;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = Math.max(1, Math.round(canvas.clientWidth * dpr));
    const ch = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const W = canvas.clientWidth, H = canvas.clientHeight;

    // Fit DM-Deck16][ floor plan cleanly into viewport
    const pad = 28;
    const spanX = proj.maxx - proj.minx;
    const spanY = proj.maxy - proj.miny;
    const scale = Math.min((W - pad * 2) / spanX, (H - pad * 2) / spanY);
    const ox = W * 0.5 - ((proj.minx + proj.maxx) * 0.5) * scale;
    const oy = H * 0.5 - ((proj.miny + proj.maxy) * 0.5) * scale;
    const toPx = (ux, uy) => {
      const [rx, ry] = proj.rot(ux, uy);
      return [ox + rx * scale, oy + ry * scale];
    };

    // Background + subtle blueprint grid
    ctx.fillStyle = '#05080f';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(82, 211, 255, 0.04)';
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 36) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += 36) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

    // Draw DM-Deck16][ real BSP walkable floor polygons
    ctx.fillStyle = 'rgba(20, 42, 62, 0.55)';
    ctx.strokeStyle = 'rgba(82, 211, 255, 0.28)';
    ctx.lineWidth = 1;
    for (const ring of proj.rotFloors) {
      if (ring.length < 3) continue;
      ctx.beginPath();
      ctx.moveTo(ox + ring[0][0] * scale, oy + ring[0][1] * scale);
      for (let i = 1; i < ring.length; i++) ctx.lineTo(ox + ring[i][0] * scale, oy + ring[i][1] * scale);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Interpolate current sample
    const samples = duel.samples;
    const idx = findSampleIndex(samples, state.mindTime);
    const s0 = samples[idx];
    const s1 = samples[Math.min(idx + 1, samples.length - 1)];
    const dtSpan = Math.max(0.001, s1.t - s0.t);
    const frac = Math.max(0, Math.min(1, (state.mindTime - s0.t) / dtSpan));

    const lerpBot = (a, b) => {
      const jump = Math.hypot(b.x - a.x, b.y - a.y) > 450; // teleport/respawn guard
      const f = jump ? 0 : frac;
      let dyaw = b.yaw - a.yaw;
      if (dyaw > 32768) dyaw -= 65536;
      if (dyaw < -32768) dyaw += 65536;
      return {
        ...a,
        x: a.x + (b.x - a.x) * f,
        y: a.y + (b.y - a.y) * f,
        yaw: a.yaw + dyaw * f,
      };
    };

    const p1 = lerpBot(s0.p1, s1.p1);
    const p2 = lerpBot(s0.p2, s1.p2);

    // Record ribbon trails
    if (idx !== state.mindLastSampleIdx) {
      state.mindLastSampleIdx = idx;
      for (const [k, b] of [['p1', p1], ['p2', p2]]) {
        const tr = state.mindTrails[k];
        if (tr.length && Math.hypot(tr[tr.length - 1][0] - b.x, tr[tr.length - 1][1] - b.y) > 450) {
          tr.length = 0;
        }
        tr.push([b.x, b.y]);
        if (tr.length > 35) tr.shift();
      }
    }

    // Draw trails
    if (state.mindLayers.trails) {
      for (const [k, col] of [['p1', 'rgba(82, 211, 255, 0.55)'], ['p2', 'rgba(244, 183, 64, 0.55)']]) {
        const tr = state.mindTrails[k];
        if (tr.length < 2) continue;
        ctx.beginPath();
        const [x0, y0] = toPx(tr[0][0], tr[0][1]);
        ctx.moveTo(x0, y0);
        for (let i = 1; i < tr.length; i++) {
          const [xi, yi] = toPx(tr[i][0], tr[i][1]);
          ctx.lineTo(xi, yi);
        }
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }
    }

    // Draw Belief Ghosts (dashed thread from bot to its LastSeenPos)
    if (state.mindLayers.ghosts) {
      for (const [b, col, lbl] of [
        [p1, '#52d3ff', 'LOQUE BELIEF'],
        [p2, '#f4b740', 'XAN BELIEF'],
      ]) {
        if (!b.ls || b.st === 'Dying') continue;
        const [bx, by] = toPx(b.x, b.y);
        const [gx, gy] = toPx(b.ls[0], b.ls[1]);
        ctx.save();
        ctx.setLineDash([5, 5]);
        ctx.strokeStyle = b.los ? 'rgba(255,255,255,0.22)' : `${col}aa`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(gx, gy);
        ctx.stroke();
        ctx.setLineDash([]);

        if (!b.los) {
          ctx.beginPath();
          ctx.arc(gx, gy, 8, 0, Math.PI * 2);
          ctx.strokeStyle = col;
          ctx.lineWidth = 1.8;
          ctx.stroke();
          ctx.fillStyle = `${col}22`;
          ctx.fill();
          ctx.font = '600 9.5px "JetBrains Mono", monospace';
          ctx.fillStyle = col;
          ctx.fillText(lbl, gx + 11, gy + 3);
        }
        ctx.restore();
      }
    }

    // Draw Destination vectors
    if (state.mindLayers.dest) {
      for (const [b, col] of [[p1, 'rgba(82,211,255,0.35)'], [p2, 'rgba(244,183,64,0.35)']]) {
        if (!b.dx || b.st === 'Dying') continue;
        const [bx, by] = toPx(b.x, b.y);
        const [dx, dy] = toPx(b.dx, b.dy);
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(dx, dy);
        ctx.stroke();
      }
    }

    // Draw both bots (view cone + halo + body + live state tag)
    for (const [b, name, col] of [[p1, 'LOQUE', '#52d3ff'], [p2, 'XAN', '#f4b740']]) {
      const [bx, by] = toPx(b.x, b.y);
      const isFear = b.att === 0 && b.st !== 'Dying';
      const isDead = b.st === 'Dying';
      const angRad = (b.yaw / 65536) * Math.PI * 2 + proj.ang;

      if (state.mindLayers.cones && !isDead) {
        const coneLen = 68;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.arc(bx, by, coneLen, angRad - 0.42, angRad + 0.42);
        ctx.closePath();
        const grad = ctx.createRadialGradient(bx, by, 4, bx, by, coneLen);
        grad.addColorStop(0, isFear ? 'rgba(255, 79, 121, 0.32)' : `${col}38`);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.restore();
      }

      // Fear aura ring
      if (isFear) {
        ctx.beginPath();
        ctx.arc(bx, by, 14, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255, 79, 121, 0.85)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Bot core marker
      ctx.beginPath();
      ctx.arc(bx, by, isDead ? 5 : 7.5, 0, Math.PI * 2);
      ctx.fillStyle = isDead ? '#525b6e' : col;
      ctx.fill();
      ctx.strokeStyle = '#05070c';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Label plate
      ctx.font = '700 10.5px "JetBrains Mono", monospace';
      const tagText = `${name} · ${b.st.toUpperCase()}`;
      const tw = ctx.measureText(tagText).width;
      const lx = bx - tw / 2, ly = by - 18;
      ctx.fillStyle = 'rgba(5, 7, 12, 0.82)';
      ctx.fillRect(lx - 5, ly - 10, tw + 10, 14);
      ctx.fillStyle = isFear ? '#ff8da8' : (isDead ? '#7c879c' : col);
      ctx.fillText(tagText, lx, ly);
    }

    // Update HUD, scrubber, nerve meters & score
    updateMindHud(p1, p2);
  }

  function updateMindHud(p1, p2) {
    const duel = state.duel;
    const t = state.mindTime;
    const pct = Math.min(100, (t / duel.duration) * 100);
    $('#mindClock').textContent = fmtClock(t);
    $('#mindScrubFill').style.width = `${pct}%`;
    $('#mindScrubThumb').style.left = `${pct}%`;

    // Tally score up to current timestamp
    let s1 = 0, s2 = 0;
    let recentEv = null;
    for (const e of duel.events) {
      if (e.t > t) break;
      if (e.kind === 'kill') {
        if (e.killer === 'p1') s1++;
        else if (e.killer === 'p2') s2++;
      }
      if (t - e.t < 2.6 && ['kill', 'combo', 'voice', 'goal'].includes(e.kind)) {
        recentEv = e;
      }
    }
    $('#mindScoreP1').textContent = s1;
    $('#mindScoreP2').textContent = s2;

    // Live floating banner for recent dramatic events
    const banner = $('#mindEventBanner');
    if (recentEv) {
      let msg = '';
      if (recentEv.kind === 'kill') {
        msg = `☠ ${recentEv.killer === 'p1' ? 'LOQUE' : 'XAN'} FRAGGED ${recentEv.victim === 'p1' ? 'LOQUE' : 'XAN'}`;
      } else if (recentEv.kind === 'combo') {
        msg = `⚡ ${recentEv.bot === 'p1' ? 'LOQUE' : 'XAN'} TRIGGERED SHOCK COMBOMOVE`;
      } else if (recentEv.kind === 'goal') {
        msg = `💭 EPIC GOALSTRING: “${recentEv.text}”`;
      } else if (recentEv.kind === 'voice') {
        msg = `🔊 ${recentEv.bot === 'p1' ? 'LOQUE' : 'XAN'}: “${recentEv.text}”`;
      }
      banner.textContent = msg;
      banner.hidden = false;
    } else {
      banner.hidden = true;
    }

    const rsToPct = (rs) => Math.max(2, Math.min(98, ((rs + 1.0) / 2.6) * 100));
    const syncBrain = (prefix, b, other, cardId) => {
      const isFear = b.att === 0 && b.st !== 'Dying';
      $(cardId).classList.toggle('is-fear', isFear);
      $(`#${prefix}State`).textContent = b.st.toUpperCase();
      const attEl = $(`#${prefix}Att`);
      attEl.textContent = isFear ? 'FEAR (RETREAT)' : 'HATE (FIGHT)';
      attEl.classList.toggle('fear', isFear);
      $(`#${prefix}Hp`).textContent = Math.max(0, b.hp);
      $(`#${prefix}Wp`).textContent = b.wp || '—';

      if (b.ls && !b.los) {
        const d = Math.hypot(b.ls[0] - other.x, b.ls[1] - other.y) / 52.5;
        $(`#${prefix}GhostErr`).textContent = `${d.toFixed(1)} m off`;
      } else if (b.los) {
        $(`#${prefix}GhostErr`).textContent = 'Direct LOS';
      } else {
        $(`#${prefix}GhostErr`).textContent = '—';
      }

      const rs = b.rs ?? 0;
      $(`#${prefix}Rs`).textContent = (rs >= 0 ? '+' : '') + rs.toFixed(2);
      $(`#${prefix}RsMarker`).style.left = `${rsToPct(rs)}%`;
    };

    syncBrain('p1', p1, p2, '#brainCardP1');
    syncBrain('p2', p2, p1, '#brainCardP2');
  }

  /* ==================== SECTION 03: INTERACTIVE AI BRAIN LAB ==================== */
  function initBrainLab() {
    // 1. Nerve Test Simulator
    const updateNerve = () => {
      const skill = Number($('#simSkill').value);
      const aggr = Number($('#simAggr').value);
      const rs = Number($('#simRs').value);
      const thresh = aggr + 0.2 - skill * 0.06;
      const isFear = rs > thresh;

      $('#simSkillVal').textContent = skill.toFixed(2);
      $('#simAggrVal').textContent = aggr.toFixed(2);
      $('#simRsVal').textContent = (rs >= 0 ? '+' : '') + rs.toFixed(2);

      const nv = $('#nerveVerdict');
      nv.classList.toggle('is-hate', !isFear);
      $('#nvPill').textContent = isFear ? 'ATTITUDE: FEAR (0)' : 'ATTITUDE: HATE (1)';
      $('#nvDetail').textContent = isFear
        ? `RS ${rs >= 0 ? '+' : ''}${rs.toFixed(2)} > Threshold ${thresh.toFixed(2)} → Bot retreats`
        : `RS ${rs >= 0 ? '+' : ''}${rs.toFixed(2)} ≤ Threshold ${thresh.toFixed(2)} → Bot holds ground`;

      // Render threshold SVG curve across Skill 0..3
      const W = 440, H = 138, padL = 36, padR = 16, padT = 16, padB = 26;
      const xOf = (s) => padL + (s / 3) * (W - padL - padR);
      const yOf = (v) => padT + (1 - (v + 1) / 2.8) * (H - padT - padB);
      const y0 = yOf(aggr + 0.2);
      const y3 = yOf(aggr + 0.2 - 3 * 0.06);
      const cx = xOf(skill), cy = yOf(rs);

      $('#nerveSvgBox').innerHTML = `
        <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Nerve test fear threshold plot">
          <rect x="${padL}" y="${padT}" width="${W - padL - padR}" height="${H - padT - padB}" fill="rgba(5,7,12,0.7)" stroke="rgba(255,255,255,0.1)"/>
          <polygon points="${xOf(0)},${padT} ${xOf(3)},${padT} ${xOf(3)},${y3.toFixed(1)} ${xOf(0)},${y0.toFixed(1)}" fill="rgba(255,79,121,0.16)"/>
          <polygon points="${xOf(0)},${y0.toFixed(1)} ${xOf(3)},${y3.toFixed(1)} ${xOf(3)},${H - padB} ${xOf(0)},${H - padB}" fill="rgba(61,220,151,0.1)"/>
          <line x1="${xOf(0)}" y1="${y0.toFixed(1)}" x2="${xOf(3)}" y2="${y3.toFixed(1)}" stroke="#ff4f79" stroke-width="2.2" stroke-dasharray="5 4"/>
          <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="6" fill="${isFear ? '#ff4f79' : '#3ddc97'}" stroke="#fff" stroke-width="2"/>
          <text x="${padL + 8}" y="${padT + 14}" fill="#ff9cb3" font-family="JetBrains Mono, monospace" font-size="9.5" font-weight="700">FEAR ZONE (RETREAT)</text>
          <text x="${padL + 8}" y="${H - padB - 7}" fill="#7ee8bc" font-family="JetBrains Mono, monospace" font-size="9.5" font-weight="700">HATE ZONE (ATTACK)</text>
          <text x="${W / 2}" y="${H - 6}" text-anchor="middle" fill="#667085" font-family="JetBrains Mono, monospace" font-size="9.5">BOT SKILL (0 NOVICE → 3 GODLIKE)</text>
        </svg>
      `;
    };
    ['#simSkill', '#simAggr', '#simRs'].forEach((id) => $(id).addEventListener('input', updateNerve));
    updateNerve();

    // 2. Shock Combo Simulator
    const skillLabels = (s) => s < 0.7 ? 'Novice' : (s < 1.4 ? 'Average' : (s < 2.1 ? 'Skilled' : (s < 2.7 ? 'Masterful' : 'Godlike')));
    const rollCombos = () => {
      const s = Number($('#comboSkill').value);
      const p = Math.min(1, 0.3 + 0.35 * s);
      $('#comboSkillVal').textContent = `${s.toFixed(1)} (${skillLabels(s)})`;
      $('#comboPct').textContent = `${(p * 100).toFixed(1)}%`;

      let hits = 0;
      const cells = [];
      for (let i = 0; i < 40; i++) {
        const hit = Math.random() < p;
        if (hit) hits++;
        cells.push(`<div class="combo-dot${hit ? ' hit' : ''}" title="${hit ? 'ComboMove triggered' : 'Normal shock ball'}">${hit ? '⚡' : '·'}</div>`);
      }
      $('#comboGrid').innerHTML = cells.join('');
      $('#comboSummary').textContent = `Simulated 40 shock balls at Skill ${s.toFixed(1)}: ${hits}/40 triggered ComboMove (${((hits / 40) * 100).toFixed(0)}%). Theoretical odds: ${(p * 100).toFixed(1)}%.`;
    };
    $('#comboSkill').addEventListener('input', rollCombos);
    $('#btnRollCombos').addEventListener('click', rollCombos);
    rollCombos();

    // 3. Bot.uc FSM Explorer (backed by real Deck16 percentages)
    const pcts = state.duel?.fsmPct || {};
    const nodesWrap = $('#fsmNodes');
    const selectFsm = (id) => {
      const item = FSM_INFO.find((x) => x.id === id) || FSM_INFO[0];
      $$('.fsm-node', nodesWrap).forEach((b) => b.classList.toggle('active', b.dataset.fsm === item.id));
      const realPct = pcts[item.id] ?? 0;
      $('#fsmDetail').innerHTML = `
        <span class="fd-kicker">${esc(item.tag)} · ${realPct}% OF DECK16 DUEL</span>
        <h4 class="fd-title">state ${esc(item.id)}</h4>
        <p class="fd-desc">${esc(item.desc)}</p>
        <div class="fd-grid">
          <div class="fd-box"><span>ENTRY TRIGGER</span><p>${esc(item.trigger)}</p></div>
          <div class="fd-box"><span>ENGINE BEHAVIOR</span><p>${esc(item.behavior)}</p></div>
          <div class="fd-box"><span>HOW TO COUNTER IT</span><p>${esc(item.counter)}</p></div>
        </div>
      `;
    };

    nodesWrap.innerHTML = FSM_INFO.map((f) => {
      const p = pcts[f.id] ?? 0;
      return `<button class="fsm-node" data-fsm="${f.id}" type="button">
        <div class="fn-top"><span class="fn-name">${esc(f.id)}</span><span class="fn-pct">${p}%</span></div>
        <div class="fn-bar"><i style="width:${Math.min(100, Math.max(4, p * 2.2))}%"></i></div>
        <div class="fn-tag">${esc(f.tag)}</div>
      </button>`;
    }).join('');
    nodesWrap.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-fsm]');
      if (btn) selectFsm(btn.dataset.fsm);
    });
    selectFsm('Roaming');
  }

  /* ==================== SECTION 04: 67-BOT YEARBOOK GALLERY ==================== */
  function initYearbook() {
    const teams = state.botsData.teams;
    const tabs = $('#teamFilterTabs');
    const teamOrder = ['ALL', 'Corrupt', 'Thunder Crash', 'Iron Guard', 'Black Legion', 'Blood Reavers', 'Raw Steel', 'Venom', 'Dark Phalanx', 'Unaffiliated'];
    tabs.innerHTML = teamOrder.map((t) => {
      const cnt = t === 'ALL' ? state.bots.length : (teams[t]?.count || 0);
      return `<button class="scope-btn${t === 'ALL' ? ' active' : ''}" data-team="${esc(t)}" type="button">${esc(t === 'ALL' ? 'All Teams' : t)} <span>${cnt}</span></button>`;
    }).join('');

    tabs.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-team]');
      if (!btn) return;
      state.ybTeam = btn.dataset.team;
      $$('.scope-btn', tabs).forEach((b) => b.classList.toggle('active', b === btn));
      renderYearbook();
    });

    $('#meshFilterPills').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-mesh]');
      if (!btn) return;
      state.ybMesh = btn.dataset.mesh;
      $$('.qpill', $('#meshFilterPills')).forEach((b) => b.classList.toggle('active', b === btn));
      renderYearbook();
    });

    const inp = $('#ybSearch');
    const clr = $('#ybSearchClear');
    inp.addEventListener('input', () => {
      state.ybSearch = inp.value.trim().toLowerCase();
      clr.hidden = !state.ybSearch;
      renderYearbook();
    });
    clr.addEventListener('click', () => {
      inp.value = '';
      state.ybSearch = '';
      clr.hidden = true;
      renderYearbook();
    });

    $('#yearbookGrid').addEventListener('click', (e) => {
      const vs = e.target.closest('[data-vs-id]');
      if (vs) {
        e.stopPropagation();
        setComparatorBot('B', vs.dataset.vsId);
        $('#versus').scrollIntoView({ behavior: 'smooth' });
        return;
      }
      const card = e.target.closest('[data-bid]');
      if (card) selectBot(card.dataset.bid, true);
    });

    renderYearbook();
  }

  function renderYearbook() {
    const q = state.ybSearch;
    const filtered = state.bots.filter((b) => {
      if (state.ybTeam !== 'ALL' && b.team !== state.ybTeam) return false;
      if (state.ybMesh === 'AI' && !b.ai) return false;
      if (state.ybMesh !== 'ALL' && state.ybMesh !== 'AI' && b.mesh !== state.ybMesh) return false;
      if (q) {
        const hay = `${b.name} ${b.team} ${b.mesh} ${b.bio} ${b.taunt} ${b.ladderAliases.join(' ')} ${b.practiceNames.join(' ')} ${b.ai?.favWeapon || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    $('#ybCount').textContent = `Showing ${filtered.length} of ${state.bots.length} bots`;
    $('#yearbookGrid').innerHTML = filtered.map((b) => {
      const alias = b.ladderAliases[0] ? `as ${b.ladderAliases[0]}` : (b.practiceNames.find((n) => n.toLowerCase() !== b.name.toLowerCase()) ? `Practice: ${b.practiceNames.find((n) => n.toLowerCase() !== b.name.toLowerCase())}` : '');
      return `
        <article class="yb-card${state.selectedBot?.id === b.id ? ' is-selected' : ''}" data-bid="${b.id}" style="--card-accent:${b.accent}" tabindex="0">
          <div class="yb-photo">
            <img src="${b.portraitImg}" alt="${esc(b.name)} (${esc(b.team)})" loading="lazy" width="360" height="450">
            <span class="yb-num">#${String(b.num).padStart(2, '0')}</span>
            <button class="yb-vs-btn" data-vs-id="${b.id}" type="button" title="Compare ${esc(b.name)}">VS</button>
            ${b.ai ? '<span class="yb-ai-dot">AI</span>' : ''}
          </div>
          <div class="yb-info">
            <div class="yb-name">${esc(b.name)}</div>
            <div class="yb-meta">${esc(b.team)} · ${esc(b.mesh)}</div>
            ${alias ? `<div class="yb-alias">${esc(alias)}</div>` : ''}
          </div>
        </article>
      `;
    }).join('');
  }

  /* ==================== SECTION 05: COMPARATOR & PRACTICE LEDGER ==================== */
  function initComparatorAndLedger() {
    // Build unified fighter list: Xan + 32 Practice Roster entries + remaining core bots
    const aiBots = state.bots.filter((b) => b.ai);
    const otherBots = state.bots.filter((b) => !b.ai);
    const makeOptions = (list) => `
      <optgroup label="Bots with Official AI Stats (${aiBots.length})">${aiBots.map((b) =>
        `<option value="${b.id}">${esc(b.name)}${b.ai.practiceName && b.ai.practiceName.toLowerCase() !== b.name.toLowerCase() ? ` (${esc(b.ai.practiceName)})` : ''} · ${esc(b.ai.favWeapon)}</option>`
      ).join('')}</optgroup>
      <optgroup label="Ladder &amp; Contender Roster (${otherBots.length})">${otherBots.map((b) =>
        `<option value="${b.id}">${esc(b.name)} · ${esc(b.team)}</option>`
      ).join('')}</optgroup>
    `;

    const selA = $('#vsSelectA'), selB = $('#vsSelectB');
    selA.innerHTML = makeOptions(state.bots);
    selB.innerHTML = makeOptions(state.bots);

    state.vsA = 'boss-boss-xan';
    state.vsB = state.byId.has('commando-goth-grail') ? 'commando-goth-grail' : aiBots[1]?.id;
    selA.value = state.vsA;
    selB.value = state.vsB;

    selA.addEventListener('change', () => { state.vsA = selA.value; renderComparator(); });
    selB.addEventListener('change', () => { state.vsB = selB.value; renderComparator(); });
    $('#btnVsSwap').addEventListener('click', () => {
      [state.vsA, state.vsB] = [state.vsB, state.vsA];
      selA.value = state.vsA;
      selB.value = state.vsB;
      renderComparator();
    });

    renderComparator();

    // Sortable Practice Table
    $$('#practiceTable th.sortable').forEach((th) => {
      th.addEventListener('click', () => {
        const key = th.dataset.sort;
        if (state.pSortKey === key) state.pSortDir *= -1;
        else { state.pSortKey = key; state.pSortDir = key === 'slot' || key === 'name' || key === 'face' || key === 'favWeapon' ? 1 : -1; }
        $$('#practiceTable th.sortable').forEach((h) => {
          h.classList.toggle('active-sort', h === th);
          const ic = h.querySelector('.sort-ic');
          if (ic) ic.textContent = h === th ? (state.pSortDir === 1 ? '▲' : '▼') : '';
        });
        renderPracticeLedger();
      });
    });

    $('#practiceBody').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-inspect-face]');
      if (!btn) return;
      const target = state.bots.find((b) => b.face.toLowerCase() === btn.dataset.inspectFace.toLowerCase());
      if (target) selectBot(target.id, true);
    });

    renderPracticeLedger();
  }

  function setComparatorBot(side, botId) {
    if (side === 'A') { state.vsA = botId; $('#vsSelectA').value = botId; }
    else { state.vsB = botId; $('#vsSelectB').value = botId; }
    renderComparator();
  }

  function renderComparator() {
    const a = state.byId.get(state.vsA) || state.bots[0];
    const b = state.byId.get(state.vsB) || state.bots[1];
    const defAi = { accuracy: 0, combatStyle: 0, strafing: 0, alertness: 0, camping: 0, jumpy: false, favWeapon: 'Adaptive (All)', practiceName: '' };
    const aiA = a.ai || defAi, aiB = b.ai || defAi;

    const card = (bot, ai, col) => {
      const rows = [
        ['Accuracy', (ai.accuracy + 1) * 50, ai.accuracy.toFixed(2)],
        ['Style', (ai.combatStyle + 1) * 50, ai.combatStyle.toFixed(2)],
        ['Strafing', (ai.strafing + 1) * 50, ai.strafing.toFixed(2)],
        ['Alertness', (ai.alertness + 1) * 50, ai.alertness.toFixed(2)],
        ['Camping', ai.camping * 100, ai.camping.toFixed(2)],
      ];
      return `
        <div class="vs-fighter">
          <div class="vs-f-head">
            <img src="${bot.portraitImg}" alt="${esc(bot.name)}">
            <div>
              <div class="vs-f-name" style="color:${col}">${esc(bot.name)}${ai.practiceName && ai.practiceName.toLowerCase() !== bot.name.toLowerCase() ? ` <small style="font-size:13px;color:var(--muted)">(${esc(ai.practiceName)})</small>` : ''}</div>
              <div class="vs-f-sub">${esc(bot.team)} · ${esc(bot.mesh)} · Fav: ${esc(ai.favWeapon)}</div>
            </div>
          </div>
          <div class="vs-f-bars">
            ${rows.map(([lbl, pct, raw]) => `
              <div class="vs-bar-row">
                <span>${lbl}</span>
                <div class="vs-bar-track"><div class="vs-bar-fill" style="width:${Math.max(4, Math.min(100, pct))}%;background:${col}"></div></div>
                <span style="text-align:right;color:#fff">${raw}</span>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    };

    const score = (ai) => ai.accuracy * 2.2 + ai.strafing * 1.4 + ai.combatStyle * 0.9 + ai.alertness * 0.6 + (ai.jumpy ? 0.45 : 0);
    const sA = score(aiA), sB = score(aiB);
    const edge = Math.abs(sA - sB) < 0.2
      ? 'DEAD EVEN — outcome hinges on weapon spawns & Shock Combo RNG.'
      : (sA > sB ? `${a.name} holds the statistical combat edge (+${(sA - sB).toFixed(2)} rating).` : `${b.name} holds the statistical combat edge (+${(sB - sA).toFixed(2)} rating).`);

    $('#vsArena').innerHTML = `
      ${card(a, aiA, '#f4b740')}
      <div class="vs-center">
        ${renderRadarSvg([
          { values: normalizeAi(aiA), color: '#f4b740', fill: 'rgba(244,183,64,0.22)' },
          { values: normalizeAi(aiB), color: '#52d3ff', fill: 'rgba(82,211,255,0.20)' },
        ])}
        <div class="vs-verdict">${esc(edge)}</div>
      </div>
      ${card(b, aiB, '#52d3ff')}
    `;
  }

  function renderPracticeLedger() {
    const rows = [
      {
        slot: 0, name: 'Xan Kriegor', face: 'Xan', accuracy: 1.0, combatStyle: 0.5, strafing: 0.85,
        camping: 0.0, alertness: 0.5, jumpy: true, favWeapon: 'Adaptive (All)', isBoss: true,
      },
      ...state.botsData.practiceRoster.map((r) => ({ ...r, slot: r.slot + 1 })),
    ];

    const k = state.pSortKey, d = state.pSortDir;
    rows.sort((a, b) => {
      const va = a[k], vb = b[k];
      if (typeof va === 'string') return va.localeCompare(vb) * d;
      return (Number(va) - Number(vb)) * d;
    });

    const fmtVal = (v) => `<td class="td-num ${v > 0.25 ? 'td-pos' : (v < -0.1 ? 'td-neg' : '')}">${v >= 0 ? '+' : ''}${v.toFixed(2)}</td>`;
    $('#practiceBody').innerHTML = rows.map((r) => {
      const mismatch = !r.isBoss && r.name.toLowerCase() !== r.face.toLowerCase();
      return `
        <tr>
          <td class="td-num" style="color:var(--dim)">${r.isBoss ? 'BOSS' : String(r.slot).padStart(2, '0')}</td>
          <td><strong>${esc(r.name)}</strong>${mismatch ? '<span class="mismatch-pill" title="Official GOTY User.ini name/face mismatch">Alias Face</span>' : ''}</td>
          <td>${esc(r.face)}</td>
          ${fmtVal(r.accuracy)}
          ${fmtVal(r.combatStyle)}
          ${fmtVal(r.strafing)}
          <td class="td-num">${r.camping.toFixed(2)}</td>
          ${fmtVal(r.alertness)}
          <td class="td-num">${r.jumpy ? '<span style="color:var(--gold-2)">YES</span>' : '<span style="color:var(--dim)">—</span>'}</td>
          <td>${esc(r.favWeapon)}</td>
          <td><button class="btn btn-ghost btn-xs" data-inspect-face="${esc(r.face)}" type="button">3D →</button></td>
        </tr>
      `;
    }).join('');
  }

  /* ==================== EXTRAS (VOICE, YOUTUBE FACADE & COPY) ==================== */
  function voicePackKey(label) {
    const s = String(label || '').toLowerCase();
    if (s.includes('boss') || s.includes('xan')) return 'boss';
    if (s.includes('female one') || s.includes('female1')) return 'female1';
    if (s.includes('female two') || s.includes('female2')) return 'female2';
    if (s.includes('male one') || s.includes('male1')) return 'male1';
    return 'male2';
  }

  function playCurrentBotVoice(advance = false) {
    const bot = state.byId.get(state.selectedId);
    if (!bot || !state.voiceMap) return;
    const key = voicePackKey(bot.voicePack);
    const lines = state.voiceMap.get(key) || [];
    if (!lines.length) return;
    let idx = state.voiceCursor.get(key) || 0;
    if (advance) {
      idx = (idx + 1) % lines.length;
      state.voiceCursor.set(key, idx);
    }
    const line = lines[idx];
    $('#dosTauntText').textContent = `“${line.text}”`;
    if (state.voiceAudio) {
      state.voiceAudio.pause();
      state.voiceAudio = null;
    }
    const audio = new Audio(`../../sounds/ut99/${line.audio}`);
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

  function initExtras() {
    $('#btnPlayTaunt')?.addEventListener('click', () => playCurrentBotVoice(false));
    $('#btnNextTaunt')?.addEventListener('click', () => playCurrentBotVoice(true));
    $('#playYoutubeBtn').addEventListener('click', () => {
      $('#videoFacade').innerHTML = '<iframe src="https://www.youtube-nocookie.com/embed/q_0QLPgdxqE?autoplay=1&rel=0" title="What Unreal Tournament Bots Actually Think" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>';
    });

    $$('[data-copy]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const lbl = btn.querySelector('[data-copy-label]') || btn;
        const orig = lbl.textContent;
        try {
          await navigator.clipboard.writeText(btn.dataset.copy);
          lbl.textContent = 'Copied ✓';
        } catch {
          lbl.textContent = 'Copy manually';
        }
        setTimeout(() => { lbl.textContent = orig; }, 1600);
      });
    });
  }

  init();
})();
