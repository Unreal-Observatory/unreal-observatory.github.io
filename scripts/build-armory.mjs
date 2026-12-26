#!/usr/bin/env node
/* Builds weapons/data/armory.json from weapon-specs.mjs and validates every weapon ID and SFX link against bots/<era>/data/weapons.json
 * and sounds/<era>/data/sounds.json.
 * Usage: node scripts/build-armory.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './chrome.mjs';
import { ARMOR_RULES, SPECS } from './weapon-specs.mjs';

const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));

const LINEAGES = [
  {
    id: 'shock-rifle', name: 'Shock Rifle',
    blurb: 'From Unreal’s ASMD to UT4: beam, core, and the most iconic two-button combo in arena shooters.',
    versions: [['unreal', 'asmd'], ['ut99', 'shock-rifle'], ['ut2003', 'shock-rifle'], ['ut2004', 'shock-rifle'], ['ut3', 'shock-rifle'], ['ut4', 'shock-rifle']],
  },
  {
    id: 'flak-cannon', name: 'Flak Cannon',
    blurb: 'Yellow-and-black industrial fury—bouncing shrapnel chunks (eight in Unreal and UT99, nine from UT2003 on) and a lobbed flak shell.',
    versions: [['unreal', 'flak-cannon'], ['ut99', 'flak-cannon'], ['ut2003', 'flak-cannon'], ['ut2004', 'flak-cannon'], ['ut3', 'flak-cannon'], ['ut4', 'flak-cannon']],
  },
  {
    id: 'rocket-launcher', name: 'Rocket Launcher',
    blurb: 'Started as the six-barrel Eightball Gun, tightened to three barrels in UE2–UE4, always built for multi-rocket salvos.',
    versions: [['unreal', 'eightball'], ['ut99', 'rocket-launcher'], ['ut2003', 'rocket-launcher'], ['ut2004', 'rocket-launcher'], ['ut3', 'rocket-launcher'], ['ut4', 'rocket-launcher']],
  },
  {
    id: 'bio-rifle', name: 'Bio-Rifle',
    blurb: 'Six generations of toxic Tarydium sludge—sticky floor traps on primary, charged mega-globs on alt.',
    versions: [['unreal', 'ges-bio-rifle'], ['ut99', 'bio-rifle'], ['ut2003', 'bio-rifle'], ['ut2004', 'bio-rifle'], ['ut3', 'bio-rifle'], ['ut4', 'bio-rifle']],
  },
  {
    id: 'minigun', name: 'Minigun & Stinger',
    blurb: 'Rapid-fire hitscan in Unreal through UT2004, fused with the original Tarydium Stinger in UT3 and UT4.',
    versions: [['unreal', 'minigun'], ['ut99', 'minigun'], ['ut2003', 'minigun'], ['ut2004', 'minigun'], ['ut3', 'stinger-minigun'], ['ut4', 'minigun']],
  },
  {
    id: 'sniper', name: 'Sniper & Lightning',
    blurb: 'Headshot royalty: traditional rifle in Unreal & UT99, high-voltage Lightning Gun in UT2003, and both side by side in UT2004 & UT4.',
    versions: [['unreal', 'sniper-rifle'], ['ut99', 'sniper-rifle'], ['ut2003', 'lightning-gun'], ['ut2004', 'sniper-rifle'], ['ut3', 'sniper-rifle'], ['ut4', 'sniper-rifle']],
  },
  {
    id: 'link-gun', name: 'Pulse & Link Gun',
    blurb: 'Born as UT99’s Pulse Gun, evolved into the team-linking, vehicle-healing Link Gun of UE2–UE4.',
    versions: [['ut99', 'pulse-gun'], ['ut2003', 'link-gun'], ['ut2004', 'link-gun'], ['ut3', 'link-gun'], ['ut4', 'link-gun']],
  },
  {
    id: 'redeemer', name: 'Redeemer',
    blurb: 'Five tournaments, one rule: when you hear the launch whistle, shoot it out of the sky or run.',
    versions: [['ut99', 'redeemer'], ['ut2003', 'redeemer'], ['ut2004', 'redeemer'], ['ut3', 'redeemer'], ['ut4', 'redeemer']],
  },
];

const ERAS = ['unreal', 'ut99', 'ut2003', 'ut2004', 'ut3', 'ut4'];
const weapons = [];
const perEra = {};

for (const era of ERAS) {
  const src = read(`bots/${era}/data/weapons.json`).weapons;
  const sfxMap = new Map(read(`sounds/${era}/data/sounds.json`).sfx.map((s) => [s.id, s]));
  perEra[era] = src.length;
  for (const w of src) {
    const spec = SPECS[era]?.[w.id];
    if (!spec) throw new Error(`Missing spec for ${era}/${w.id}`);
    const sfx = (spec.sfx || []).map(([label, id]) => {
      const hit = sfxMap.get(id);
      if (!hit) throw new Error(`Missing SFX ${era}/${id} for ${era}/${w.id}`);
      return { label, id, audio: `/sounds/${era}/${hit.audio}` };
    });
    weapons.push({
      era,
      id: w.id,
      name: w.name,
      role: spec.role,
      blurb: spec.blurb,
      primary: spec.primary,
      alt: spec.alt,
      ...(spec.combo ? { combo: spec.combo } : {}),
      sfx,
      fav: spec.fav || [],
    });
  }
}

const byKey = new Set(weapons.map((w) => `${w.era}/${w.id}`));
const lineages = LINEAGES.map((l) => ({
  ...l,
  versions: l.versions.map(([era, id]) => {
    if (!byKey.has(`${era}/${id}`)) throw new Error(`Lineage ${l.id} points to missing ${era}/${id}`);
    return { era, id };
  }),
}));

const out = {
  totals: { weapons: weapons.length, eras: ERAS.length, lineages: lineages.length },
  perEra,
  armorRules: ARMOR_RULES,
  lineages,
  weapons,
};

const outDir = path.join(ROOT, 'weapons/data');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'armory.json'), JSON.stringify(out, null, 1) + '\n');
console.log(`Wrote weapons/data/armory.json: ${weapons.length} weapons across ${ERAS.length} games, ${lineages.length} lineages.`);
