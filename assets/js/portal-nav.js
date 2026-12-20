/* bustacell.github.io — Universal Portal Switcher Drawer & ⌘K / ~ Warp Palette
 * Shared across all public pages. Intentionally excludes unlisted dashboards (/insights, /youtube).
 */
(() => {
  "use strict";

  const body = document.body;
  const CURRENT = body.dataset.portalPage || "";
  const ROOT = (body.dataset.portalRoot !== undefined ? body.dataset.portalRoot : "./");

  const url = (rel) => ROOT + rel;

  const PORTALS = [
    {
      id: "toolkit",
      featured: true,
      kicker: "ALL 6 ERAS LIVE · MIT OPEN SOURCE",
      title: "Unreal AI Toolkits",
      desc: "Six open-source AI toolkits spanning Unreal (1998), flagship UT99, UT2003, UT2004, UT3 & zero-install UT4 — maps, frag movies, Blender & package parsers.",
      href: url("toolkit/"),
      accent: "#f4b740",
      sublinks: [
        { label: "Unreal · NEW", href: url("toolkit/unreal/"), id: "toolkit-unreal", accent: "#7fe3c8" },
        { label: "UT99 · Flagship", href: url("toolkit/ut99/"), id: "toolkit-ut99", accent: "#f4b740" },
        { label: "UT2003 · UE2", href: url("toolkit/ut2003/"), id: "toolkit-ut2003", accent: "#b57dff" },
        { label: "UT2004 · UE2", href: url("toolkit/ut2004/"), id: "toolkit-ut2004", accent: "#38b6ff" },
        { label: "UT3 · NEW", href: url("toolkit/ut3/"), id: "toolkit-ut3", accent: "#ff7b29" },
        { label: "UT4 · UE4", href: url("toolkit/ut4/"), id: "toolkit-ut4", accent: "#2ee68a" },
      ],
      keywords: "toolkit toolkits unreal ut99 ut2003 ut2004 ut3 ut4 ai claude code codex frag movie blender mapgen bot-film download zip releases",
    },
    {
      id: "home",
      featured: true,
      kicker: "PORTAL · OBSERVATORY HUB",
      title: "bustacell.github.io",
      desc: "Interactive 3D holographic Unreal stage, all 6 AI Toolkits, 433-map blueprint deck, 387 WebGL bots, 182-track 6-era Audio Observatory, and ~ / ⌘K Commander.",
      href: url(""),
      accent: "#38b6ff",
      keywords: "home portal hub main landing 3d hologram observatory",
    },
    {
      id: "map-atlas",
      kicker: "01 · 433 MAPS · ALL 6 ERAS",
      title: "Map Atlas",
      desc: "2D CAD blueprints, WebGL 3D architectural views, campaign world maps, Warfare & Onslaught links, bot nav graphs, and SVG/PNG exports across all 6 Unreal eras.",
      href: url("map-atlas/"),
      accent: "#38b6ff",
      sublinks: [
        { label: "Unreal · 103", href: url("map-atlas/unreal/"), id: "map-atlas-unreal", accent: "#7fe3c8" },
        { label: "UT99 · 64", href: url("map-atlas/ut99/"), id: "map-atlas-ut99", accent: "#f4b740" },
        { label: "UT2003 · 53", href: url("map-atlas/ut2003/"), id: "map-atlas-ut2003", accent: "#b57dff" },
        { label: "UT2004 · 119", href: url("map-atlas/ut2004/"), id: "map-atlas-ut2004", accent: "#38b6ff" },
        { label: "UT3 · 62", href: url("map-atlas/ut3/"), id: "map-atlas-ut3", accent: "#ff7b29" },
        { label: "UT4 · 32", href: url("map-atlas/ut4/"), id: "map-atlas-ut4", accent: "#2ee68a" },
      ],
      keywords: "map atlas blueprint floor plan 3d svg png unreal 1998 na pali nyleve sunspire vortex2 ut99 ut2003 ut2004 ut3 ut4 deck16 face asbestos anubis torlan coret heatray suspense warfare outpost23 chill flag run",
    },
    {
      id: "bots",
      kicker: "02 · 387 SPECIMENS · ALL 6 ERAS",
      title: "Bot Observatory",
      desc: "All 387 character entries & Na Pali monsters in animated WebGL 3D, playable voice taunts, Returning Legends, 6 AI Brain Labs, and Loque vs. Xan Mind Replay.",
      href: url("bots/"),
      accent: "#ff8c38",
      sublinks: [
        { label: "Unreal · 50", href: url("bots/unreal/"), id: "bots-unreal", accent: "#7fe3c8" },
        { label: "UT99 · 67", href: url("bots/ut99/"), id: "bots-ut99", accent: "#f4b740" },
        { label: "UT2003 · 49", href: url("bots/ut2003/"), id: "bots-ut2003", accent: "#b57dff" },
        { label: "UT2004 · 88", href: url("bots/ut2004/"), id: "bots-ut2004", accent: "#38b6ff" },
        { label: "UT3 · 76", href: url("bots/ut3/"), id: "bots-ut3", accent: "#ff7b29" },
        { label: "UT4 · 57", href: url("bots/ut4/"), id: "bots-ut4", accent: "#2ee68a" },
      ],
      keywords: "bots yearbook bestiary skaarj xan loque malcolm brock lauren gorge reaper akasha garog krall titan ddmind deck16 brain lab 3d lodmesh voices taunts",
    },
    {
      id: "sounds",
      kicker: "03 · 182 TRACKS · ALL 6 ERAS",
      title: "Audio Observatory",
      desc: "All 182 unique soundtracks (.umx, .ogg, .upk & .pak), Theme Evolution A/B Lab, 8-voice Cross-Era Announcer Showdown, 48 Voice Packs (957 lines) & 101 Weapon SFX.",
      href: url("sounds/"),
      accent: "#f472b6",
      sublinks: [
        { label: "Unreal · 48", href: url("sounds/unreal/"), id: "sounds-unreal", accent: "#7fe3c8" },
        { label: "UT99 · 27", href: url("sounds/ut99/"), id: "sounds-ut99", accent: "#f4b740" },
        { label: "UT2003 · 35", href: url("sounds/ut2003/"), id: "sounds-ut2003", accent: "#b57dff" },
        { label: "UT2004 · 64", href: url("sounds/ut2004/"), id: "sounds-ut2004", accent: "#38b6ff" },
        { label: "UT3 · 28", href: url("sounds/ut3/"), id: "sounds-ut3", accent: "#ff7b29" },
        { label: "UT4 · 14", href: url("sounds/ut4/"), id: "sounds-ut4", accent: "#2ee68a" },
      ],
      keywords: "sounds audio music ost soundtrack umx ogg foregone destruction dusk horizon godown kevin riepl jesper kyd rom di prisco announcer monster kill sexy evil voice packs fft",
    },
    {
      id: "discords",
      kicker: "04 · 20 SERVERS",
      title: "UT99 Discords",
      desc: "Verified permanent invites to OldUnreal, UT99.org, PassionateGaming, PlayUnreal, BunnyTrack, Siege, and more.",
      href: url("discords/"),
      accent: "#6c7aff",
      keywords: "discords community servers oldunreal ut99org bunnytrack siege assault invites",
    },
  ];

  const QUICK_JUMPS = [
    { group: "Direct Jumps", title: "50 Caps, One Race · 150 Flag Runs (3 Heats of 50)", sub: "/50-caps-one-race/", href: url("50-caps-one-race/"), accent: "#f4b740", keywords: "50 caps one race ctf flag w00t bolt duku telemetry 3d eatsleeput" },
    { group: "Direct Jumps", title: "Unreal (1998) Map Atlas · NyLeve (NyLeve's Falls)", sub: "/map-atlas/unreal/#map=nyleve", href: url("map-atlas/unreal/#map=nyleve"), accent: "#7fe3c8", keywords: "unreal 1998 nyleve falls na pali campaign map" },
    { group: "Direct Jumps", title: "Unreal (1998) Map Atlas · TheSunspire", sub: "/map-atlas/unreal/#map=thesunspire", href: url("map-atlas/unreal/#map=thesunspire"), accent: "#7fe3c8", keywords: "unreal 1998 sunspire tower skaarj campaign map" },
    { group: "Direct Jumps", title: "Unreal (1998) Map Atlas · DmDeck16 (Original 1998)", sub: "/map-atlas/unreal/#map=dmdeck16", href: url("map-atlas/unreal/#map=dmdeck16"), accent: "#7fe3c8", keywords: "unreal 1998 dmdeck16 deck16 original deathmatch map" },
    { group: "Direct Jumps", title: "UT99 Map Atlas · CTF-Face (Facing Worlds)", sub: "/map-atlas/ut99/#map=ctf-face", href: url("map-atlas/ut99/#map=ctf-face"), accent: "#f4b740", keywords: "ut99 ctf-face facing worlds sniper towers map" },
    { group: "Direct Jumps", title: "UT99 Map Atlas · DM-Deck16][", sub: "/map-atlas/ut99/#map=dm-deck16-2", href: url("map-atlas/ut99/#map=dm-deck16-2"), accent: "#f4b740", keywords: "ut99 dm-deck16 deck16 acid pit map" },
    { group: "Direct Jumps", title: "UT2003 Map Atlas · DM-Asbestos", sub: "/map-atlas/ut2003/#map=dm-asbestos", href: url("map-atlas/ut2003/#map=dm-asbestos"), accent: "#b57dff", keywords: "ut2003 dm-asbestos asbestos ue2 map" },
    { group: "Direct Jumps", title: "UT2003 Map Atlas · BR-Anubis", sub: "/map-atlas/ut2003/#map=br-anubis", href: url("map-atlas/ut2003/#map=br-anubis"), accent: "#b57dff", keywords: "ut2003 br-anubis anubis bombing run" },
    { group: "Direct Jumps", title: "UT2003 Map Atlas · CTF-Face3", sub: "/map-atlas/ut2003/#map=ctf-face3", href: url("map-atlas/ut2003/#map=ctf-face3"), accent: "#b57dff", keywords: "ut2003 ctf-face3 face3 facing worlds" },
    { group: "Direct Jumps", title: "UT2004 Map Atlas · ONS-Torlan", sub: "/map-atlas/ut2004/#map=ons-torlan", href: url("map-atlas/ut2004/#map=ons-torlan"), accent: "#38b6ff", keywords: "ut2004 ons-torlan torlan onslaught" },
    { group: "Direct Jumps", title: "UT2004 Map Atlas · DM-Rankin", sub: "/map-atlas/ut2004/#map=dm-rankin", href: url("map-atlas/ut2004/#map=dm-rankin"), accent: "#38b6ff", keywords: "ut2004 dm-rankin rankin duel" },
    { group: "Direct Jumps", title: "UT3 Map Atlas · DM-Deck", sub: "/map-atlas/ut3/#map=dm-deck", href: url("map-atlas/ut3/#map=dm-deck"), accent: "#ff7b29", keywords: "ut3 ue3 dm-deck deck acid pit map" },
    { group: "Direct Jumps", title: "UT3 Map Atlas · WAR-Torlan", sub: "/map-atlas/ut3/#map=war-torlan", href: url("map-atlas/ut3/#map=war-torlan"), accent: "#ff7b29", keywords: "ut3 ue3 war-torlan torlan warfare nodes vehicles" },
    { group: "Direct Jumps", title: "UT3 Map Atlas · CTF-Coret", sub: "/map-atlas/ut3/#map=ctf-coret", href: url("map-atlas/ut3/#map=ctf-coret"), accent: "#ff7b29", keywords: "ut3 ue3 ctf-coret coret capture the flag" },
    { group: "Direct Jumps", title: "UT4 Map Atlas · DM-Outpost23", sub: "/map-atlas/ut4/#map=dm-outpost23", href: url("map-atlas/ut4/#map=dm-outpost23"), accent: "#2ee68a", keywords: "ut4 ue4 dm-outpost23 outpost23 navmesh" },
    { group: "Direct Jumps", title: "UT4 Map Atlas · CTF-Face", sub: "/map-atlas/ut4/#map=ctf-face", href: url("map-atlas/ut4/#map=ctf-face"), accent: "#2ee68a", keywords: "ut4 ue4 ctf-face facing worlds" },
    { group: "Direct Jumps", title: "Unreal (1998) AI Toolkit · NEW", sub: "/toolkit/unreal/", href: url("toolkit/unreal/"), accent: "#7fe3c8", keywords: "unreal 1998 gold na pali toolkit download start campaign maps" },
    { group: "Direct Jumps", title: "UT99 AI Toolkit · Flagship", sub: "/toolkit/ut99/", href: url("toolkit/ut99/"), accent: "#f4b740", keywords: "ut99 toolkit download start maps frag movie blender" },
    { group: "Direct Jumps", title: "UT2003 AI Toolkit", sub: "/toolkit/ut2003/", href: url("toolkit/ut2003/"), accent: "#b57dff", keywords: "ut2003 toolkit download start maps bot film ue2" },
    { group: "Direct Jumps", title: "UT2004 AI Toolkit", sub: "/toolkit/ut2004/", href: url("toolkit/ut2004/"), accent: "#38b6ff", keywords: "ut2004 toolkit download start maps photo bot film" },
    { group: "Direct Jumps", title: "UT3 AI Toolkit · NEW", sub: "/toolkit/ut3/", href: url("toolkit/ut3/"), accent: "#ff7b29", keywords: "ut3 ue3 black titan toolkit download start warfare maps" },
    { group: "Direct Jumps", title: "UT4 AI Toolkit", sub: "/toolkit/ut4/", href: url("toolkit/ut4/"), accent: "#2ee68a", keywords: "ut4 toolkit download start maps parallax 3d trial" },
    { group: "Direct Jumps", title: "Start here · first steps with an AI agent", sub: "/toolkit/#start", href: url("toolkit/#start"), accent: "#f4b740", keywords: "start here beginner newbie getting started install setup how to begin /start claude code" },
    { group: "Direct Jumps", title: "UT99 AI Toolkit · Latest ZIP Releases", sub: "/toolkit/ut99/#releases", href: url("toolkit/ut99/#releases"), accent: "#f4b740", keywords: "download zip latest release version" },
    { group: "Direct Jumps", title: "Audio Observatory · Theme Evolution A/B Lab (1998–UT4)", sub: "/sounds/#evolution", href: url("sounds/#evolution"), accent: "#f472b6", keywords: "foregone godown mech8 skyward remix theme evolution music" },
    { group: "Direct Jumps", title: "Audio Observatory · Cross-Era Announcer Showdown", sub: "/sounds/#showdown", href: url("sounds/#showdown"), accent: "#f472b6", keywords: "monster kill headshot godlike sexy evil announcer showdown" },
    { group: "Direct Jumps", title: "Audio Lab · Unreal (1998) 48 .UMX & Na Pali Bestiary", sub: "/sounds/unreal/", href: url("sounds/unreal/"), accent: "#7fe3c8", keywords: "unreal 1998 dusk horizon vortex rikers skaarj roar umx music" },
    { group: "Direct Jumps", title: "Audio Lab · UT99 Kill-Streak Lab & 27 .UMX", sub: "/sounds/ut99/#announcer", href: url("sounds/ut99/#announcer"), accent: "#f4b740", keywords: "ut99 monster kill headshot godlike foregone announcer" },
    { group: "Direct Jumps", title: "Audio Lab · UT2003 35 OGG & 4 Announcer Voices", sub: "/sounds/ut2003/", href: url("sounds/ut2003/"), accent: "#b57dff", keywords: "ut2003 kevin riepl starsky partridge sexy evil announcer music" },
    { group: "Direct Jumps", title: "Audio Lab · UT2004 64 Tracks & 5 Announcer Voices", sub: "/sounds/ut2004/", href: url("sounds/ut2004/"), accent: "#38b6ff", keywords: "ut2004 onslaught hyperblast rankin convoy sexy evil announcer music" },
    { group: "Direct Jumps", title: "Audio Lab · UT3 Jesper Kyd, Rom Di Prisco & 15 Voices", sub: "/sounds/ut3/", href: url("sounds/ut3/"), accent: "#ff7b29", keywords: "ut3 jesper kyd rom di prisco darkwalker reaper music announcer" },
    { group: "Direct Jumps", title: "Audio Lab · UT4 Foregone Remake & UE4 Audio", sub: "/sounds/ut4/", href: url("sounds/ut4/"), accent: "#2ee68a", keywords: "ut4 foregone godown district theta mekalopolis announcer music" },
    { group: "Direct Jumps", title: "Bot Lab · Unreal (1998) Skaarj Warrior & Bestiary", sub: "/bots/unreal/#bot=sp-skaarj-warrior", href: url("bots/unreal/#bot=sp-skaarj-warrior"), accent: "#7fe3c8", keywords: "unreal 1998 skaarj titan queen monster bestiary bot" },
    { group: "Direct Jumps", title: "Bot Lab · UT99 Loque vs. Xan Mind Replay", sub: "/bots/ut99/#mind-replay", href: url("bots/ut99/#mind-replay"), accent: "#f4b740", keywords: "ut99 loque xan mind replay ddmind bot" },
    { group: "Direct Jumps", title: "Bot Lab · UT2003 Gorge & Skeletal Roster (49)", sub: "/bots/ut2003/#bot=gorge", href: url("bots/ut2003/#bot=gorge"), accent: "#b57dff", keywords: "ut2003 gorge juggernaut skeletal bot" },
    { group: "Direct Jumps", title: "Bot Lab · UT2004 Malcolm & Onslaught AI (88)", sub: "/bots/ut2004/#bot=malcolm", href: url("bots/ut2004/#bot=malcolm"), accent: "#38b6ff", keywords: "ut2004 malcolm xan onslaught bot" },
    { group: "Direct Jumps", title: "Bot Lab · UT3 Reaper Modular Armor (76)", sub: "/bots/ut3/#bot=reaper", href: url("bots/ut3/#bot=reaper"), accent: "#ff7b29", keywords: "ut3 reaper akasha ronin necris krall bot" },
    { group: "Direct Jumps", title: "Bot Lab · UT4 Iron Skull Garog & C++ UTBot (57)", sub: "/bots/ut4/#bot=ironskull-garog", href: url("bots/ut4/#bot=ironskull-garog"), accent: "#2ee68a", keywords: "ut4 garog skaarj loque malcolm cpp utbot" },
    { group: "Direct Jumps", title: "Bot Observatory · Returning Legends (1998–UT4)", sub: "/bots/#legends", href: url("bots/#legends"), accent: "#ff8c38", keywords: "returning legends malcolm xan lauren loque evolution" },
    { group: "External", title: "Unreal AI Toolkit on GitHub", sub: "github.com/bustacell/unreal-ai-toolkit", href: "https://github.com/bustacell/unreal-ai-toolkit", external: true, accent: "#7fe3c8", keywords: "github repo source mit code unreal 1998" },
    { group: "External", title: "UT99 AI Toolkit on GitHub", sub: "github.com/bustacell/ut99-ai-toolkit", href: "https://github.com/bustacell/ut99-ai-toolkit", external: true, accent: "#f4b740", keywords: "github repo source mit code ut99" },
    { group: "External", title: "UT2003 AI Toolkit on GitHub", sub: "github.com/bustacell/ut2003-ai-toolkit", href: "https://github.com/bustacell/ut2003-ai-toolkit", external: true, accent: "#b57dff", keywords: "github repo source mit code ut2003" },
    { group: "External", title: "UT2004 AI Toolkit on GitHub", sub: "github.com/bustacell/ut2004-ai-toolkit", href: "https://github.com/bustacell/ut2004-ai-toolkit", external: true, accent: "#38b6ff", keywords: "github repo source mit code ut2004" },
    { group: "External", title: "UT3 AI Toolkit on GitHub", sub: "github.com/bustacell/ut3-ai-toolkit", href: "https://github.com/bustacell/ut3-ai-toolkit", external: true, accent: "#ff7b29", keywords: "github repo source mit code ut3 ue3" },
    { group: "External", title: "UT4 AI Toolkit on GitHub", sub: "github.com/bustacell/ut4-ai-toolkit", href: "https://github.com/bustacell/ut4-ai-toolkit", external: true, accent: "#2ee68a", keywords: "github repo source mit code ut4" },
    { group: "External", title: "@bustacell YouTube Channel", sub: "AI-directed Unreal films & shorts", href: "https://www.youtube.com/channel/UC4-L5hYz8TsFAzuUN4xvjNg", external: true, accent: "#ff5a48", keywords: "youtube channel videos films shorts" },
  ];

  const CONSOLE_CMDS = [
    { group: "UT99 Console (~)", cmd: "play foregone", title: "play foregone", sub: "Play Foregone Destruction (UT99 .umx)", accent: "#f4b740", keywords: "music play foregone umx audio" },
    { group: "UT99 Console (~)", cmd: "play dusk", title: "play dusk", sub: "Play Dusk Horizon (Unreal 1998 .umx)", accent: "#7fe3c8", keywords: "music play dusk unreal 1998 nyleve" },
    { group: "UT99 Console (~)", cmd: "play godown", title: "play godown", sub: "Play Go Down (DM-Deck16][ theme)", accent: "#f4b740", keywords: "music play godown deck16" },
    { group: "UT99 Console (~)", cmd: "play ut2004", title: "play ut2004", sub: "Play UT2004 Main Theme (Kevin Riepl)", accent: "#38b6ff", keywords: "music play ut2004 kevin riepl" },
    { group: "UT99 Console (~)", cmd: "play ut3", title: "play ut3", sub: "Play UT3 Main Theme (Jesper Kyd)", accent: "#ff7b29", keywords: "music play ut3 jesper kyd" },
    { group: "UT99 Console (~)", cmd: "play foregone4", title: "play foregone4", sub: "Play Foregone Destruction (UT4 Remake)", accent: "#2ee68a", keywords: "music play foregone ut4" },
    { group: "UT99 Console (~)", cmd: "monsterkill", title: "monsterkill", sub: "Fire real UT99 M-M-M-Monster Kill announcer", accent: "#ff5a48", keywords: "easter egg announcer monsterkill" },
    { group: "UT99 Console (~)", cmd: "headshot", title: "headshot", sub: "Fire real UT99 Headshot announcer", accent: "#ff5a48", keywords: "easter egg announcer headshot" },
    { group: "UT99 Console (~)", cmd: "shock", title: "shock", sub: "Detonate ASMD Shock Combo SFX", accent: "#52d3ff", keywords: "shock combo sfx easter egg" },
    { group: "UT99 Console (~)", cmd: "slomo 0.25", title: "slomo 0.25", sub: "Bullet-time 3D orbit & race telemetry (Home)", accent: "#f4b740", keywords: "slomo bullet time slow motion" },
    { group: "UT99 Console (~)", cmd: "slomo 1", title: "slomo 1", sub: "Restore normal game speed (1.0x)", accent: "#f4b740", keywords: "slomo normal speed reset" },
    { group: "UT99 Console (~)", cmd: "god", title: "god", sub: "Toggle Godlike HUD mode + announcer", accent: "#f4b740", keywords: "god godlike cheat iamtheone" },
  ];

  // Build Drawer DOM
  const drawerOverlay = document.createElement("div");
  drawerOverlay.className = "pnav-overlay";
  drawerOverlay.id = "pnavDrawer";
  drawerOverlay.hidden = true;
  drawerOverlay.setAttribute("role", "dialog");
  drawerOverlay.setAttribute("aria-modal", "true");
  drawerOverlay.setAttribute("aria-label", "bustacell Portal Switcher");

  const isActivePortal = (p) => {
    if (p.id === CURRENT) return true;
    if (p.sublinks && p.sublinks.some((s) => s.id === CURRENT)) return true;
    return false;
  };

  const renderCard = (p) => {
    const active = isActivePortal(p);
    const subHtml = p.sublinks
      ? `<div class="pnav-subpills">${p.sublinks
          .map(
            (s) =>
              `<a class="pnav-subpill${s.soon ? " is-soon" : ""}" href="${s.href}" style="--sub-accent:${s.accent || p.accent};${
                s.id === CURRENT ? "border-color:#fff;color:#fff;" : ""
              }"><i aria-hidden="true"></i>${s.label}${s.soon ? "" : " →"}</a>`
          )
          .join("")}</div>`
      : "";
    return `
      <div class="pnav-card${active ? " is-active" : ""}" style="--pnav-accent:${p.accent}">
        <a href="${p.href}" style="text-decoration:none;color:inherit;display:flex;flex-direction:column;gap:6px;flex:1;">
          <div class="pnav-card-top">
            <span class="pnav-card-kicker">${p.kicker}</span>
            ${active ? '<span class="pnav-pill-here">Active</span>' : ""}
          </div>
          <h3 class="pnav-card-title">${p.title}</h3>
          <p class="pnav-card-desc">${p.desc}</p>
        </a>
        ${subHtml}
      </div>`;
  };

  const featuredPortals = PORTALS.filter((p) => p.featured);
  const labPortals = PORTALS.filter((p) => !p.featured);

  drawerOverlay.innerHTML = `
    <div class="pnav-panel">
      <div class="pnav-head">
        <div class="pnav-brand">
          <span class="pnav-gem" aria-hidden="true"></span>
          <div>
            <div class="pnav-brand-title">BUSTACELL // PORTALS</div>
            <div class="pnav-brand-sub">UNREAL TOURNAMENT × AI ECOSYSTEM</div>
          </div>
        </div>
        <div class="pnav-head-actions">
          <button type="button" class="pnav-switch-warp" data-pnav-switch-warp>⌘K / ~ Warp Console</button>
          <button type="button" class="pnav-close" data-pnav-close aria-label="Close portal switcher">×</button>
        </div>
      </div>
      <div class="pnav-scroll">
        <div>
          <p class="pnav-sec-label">Flagship &amp; Entry</p>
          <div class="pnav-featured-row">
            ${featuredPortals.map(renderCard).join("")}
          </div>
        </div>
        <div>
          <p class="pnav-sec-label">Interactive Web Labs</p>
          <div class="pnav-grid">
            ${labPortals.map(renderCard).join("")}
          </div>
        </div>
      </div>
      <div class="pnav-foot">
        <div class="pnav-foot-links">
          <a href="${url("toolkit/")}">All AI Toolkits</a>
          <a href="https://github.com/bustacell" target="_blank" rel="noopener">GitHub @bustacell ↗</a>
          <a href="https://www.youtube.com/channel/UC4-L5hYz8TsFAzuUN4xvjNg" target="_blank" rel="noopener">▶ YouTube @bustacell ↗</a>
        </div>
        <span>Press ⌘K or ~ anywhere to warp</span>
      </div>
    </div>`;

  // Build ⌘K / ~ Warp Palette DOM
  const warpOverlay = document.createElement("div");
  warpOverlay.className = "pnav-overlay";
  warpOverlay.id = "pnavWarp";
  warpOverlay.hidden = true;
  warpOverlay.setAttribute("role", "dialog");
  warpOverlay.setAttribute("aria-modal", "true");
  warpOverlay.setAttribute("aria-label", "Warp Command Palette and UT99 Console");
  warpOverlay.innerHTML = `
    <div class="pnav-warp-panel">
      <div class="pnav-warp-input-row">
        <span class="pnav-warp-prompt" aria-hidden="true">&gt;</span>
        <input type="text" class="pnav-warp-input" id="pnavWarpInput" autocomplete="off" spellcheck="false"
               placeholder="Warp to any era (unreal, ut99, ut2003, ut2004, ut3, ut4), map, or Unreal console cmd…" />
        <span class="pnav-warp-esc">ESC</span>
      </div>
      <ul class="pnav-warp-list" id="pnavWarpList" role="listbox"></ul>
      <div class="pnav-warp-hint">
        <span><kbd>↑</kbd><kbd>↓</kbd> navigate · <kbd>Enter</kbd> warp / execute</span>
        <span>Try: <kbd>play foregone</kbd> · <kbd>slomo 0.25</kbd> · <kbd>monsterkill</kbd></span>
      </div>
    </div>`;

  document.body.appendChild(drawerOverlay);
  document.body.appendChild(warpOverlay);

  const warpInput = warpOverlay.querySelector("#pnavWarpInput");
  const warpList = warpOverlay.querySelector("#pnavWarpList");
  const drawerCloseBtn = drawerOverlay.querySelector("[data-pnav-close]");
  let activeTriggers = [];
  let filteredItems = [];
  let selectedIdx = 0;
  let lastFocusedEl = null;

  // Fallback audio player so UT99 console audio commands work from ANY page!
  let sharedAudio = null;
  function playFallbackAudio(relPath) {
    try {
      const a = new Audio(url(relPath));
      a.volume = 0.65;
      a.play().catch(() => {});
      return a;
    } catch {
      return null;
    }
  }

  function runConsoleCommand(raw) {
    const clean = raw.trim().toLowerCase();
    const evt = new CustomEvent("ut-console-cmd", {
      detail: { raw: raw.trim(), cmd: clean },
      cancelable: true,
    });
    const handledByPage = !window.dispatchEvent(evt);
    if (handledByPage) return true;

    // Cross-site navigation console shortcuts ("open map-atlas", "open bots", "open toolkit", etc.)
    const openMatch = /^open\s+(.+)$/.exec(clean);
    if (openMatch) {
      const target = openMatch[1].trim();
      const mapMap = {
        "home": url(""),
        "toolkit": url("toolkit/"),
        "toolkits": url("toolkit/"),
        "start": url("toolkit/#start"),
        "unreal": url("map-atlas/unreal/"),
        "nyleve": url("map-atlas/unreal/#map=nyleve"),
        "vortex2": url("map-atlas/unreal/#map=vortex2"),
        "sunspire": url("map-atlas/unreal/#map=thesunspire"),
        "thesunspire": url("map-atlas/unreal/#map=thesunspire"),
        "dmdeck16": url("map-atlas/unreal/#map=dmdeck16"),
        "unreal-ai-toolkit": url("toolkit/unreal/"),
        "ut99-ai-toolkit": url("toolkit/ut99/"),
        "ut2003-ai-toolkit": url("toolkit/ut2003/"),
        "ut2004-ai-toolkit": url("toolkit/ut2004/"),
        "ut3-ai-toolkit": url("toolkit/ut3/"),
        "ut4-ai-toolkit": url("toolkit/ut4/"),
        "ut3": url("map-atlas/ut3/"),
        "dm-deck": url("map-atlas/ut3/#map=dm-deck"),
        "war-torlan": url("map-atlas/ut3/#map=war-torlan"),
        "ctf-coret": url("map-atlas/ut3/#map=ctf-coret"),
        "vctf-suspense": url("map-atlas/ut3/#map=vctf-suspense"),
        "map-atlas": url("map-atlas/"),
        "atlas": url("map-atlas/"),
        "ut99": url("map-atlas/ut99/"),
        "ut2003": url("map-atlas/ut2003/"),
        "ut2004": url("map-atlas/ut2004/"),
        "ut4": url("map-atlas/ut4/"),
        "race": url("50-caps-one-race/"),
        "50-caps": url("50-caps-one-race/"),
        "bots": url("bots/"),
        "sounds": url("sounds/"),
        "audio": url("sounds/"),
        "discords": url("discords/"),
        "ctf-face": url("map-atlas/ut99/#map=ctf-face"),
        "face": url("map-atlas/ut99/#map=ctf-face"),
        "dm-deck16": url("map-atlas/ut99/#map=dm-deck16-2"),
        "deck16": url("map-atlas/ut99/#map=dm-deck16-2"),
        "dm-morpheus": url("map-atlas/ut99/#map=dm-morpheus"),
        "morpheus": url("map-atlas/ut99/#map=dm-morpheus"),
        "ctf-lavagiant": url("map-atlas/ut99/#map=ctf-lavagiant"),
        "dm-asbestos": url("map-atlas/ut2003/#map=dm-asbestos"),
        "asbestos": url("map-atlas/ut2003/#map=dm-asbestos"),
        "br-anubis": url("map-atlas/ut2003/#map=br-anubis"),
        "anubis": url("map-atlas/ut2003/#map=br-anubis"),
        "ctf-face3": url("map-atlas/ut2003/#map=ctf-face3"),
        "face3": url("map-atlas/ut2003/#map=ctf-face3"),
        "ons-torlan": url("map-atlas/ut2004/#map=ons-torlan"),
        "torlan": url("map-atlas/ut2004/#map=ons-torlan"),
        "dm-rankin": url("map-atlas/ut2004/#map=dm-rankin"),
        "rankin": url("map-atlas/ut2004/#map=dm-rankin"),
        "dm-outpost23": url("map-atlas/ut4/#map=dm-outpost23"),
        "outpost23": url("map-atlas/ut4/#map=dm-outpost23"),
        "dm-chill": url("map-atlas/ut4/#map=dm-chill"),
      };
      if (mapMap[target]) {
        window.location.href = mapMap[target];
        return true;
      }
    }

    // Fallback sound commands on sub-sites that don't have the homepage audio engine
    const sfxMap = {
      monsterkill: "sounds/ut99/audio/announcer/monsterkill.mp3",
      headshot: "sounds/ut99/audio/announcer/headshot.mp3",
      godlike: "sounds/ut99/audio/announcer/godlike.mp3",
      god: "sounds/ut99/audio/announcer/godlike.mp3",
      iamtheone: "sounds/ut99/audio/announcer/godlike.mp3",
      unstoppable: "sounds/ut99/audio/announcer/unstoppable.mp3",
      firstblood: "sounds/ut99/audio/announcer/firstblood.mp3",
      rampage: "sounds/ut99/audio/announcer/rampage.mp3",
      shock: "sounds/ut99/audio/sfx/shock-combo.mp3",
      redeemer: "sounds/ut99/audio/sfx/redeemer-nuke.mp3",
    };
    if (sfxMap[clean]) {
      playFallbackAudio(sfxMap[clean]);
      return true;
    }
    const trackMap = {
      "play foregone": "sounds/ut99/audio/music/foregone.mp3",
      "play godown": "sounds/ut99/audio/music/godown.mp3",
      "play mech8": "sounds/ut99/audio/music/mech8.mp3",
      "play razor": "sounds/ut99/audio/music/razor-ub.mp3",
      "play skyward": "sounds/ut99/audio/music/skyward.mp3",
      "play dusk": "sounds/unreal/audio/music/dusk.m4a",
      "play ut2003": "sounds/ut2003/audio/music/kr-ut2003-menu.m4a",
      "play ut2004": "sounds/ut2004/audio/music/kr-ut2004-menu.m4a",
      "play ut3": "sounds/ut3/audio/music/ut2007menu01.m4a",
      "play foregone4": "sounds/ut4/audio/music/foregone.m4a",
    };
    if (trackMap[clean]) {
      if (sharedAudio) { sharedAudio.pause(); }
      sharedAudio = playFallbackAudio(trackMap[clean]);
      return true;
    }
    if (clean === "stop" && sharedAudio) {
      sharedAudio.pause();
      sharedAudio = null;
      return true;
    }
    return false;
  }

  const ALL_WARP_ITEMS = [
    ...PORTALS.map((p) => ({
      group: "Portals",
      title: p.title,
      sub: p.kicker,
      href: p.href,
      accent: p.accent,
      keywords: p.keywords,
    })),
    ...QUICK_JUMPS,
    ...CONSOLE_CMDS,
  ];

  function renderWarpList(query) {
    const q = (query || "").trim().toLowerCase();
    const tokens = q ? q.split(/\s+/) : [];
    filteredItems = ALL_WARP_ITEMS.filter((item) => {
      if (!tokens.length) return true;
      const hay = `${item.title} ${item.sub || ""} ${item.keywords || ""} ${item.cmd || ""}`.toLowerCase();
      return tokens.every((t) => hay.includes(t));
    });

    // If user typed a custom console command like "slomo 0.5" or "open ctf-face", offer direct execution
    if (q && /^(slomo|play|stop|open|god|iamtheone|headshot|monsterkill|godlike|unstoppable|firstblood|shock|redeemer)\b/.test(q)) {
      const alreadyExact = filteredItems.some((i) => i.cmd === q);
      if (!alreadyExact) {
        filteredItems.unshift({
          group: "Run UT99 Command",
          cmd: q,
          title: `Execute: ${q}`,
          sub: "Run directly in UT99 console",
          accent: "#f4b740",
        });
      }
    }

    selectedIdx = Math.min(selectedIdx, Math.max(0, filteredItems.length - 1));
    if (!filteredItems.length) {
      warpList.innerHTML = `<li class="pnav-warp-empty">No matches for "${q.replace(/[<>&"]/g, "")}".<br>Try: <b>ut2003</b>, <b>ut2004</b>, <b>ut4</b>, <b>toolkit</b>, <b>map-atlas</b>, <b>play foregone</b>, or <b>headshot</b>.</li>`;
      return;
    }

    let lastGroup = "";
    const html = [];
    filteredItems.forEach((item, idx) => {
      if (item.group !== lastGroup) {
        lastGroup = item.group;
        html.push(`<li class="pnav-warp-group" aria-hidden="true">${item.group}</li>`);
      }
      const badge = item.cmd ? "RUN" : item.external ? "EXT ↗" : "WARP →";
      html.push(`
        <li class="pnav-warp-item${idx === selectedIdx ? " is-selected" : ""}" role="option" aria-selected="${idx === selectedIdx}" data-idx="${idx}" style="--item-accent:${item.accent || "#52d3ff"}">
          <div class="pnav-warp-item-main">
            <span class="pnav-warp-dot" aria-hidden="true"></span>
            <div style="min-width:0;">
              <div class="pnav-warp-title">${item.title}</div>
              <div class="pnav-warp-sub">${item.sub || ""}</div>
            </div>
          </div>
          <span class="pnav-warp-tag">${badge}</span>
        </li>`);
    });
    warpList.innerHTML = html.join("");
  }

  function executeWarpItem(item) {
    if (!item) return;
    closeAll();
    if (item.cmd) {
      runConsoleCommand(item.cmd);
      return;
    }
    if (item.external) {
      window.open(item.href, "_blank", "noopener");
      return;
    }
    window.location.href = item.href;
  }

  function setTriggerExpanded(expanded) {
    activeTriggers.forEach((b) => b.setAttribute("aria-expanded", expanded ? "true" : "false"));
  }

  function rememberFocus() {
    const active = document.activeElement;
    if (active && !drawerOverlay.contains(active) && !warpOverlay.contains(active)) {
      lastFocusedEl = active;
    }
  }

  function restoreFocus() {
    if (lastFocusedEl && typeof lastFocusedEl.focus === "function" && document.contains(lastFocusedEl)) {
      try { lastFocusedEl.focus({ preventScroll: true }); } catch { lastFocusedEl.focus(); }
    }
    lastFocusedEl = null;
  }

  function openDrawer() {
    rememberFocus();
    closeWarp(false);
    drawerOverlay.hidden = false;
    requestAnimationFrame(() => {
      drawerOverlay.classList.add("is-open");
      if (drawerCloseBtn) drawerCloseBtn.focus({ preventScroll: true });
    });
    setTriggerExpanded(true);
    document.body.style.overflow = "hidden";
  }

  function closeDrawer(shouldRestoreFocus = true) {
    const wasOpen = drawerOverlay.classList.contains("is-open") || !drawerOverlay.hidden;
    drawerOverlay.classList.remove("is-open");
    setTriggerExpanded(false);
    setTimeout(() => {
      if (!drawerOverlay.classList.contains("is-open")) drawerOverlay.hidden = true;
    }, 200);
    if (warpOverlay.hidden) document.body.style.overflow = "";
    if (wasOpen && shouldRestoreFocus) restoreFocus();
  }

  function openWarp(initialText = "") {
    rememberFocus();
    closeDrawer(false);
    warpOverlay.hidden = false;
    selectedIdx = 0;
    warpInput.value = initialText;
    renderWarpList(initialText);
    // Force style flush so visibility:visible applies before focus()
    void warpOverlay.offsetWidth;
    warpOverlay.classList.add("is-open");
    warpInput.focus({ preventScroll: true });
    requestAnimationFrame(() => {
      if (warpOverlay.classList.contains("is-open") && document.activeElement !== warpInput) {
        warpInput.focus({ preventScroll: true });
      }
    });
    document.body.style.overflow = "hidden";
  }

  function closeWarp(shouldRestoreFocus = true) {
    const wasOpen = warpOverlay.classList.contains("is-open") || !warpOverlay.hidden;
    warpOverlay.classList.remove("is-open");
    setTimeout(() => {
      if (!warpOverlay.classList.contains("is-open")) warpOverlay.hidden = true;
    }, 210);
    if (drawerOverlay.hidden) document.body.style.overflow = "";
    if (wasOpen && shouldRestoreFocus) restoreFocus();
  }

  function closeAll(shouldRestoreFocus = true) {
    closeDrawer(false);
    closeWarp(false);
    document.body.style.overflow = "";
    if (shouldRestoreFocus) restoreFocus();
  }

  // Event wiring
  activeTriggers = [...document.querySelectorAll("[data-pnav-open]")];
  activeTriggers.forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      if (drawerOverlay.classList.contains("is-open")) closeDrawer();
      else openDrawer();
    });
  });

  document.querySelectorAll("[data-pnav-warp]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      openWarp();
    });
  });

  drawerOverlay.addEventListener("click", (e) => {
    if (e.target === drawerOverlay || e.target.closest("[data-pnav-close]")) closeDrawer();
    if (e.target.closest("[data-pnav-switch-warp]")) openWarp();
  });

  warpOverlay.addEventListener("click", (e) => {
    if (e.target === warpOverlay) { closeWarp(); return; }
    const li = e.target.closest(".pnav-warp-item");
    if (li) executeWarpItem(filteredItems[Number(li.dataset.idx)]);
  });

  warpInput.addEventListener("input", () => {
    selectedIdx = 0;
    renderWarpList(warpInput.value);
  });

  warpInput.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (filteredItems.length) {
        selectedIdx = (selectedIdx + 1) % filteredItems.length;
        renderWarpList(warpInput.value);
        warpList.querySelector(".is-selected")?.scrollIntoView({ block: "nearest" });
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (filteredItems.length) {
        selectedIdx = (selectedIdx - 1 + filteredItems.length) % filteredItems.length;
        renderWarpList(warpInput.value);
        warpList.querySelector(".is-selected")?.scrollIntoView({ block: "nearest" });
      }
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (filteredItems[selectedIdx]) executeWarpItem(filteredItems[selectedIdx]);
      else if (warpInput.value.trim()) {
        closeAll();
        runConsoleCommand(warpInput.value);
      }
    }
  });

  // Global hotkeys: Ctrl/Cmd+K, ~ / ` (UT99 console!), Escape
  document.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if (warpOverlay.classList.contains("is-open")) closeWarp();
      else openWarp();
      return;
    }
    if (e.key === "Escape") {
      if (drawerOverlay.classList.contains("is-open") || warpOverlay.classList.contains("is-open")) {
        e.preventDefault();
        closeAll();
      }
      return;
    }
    // Authentic UT99 tilde/backtick console hotkey when not inside an input/editable
    const tag = (document.activeElement && document.activeElement.tagName) || "";
    const inField = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || document.activeElement?.isContentEditable;
    if (!inField && !e.ctrlKey && !e.metaKey && !e.altKey && (e.key === "`" || e.key === "~" || e.code === "Backquote")) {
      e.preventDefault();
      if (warpOverlay.classList.contains("is-open")) closeWarp();
      else openWarp();
    }
  });

  window.BustacellPortalNav = { openDrawer, openWarp, closeAll, runConsoleCommand };
})();
