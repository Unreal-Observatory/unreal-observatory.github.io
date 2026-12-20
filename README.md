# Unreal Observatory

**Live site:** [https://unreal-observatory.github.io/](https://unreal-observatory.github.io/)  
**Sister site (AI Toolkits & 433-Map Atlas):** [https://bustacell.github.io/](https://bustacell.github.io/)

An interactive, zero-install browser preservation lab dedicated to the characters, AI brains, soundtracks, announcers, voice packs, and weapon SFX of all six Unreal generations: **Unreal (1998)**, **UT99**, **UT2003**, **UT2004**, **UT3**, and **UT4**.

## What's Inside

- **Bot Observatory (`/bots/`)** — All **387** animated WebGL 3D fighters & Na Pali monsters across all 6 eras (`Unreal · 50`, `UT99 · 67`, `UT2003 · 49`, `UT2004 · 88`, `UT3 · 76`, `UT4 · 57`), playable voice taunts, Returning Legends lineage, Cross-Era Versus Comparator, 6 source-code AI Brain Labs, and the **Loque vs. Xan Mind Replay** on `DM-Deck16][`.
- **Audio Observatory (`/sounds/`)** — All **182** unique full-length soundtracks (`.umx`, `.ogg`, `.upk` & `.pak`) routed through a real-time Web Audio FFT analyzer with Arena Reverb, **Theme Evolution A/B Lab**, **8-Voice Cross-Era Announcer Showdown**, **48 voice packs (957 lines)**, and **101 weapon/monster SFX**. (`/audio/` redirects cleanly to `/sounds/`.)
- **Universal Portal Switcher & `~ / ⌘K` Warp Console** — Shared across both `unreal-observatory.github.io` and `bustacell.github.io` with UT99 console commands (`play foregone`, `monsterkill`, `headshot`, `shock`, `open bots`).

## Sister Site & Open-Source Toolkits

Every 3D model, texture, audio track, voice line, and match telemetry capture was extracted with our open-source MIT Unreal AI Toolkits hosted on the sister portal:

- **Main Portal:** [https://bustacell.github.io/](https://bustacell.github.io/)
- **All 6 Unreal AI Toolkits:** [https://bustacell.github.io/toolkit/](https://bustacell.github.io/toolkit/)
- **6-Era Map Atlas (433 maps):** [https://bustacell.github.io/map-atlas/](https://bustacell.github.io/map-atlas/)
- **50 Caps, One Race:** [https://bustacell.github.io/50-caps-one-race/](https://bustacell.github.io/50-caps-one-race/)
- **UT99 Community Discords:** [https://bustacell.github.io/discords/](https://bustacell.github.io/discords/)

## Local Verification

Run the zero-dependency headless Chrome smoke test (requires Node 22+ and Chrome):

```bash
node scripts/check-site.mjs
```

## Legal & Credits

Unreal, Unreal Tournament, character models, textures, music, and voice assets are trademarks and copyright of Epic Games, Inc. and Digital Extremes. Original soundtracks by Alexander Brandon, Michiel van den Bos, Andrew Sega, Dan Gardopée, Peter Hajba, Kevin Riepl, Starsky Partridge, Jesper Kyd, Rom Di Prisco, and community contributors. Unofficial fan preservation project.
