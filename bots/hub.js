/* Unreal Bot Observatory Hub — 6-Era Interactive Controller */
(() => {
  "use strict";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) =>
    String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  const ERA_META = {
    unreal: { btnClass: "btn-mint",   desc: "All 20 classic 1998 DM bots plus 30 iconic Single-Player ScriptedPawn monsters from Unreal Gold & Return to Na Pali — Skaarj, Titan, Queen, Warlord, Krall & Brute in animated UE1 vertex morphs.", quick: [["3D Studio", "unreal/#studio"], ["Brain Lab", "unreal/#brain-lab"], ["Bestiary", "unreal/#yearbook"]] },
    ut99:   { btnClass: "btn-gold",   desc: "All 67 original 1999 Unreal Tournament characters across 5 LODMesh classes, our live Loque vs. Xan Deck16 DDMind telemetry replay, playable voice taunts, and the UT99 Bot.uc Brain Lab.", quick: [["Mind Replay", "ut99/#mind-replay"], ["Brain Lab", "ut99/#brain-lab"], ["Yearbook", "ut99/#yearbook"]] },
    ut2003: { btnClass: "btn-violet", desc: "49 unique skeletal fighters across Juggernauts, Mercenaries, Nightmares, Robots, Egyptians & Aliens — with authentic UE2 PlayerPictures portraits, 7 voice packs, and SquadAI Brain Lab.", quick: [["3D Studio", "ut2003/#studio"], ["Brain Lab", "ut2003/#brain-lab"], ["Yearbook", "ut2003/#yearbook"]] },
    ut2004: { btnClass: "btn-cyan",   desc: "88 unique champions including Malcolm, Xan, Skaarj Hybrids, Gen Mo'Kai, Cybernetics & ECE teams — full animated skeletal meshes, 7 voice packs, and Onslaught ONSSquadAI Brain Lab.", quick: [["3D Studio", "ut2004/#studio"], ["Brain Lab", "ut2004/#brain-lab"], ["Yearbook", "ut2004/#yearbook"]] },
    ut3:    { btnClass: "btn-ember",  desc: "All 76 Unreal Tournament 3 warriors assembled live from 138 modular UE3 armor parts (Head, Torso, Arms, Thighs, Boots & Helmet) with 13 voice packs and Warfare UTBot.uc Brain Lab.", quick: [["3D Studio", "ut3/#studio"], ["Brain Lab", "ut3/#brain-lab"], ["Yearbook", "ut3/#yearbook"]] },
    ut4:    { btnClass: "btn-emerald",desc: "All 57 unique pre-alpha UT4 contenders across Thunder Crash, Black Legion, Iron Skull & Iron Guard — UE4 skeletal meshes, 8 voice packs, and native C++ UTBot.cpp Wall-Dodge Brain Lab.", quick: [["3D Studio", "ut4/#studio"], ["Brain Lab", "ut4/#brain-lab"], ["Yearbook", "ut4/#yearbook"]] },
  };

  let curAudio = null;
  function playAudio(url) {
    if (!url) return;
    try {
      if (curAudio) { curAudio.pause(); curAudio = null; }
      curAudio = new Audio(url);
      curAudio.volume = 0.85;
      curAudio.play().catch(() => {});
    } catch { /* ignore */ }
  }

  function hexToRgbStr(hex) {
    const h = String(hex || "#f4b740").replace("#", "");
    const n = parseInt(h.length === 3 ? h.replace(/(.)/g, "$1$1") : h, 16);
    return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
  }

  Promise.all([
    fetch("data/hub-index.json").then((r) => r.json()),
    fetch("data/legends.json").then((r) => r.json()),
  ])
    .then(([hub, legData]) => {
      initTotals(hub);
      initHeroStage(hub.heroRoster || []);
      initPortals(hub.eras || []);
      initSearch(hub.eras || [], hub.bots || []);
      initLegends(legData.legends || []);
      initComparator(hub.eras || [], hub.bots || []);
    })
    .catch((err) => {
      console.error("Bot Hub load failed:", err);
    });

  function initTotals(hub) {
    const t = hub.totals || {};
    if ($("#combBots")) $("#combBots").textContent = String(t.bots || 387);
    if ($("#combMeshes")) $("#combMeshes").textContent = String(t.meshes || 251);
    if ($("#combVoices")) $("#combVoices").textContent = String(t.voicePacks || 57);
  }

  /* ---- 1. LIVE 6-ERA 3D HERO STAGE ---- */
  function initHeroStage(roster) {
    if (!roster.length) return;
    const canvas = $("#hubGlCanvas");
    const card = $("#heroStageCard");
    const switcher = $("#stageSwitcher");
    let stage = null;
    const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (canvas && window.UTBotStage) {
      stage = new window.UTBotStage(canvas, {
        assetBase: "ut99/",
        initialYaw: -0.35,
        initialPitch: 0.08,
        turntable: !reduceMotion,
        turntableSpeed: 0.34,
        mode: 0,
      });
    }

    let activeIdx = Math.min(1, roster.length - 1); // Start on UT99 Xan (index 1) or first
    function selectHero(idx) {
      const h = roster[idx];
      if (!h) return;
      activeIdx = idx;
      if (card) {
        card.style.setProperty("--stage-accent", h.accent);
        card.style.setProperty("--stage-rgb", hexToRgbStr(h.accent));
      }
      if ($("#stageEraTag")) $("#stageEraTag").textContent = `${h.year} · ${h.eraLabel}`;
      if ($("#stageBotName")) $("#stageBotName").textContent = h.name;
      if ($("#stageBotSub")) $("#stageBotSub").textContent = `${h.team || h.eraLabel} · ${h.classification || "3D Specimen"}`;
      if ($("#stageBotLink")) $("#stageBotLink").href = h.href;
      if ($("#btnHubVoice")) {
        $("#btnHubVoice").disabled = !h.sampleVoice;
        $("#btnHubVoice").title = h.sampleVoice ? `Play: "${h.sampleVoice.text}"` : "No voice sample";
      }
      $$(".stage-era-pill", switcher).forEach((b, i) => b.classList.toggle("is-active", i === idx));

      if (stage) {
        stage.loadBot(h, h.assetBase);
      }
    }

    if (switcher) {
      switcher.innerHTML = roster
        .map(
          (h, i) => `
          <button type="button" class="stage-era-pill" data-hidx="${i}" style="--pill-accent:${esc(h.accent)}" title="${esc(h.eraLabel)} — ${esc(h.name)}">
            ${esc(h.era === "unreal" ? "1998" : h.era.toUpperCase())}
          </button>`
        )
        .join("");
      $$(".stage-era-pill", switcher).forEach((b) =>
        b.addEventListener("click", () => selectHero(Number(b.dataset.hidx)))
      );
    }

    $$("[data-hmode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!stage) return;
        stage.setMode(Number(btn.dataset.hmode));
        $$("[data-hmode]").forEach((x) => x.classList.toggle("is-active", x === btn));
      });
    });

    if ($("#btnHubVoice")) {
      $("#btnHubVoice").addEventListener("click", () => {
        const h = roster[activeIdx];
        if (h && h.sampleVoice && h.sampleVoice.audio) {
          playAudio(h.sampleVoice.audio);
        }
      });
    }

    selectHero(activeIdx);
  }

  /* ---- 2. 6-ERA PORTAL GRID ---- */
  function initPortals(eras) {
    const grid = $("#portalGrid");
    if (!grid) return;
    grid.innerHTML = eras
      .map((e) => {
        const meta = ERA_META[e.id] || { btnClass: "btn-gold", desc: "", quick: [] };
        const thumbsHtml = (e.thumbs || [])
          .map(
            (th) => `
            <a class="pthumb" href="${esc(e.id)}/#bot=${esc(th.id)}" title="Inspect ${esc(th.name)} in 3D">
              <img src="${esc(th.portrait)}" alt="${esc(th.name)}" loading="lazy" width="96" height="96">
              <span>${esc(th.name)}</span>
            </a>`
          )
          .join("");
        const pillsHtml = (e.topTeams || [])
          .map((t) => `<span class="mpill">${esc(t.name)} (${t.count})</span>`)
          .join("");
        const quickHtml = meta.quick.map(([lbl, href]) => `<a href="${esc(href)}">${esc(lbl)}</a>`).join("");
        return `
          <article class="portal-card portal-${esc(e.id)}">
            <div class="portal-top">
              <span class="portal-era">${esc(e.year)} · ${esc(e.engine)}</span>
              <a class="portal-badge" href="${esc(e.toolkit)}">${esc(e.toolkitName)} ↗</a>
            </div>
            <div>
              <h2 class="portal-title">${esc(e.label)} <span>Bot Lab</span></h2>
              <p class="portal-desc">${esc(meta.desc)}</p>
            </div>
            <div class="portal-thumbs">${thumbsHtml}</div>
            <div class="portal-kpis">
              <div class="pkpi"><div class="pkpi-v">${e.count}</div><div class="pkpi-k">${e.id === "unreal" ? "Specimens" : "Bots"}</div></div>
              <div class="pkpi"><div class="pkpi-v">${e.meshCount}</div><div class="pkpi-k">3D Meshes</div></div>
              <div class="pkpi"><div class="pkpi-v">${e.teamCount}</div><div class="pkpi-k">Factions</div></div>
              <div class="pkpi"><div class="pkpi-v">${e.voicePacks}</div><div class="pkpi-k">Voices</div></div>
            </div>
            <div class="portal-modes">${pillsHtml}</div>
            <div class="portal-foot">
              <a class="btn ${meta.btnClass} btn-lg" href="${esc(e.id)}/">Launch ${esc(e.short)} →</a>
              <div class="portal-quick">${quickHtml}</div>
            </div>
          </article>`;
      })
      .join("");
  }

  /* ---- 3. GLOBAL CROSS-ERA SEARCH ---- */
  function initSearch(eras, bots) {
    const input = $("#uniSearch");
    const clearBtn = $("#uniClear");
    const pillsWrap = $("#eraFilterPills");
    const resultsWrap = $("#uniResults");
    if (!resultsWrap) return;

    let eraFilter = "all";
    const eraPills = [{ id: "all", label: `All (${bots.length})`, accent: "#f4b740" }].concat(
      eras.map((e) => ({ id: e.id, label: `${e.short} (${e.count})`, accent: e.accent }))
    );

    if (pillsWrap) {
      pillsWrap.innerHTML = eraPills
        .map(
          (p) =>
            `<button type="button" class="ef-pill${p.id === "all" ? " is-active" : ""}" data-ef="${esc(p.id)}" style="--ef-accent:${esc(p.accent)}">${esc(p.label)}</button>`
        )
        .join("");
      $$(".ef-pill", pillsWrap).forEach((b) =>
        b.addEventListener("click", () => {
          eraFilter = b.dataset.ef;
          $$(".ef-pill", pillsWrap).forEach((x) => x.classList.toggle("is-active", x === b));
          renderResults();
        })
      );
    }

    // Featured default sample (iconic picks across all 6 eras when search box is empty)
    const FEATURED_KEYS = [
      "unreal:sp-skaarj-warrior", "unreal:sp-titan", "ut99:boss-boss-xan", "ut99:commando-goth-grail",
      "ut2003:gorge", "ut2003:malcolm", "ut2004:malcolm", "ut2004:xan",
      "ut3:reaper", "ut3:akasha", "ut4:ironskull-garog", "ut4:blacklegion-loque",
    ];
    const byKey = new Map(bots.map((b) => [`${b.era}:${b.id}`, b]));
    const defaultList = FEATURED_KEYS.map((k) => byKey.get(k)).filter(Boolean);

    function renderResults() {
      const q = (input ? input.value : "").trim().toLowerCase();
      if (clearBtn) clearBtn.hidden = !q;

      let pool = eraFilter === "all" ? bots : bots.filter((b) => b.era === eraFilter);
      let hits;
      if (!q) {
        hits = eraFilter === "all" ? defaultList : pool.slice(0, 12);
      } else {
        const toks = q.split(/\s+/).filter(Boolean);
        hits = pool
          .filter((b) => {
            const hay = `${b.name} ${b.team} ${b.eraLabel} ${b.classification} ${b.favWeapon} ${b.bio}`.toLowerCase();
            return toks.every((t) => hay.includes(t));
          })
          .slice(0, 36);
      }

      if (!hits.length) {
        resultsWrap.innerHTML = `<div style="grid-column:1/-1;padding:24px;text-align:center;color:var(--muted);">No characters or monsters matched "${esc(q)}". Try Malcolm, Skaarj, Xan, Loque, Reaper, or Shock Rifle.</div>`;
        return;
      }

      resultsWrap.innerHTML = hits
        .map(
          (b) => `
          <a class="sres" href="${esc(b.href)}" style="--res-accent:${esc(b.accent)}">
            <img src="${esc(b.portrait)}" alt="${esc(b.name)}" loading="lazy" width="56" height="56">
            <div class="sres-meta">
              <div class="sres-top">
                <span class="sres-era">${esc(b.eraLabel)} · ${b.year}</span>
              </div>
              <div class="sres-name">${esc(b.name)}</div>
              <div class="sres-sub">${esc(b.team)} · ${esc(b.favWeapon)}</div>
            </div>
          </a>`
        )
        .join("");
    }

    if (input) input.addEventListener("input", renderResults);
    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        input.value = "";
        input.focus();
        renderResults();
      });
    }
    renderResults();
  }

  /* ---- 4. RETURNING LEGENDS LINEAGE TRACKER ---- */
  function initLegends(legends) {
    const grid = $("#legendsGrid");
    if (!grid) return;
    grid.innerHTML = legends
      .map(
        (lg) => `
        <article class="legend-card" style="--lg-accent:${esc(lg.accent)}">
          <div class="legend-head">
            <div>
              <h3 class="legend-name">${esc(lg.name)}</h3>
              <div class="legend-epi">${esc(lg.epithet)}</div>
            </div>
            <span class="legend-span">${esc(lg.span)} · ${lg.eraCount} Eras</span>
          </div>
          <p class="legend-blurb">${esc(lg.blurb)}</p>
          <div class="legend-strip">
            ${(lg.appearances || [])
              .map(
                (a) => `
                <a class="leg-app" href="${esc(a.href)}" style="--app-accent:${esc(a.accent)}" title="Inspect ${esc(a.name)} (${esc(a.eraLabel)}) in 3D">
                  <div class="leg-app-era"><span>${esc(a.eraLabel)}</span><span>${a.year}</span></div>
                  <img src="${esc(a.portrait)}" alt="${esc(a.name)} (${esc(a.eraLabel)})" loading="lazy" width="120" height="120">
                  <div class="leg-app-name">${esc(a.name)}</div>
                  <div class="leg-app-team">${esc(a.team)}</div>
                </a>`
              )
              .join("")}
          </div>
        </article>`
      )
      .join("");
  }

  /* ---- 5. CROSS-ERA VERSUS COMPARATOR ---- */
  function initComparator(eras, bots) {
    const selEraA = $("#vsEraA");
    const selBotA = $("#vsBotA");
    const selEraB = $("#vsEraB");
    const selBotB = $("#vsBotB");
    if (!selEraA || !selBotA || !selEraB || !selBotB) return;

    const byEra = new Map(eras.map((e) => [e.id, bots.filter((b) => b.era === e.id)]));

    function fillEraSelect(sel, defaultEra) {
      sel.innerHTML = eras.map((e) => `<option value="${esc(e.id)}"${e.id === defaultEra ? " selected" : ""}>${esc(e.short)} (${e.year})</option>`).join("");
    }
    function fillBotSelect(sel, eraId, defaultBotId) {
      const list = byEra.get(eraId) || [];
      sel.innerHTML = list
        .map((b) => `<option value="${esc(b.id)}"${b.id === defaultBotId ? " selected" : ""}>${esc(b.name)} — ${esc(b.team)}</option>`)
        .join("");
    }

    fillEraSelect(selEraA, "ut99");
    fillBotSelect(selBotA, "ut99", "boss-boss-xan");
    fillEraSelect(selEraB, "ut2004");
    fillBotSelect(selBotB, "ut2004", "malcolm");

    let curA = null;
    let curB = null;

    const AXES = [
      ["accuracy", "Accuracy"],
      ["aggression", "Aggression"],
      ["tactics", "Tactics"],
      ["mobility", "Mobility"],
      ["awareness", "Awareness"],
    ];

    function drawRadar(a, b) {
      const svg = $("#vsRadar");
      if (!svg) return;
      const cx = 130, cy = 130, R = 92;
      const pt = (i, r) => {
        const ang = -Math.PI / 2 + (i * Math.PI * 2) / AXES.length;
        return [cx + Math.cos(ang) * r, cy + Math.sin(ang) * r];
      };
      const rings = [0.25, 0.5, 0.75, 1.0]
        .map((f) => {
          const pts = AXES.map((_, i) => pt(i, R * f).map((v) => v.toFixed(1)).join(",")).join(" ");
          return `<polygon points="${pts}" fill="none" stroke="rgba(255,255,255,0.10)" stroke-width="1"/>`;
        })
        .join("");
      const spokes = AXES.map(([, lbl], i) => {
        const [x, y] = pt(i, R);
        const [lx, ly] = pt(i, R + 19);
        return `
          <line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="rgba(255,255,255,0.10)" stroke-width="1"/>
          <text x="${lx.toFixed(1)}" y="${(ly + 3).toFixed(1)}" text-anchor="middle" fill="#9fb0cc" font-family="JetBrains Mono,monospace" font-size="9.5">${lbl.toUpperCase()}</text>`;
      }).join("");

      const poly = (bot, stroke) => {
        const pts = AXES.map(([k], i) => pt(i, R * Math.max(0.08, bot.stats[k] || 0.5)).map((v) => v.toFixed(1)).join(",")).join(" ");
        return `<polygon points="${pts}" fill="${stroke}" fill-opacity="0.22" stroke="${stroke}" stroke-width="2.2"/>`;
      };

      svg.innerHTML = rings + spokes + poly(a, a.accent) + poly(b, b.accent);
    }

    function updateCompare() {
      const listA = byEra.get(selEraA.value) || [];
      const listB = byEra.get(selEraB.value) || [];
      curA = listA.find((x) => x.id === selBotA.value) || listA[0];
      curB = listB.find((x) => x.id === selBotB.value) || listB[0];
      if (!curA || !curB) return;

      $("#vsLeftCard").style.setProperty("--vf-accent", curA.accent);
      $("#vsRightCard").style.setProperty("--vf-accent", curB.accent);

      const renderProf = (el, b) => {
        el.innerHTML = `
          <img src="${esc(b.portrait)}" alt="${esc(b.name)}" width="84" height="84">
          <div>
            <div class="vs-p-name">${esc(b.name)}</div>
            <div class="vs-p-era">${esc(b.eraLabel)} (${b.year}) · ${esc(b.team)}</div>
            <div class="vs-p-wpn">Fav Weapon: <strong>${esc(b.favWeapon)}</strong></div>
          </div>`;
      };
      renderProf($("#vsProfA"), curA);
      renderProf($("#vsProfB"), curB);
      $("#vsBioA").textContent = curA.bio || "Tournament combatant.";
      $("#vsBioB").textContent = curB.bio || "Tournament combatant.";
      $("#vsLinkA").href = curA.href;
      $("#vsLinkB").href = curB.href;
      $("#vsVoiceA").disabled = !curA.sampleAudio;
      $("#vsVoiceB").disabled = !curB.sampleAudio;

      drawRadar(curA, curB);

      const bars = $("#vsBars");
      if (bars) {
        bars.innerHTML = AXES.map(([k, lbl]) => {
          const va = Math.round((curA.stats[k] || 0) * 100);
          const vb = Math.round((curB.stats[k] || 0) * 100);
          return `
            <div class="vs-bar-row">
              <div class="vs-bar-head">
                <span style="color:${esc(curA.accent)}">${va}%</span>
                <span>${lbl.toUpperCase()}</span>
                <span style="color:${esc(curB.accent)}">${vb}%</span>
              </div>
              <div class="vs-bar-track">
                <div class="vs-bar-l"><i style="width:${va}%;background:${esc(curA.accent)}"></i></div>
                <div class="vs-bar-r"><i style="width:${vb}%;background:${esc(curB.accent)}"></i></div>
              </div>
            </div>`;
        }).join("");
      }
    }

    selEraA.addEventListener("change", () => { fillBotSelect(selBotA, selEraA.value, ""); updateCompare(); });
    selEraB.addEventListener("change", () => { fillBotSelect(selBotB, selEraB.value, ""); updateCompare(); });
    selBotA.addEventListener("change", updateCompare);
    selBotB.addEventListener("change", updateCompare);
    $("#vsVoiceA").addEventListener("click", () => curA && playAudio(curA.sampleAudio));
    $("#vsVoiceB").addEventListener("click", () => curB && playAudio(curB.sampleAudio));

    updateCompare();
  }
})();
