# Unreal Observatory

**https://unreal-observatory.github.io/**

All 387 bots and monsters, 83 weapons and 182 unique pieces of music (216 across six games) from six Unreal games: Unreal, Unreal Tournament, UT2003, UT2004, UT3 and UT4.

- `/bots/<game>/`: every character in 3D with poses, voice, hitbox and team colours, every weapon of the game to put in its hand, a line-up, a 1v1 comparison, a 4v4 squad builder and small models of how the bots think. UT99 also has a recorded duel between Loque and Xan with everything they were thinking.
- `/weapons/<game>/`: all 83 weapons in 3D with turntable inspection, firing sounds, cross-game lineages, bot favourites and a live damage/TTK calculator.
- `/sounds/<game>/`: the soundtrack in full, curated radio playlists, a live 3-band mix isolator, the announcer, the voices and the weapons. The music keeps playing while you move around the site.
- Press `/` or `Ctrl+K` to search everything.

## The backdrop follows the skin

Each game has its own hue, and the skin decides how bright the backdrop is: dark skins get light paper, light skins get dark paper, mixed ones get a tinted grey. The measured tones are in `bots/data/skins.json`, the colours in `assets/js/paper.js`. Visitors can choose light, grey, dark or any colour of their own instead.

## How it is built

Plain HTML, CSS and JavaScript modules, no build tools and no dependencies. The scripts need Node 22+ and Chrome.

| Script | What it does |
| --- | --- |
| `node scripts/build-pages.mjs` | Writes the HTML file of every address. Run it after every change to scripts or styles, it also renews their version number. |
| `node scripts/render-figures.mjs [game ...]` | Renders the still picture of every character and measures how bright its skin is. |
| `node scripts/build-armory.mjs` | Writes `weapons/data/armory.json` and checks every weapon and SFX reference. |
| `node scripts/render-weapons.mjs [game ...]` | Renders the still picture of every weapon and measures its paper tone. |
| `node scripts/render-og.mjs` | Renders the preview pictures for shared links. |
| `node scripts/check-site.mjs` | Opens every page on a desktop and on two phones and uses it like a visitor (about half a minute). |

Pushing to `main` publishes the site.

## Credits

The models, skins, music and voices were read out of the original games with the open-source [Unreal AI Toolkits](https://bustacell.github.io/toolkit/). The [Map Atlas](https://bustacell.github.io/map-atlas/) shows the maps of the same six games.

Unreal and Unreal Tournament, their characters, music and sounds belong to Epic Games and Digital Extremes. This is an unofficial fan project and not connected to either. Music by Alexander Brandon, Michiel van den Bos, Andrew Sega, Dan Gardopée, Peter Hajba, Kevin Riepl, Starsky Partridge, Jesper Kyd, Rom Di Prisco and others named with each track.
