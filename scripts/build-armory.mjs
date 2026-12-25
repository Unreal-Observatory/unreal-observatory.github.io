#!/usr/bin/env node
/* Builds weapons/data/armory.json and validates every weapon ID and SFX link against bots/<era>/data/weapons.json
 * and sounds/<era>/data/sounds.json.
 * Usage: node scripts/build-armory.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './chrome.mjs';

const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));

// Game armor rules used by the "What it takes to frag" ballistics lab.
const ARMOR_RULES = {
  unreal: { name: 'Kevlar / Shield Belt', absorb: 0.75, beltAbsorb: 1.0, maxHp: 200, maxArmor: 150, amp: 2 },
  ut99: { name: 'Thigh Pads / Body Armor / Shield Belt', absorb: 0.75, beltAbsorb: 1.0, maxHp: 199, maxArmor: 150, amp: 3 },
  ut2003: { name: 'Shield Pack', absorb: 0.50, beltAbsorb: 0.75, maxHp: 199, maxArmor: 150, amp: 2 },
  ut2004: { name: 'Shield Pack', absorb: 0.50, beltAbsorb: 0.75, maxHp: 199, maxArmor: 150, amp: 2 },
  ut3: { name: 'Armor & Shield Belt', absorb: 0.50, beltAbsorb: 1.0, maxHp: 199, maxArmor: 150, amp: 2 },
  ut4: { name: 'Armor & Shield Belt', absorb: 0.50, beltAbsorb: 1.0, maxHp: 199, maxArmor: 150, amp: 2 },
};

const SPECS = {
  unreal: {
    'dispersion-pistol': {
      role: 'Sidearm', blurb: 'Recharging energy pistol that starts on the Vortex Rikers and scales through five power-up amplifiers.',
      primary: { name: 'Energy bolt', dmg: 15, rof: 2.8, note: 'Recharges automatically; scales up to 55 damage when amplified' },
      alt: { name: 'Charged blast', dmg: 55, rof: 0.7, note: 'Hold to charge a splash bolt' },
      sfx: [['Fire', 'disp-fire']], fav: ['dispersion'],
    },
    'automag': {
      role: 'Sidearm', blurb: 'Reliable semi-auto pistol with a fast sideways gangsta-grip alt-fire.',
      primary: { name: 'Single shot', dmg: 17, rof: 3.1, note: 'Pinpoint hitscan' },
      alt: { name: 'Rapid tilt-fire', dmg: 17, rof: 5.5, note: 'Faster fire with wider spread' },
      sfx: [['Shot', 'automag-fire']], fav: ['automag'],
    },
    'stinger': {
      role: 'Rapid', blurb: 'Tarydium crystal shard projector—rapid single shards or a five-shard shotgun spread.',
      primary: { name: 'Shard stream', dmg: 14, rof: 7.5, note: 'Fast crystal projectiles' },
      alt: { name: '5-shard spread', dmg: 70, rof: 1.6, note: 'Five shards at once (5×14)' },
      sfx: [['Fire', 'stinger-fire']], fav: ['stinger'],
    },
    'asmd': {
      role: 'Energy', blurb: 'The original Shock Rifle: instant beam, slow energy core, and the series-defining shock combo.',
      primary: { name: 'Shock beam', dmg: 35, rof: 1.4, note: 'Instant hitscan beam with pushback' },
      alt: { name: 'Energy core', dmg: 45, rof: 1.3, note: 'Slow plasma sphere' },
      combo: { name: 'Shock combo', dmg: 135, rof: 0.85, note: 'Shoot the core with primary for a wide blast' },
      sfx: [['Beam', 'asmd-fire'], ['Core', 'asmd-alt'], ['Combo', 'asmd-combo']], fav: ['asmd', 'shock'],
    },
    'eightball': {
      role: 'Explosive', blurb: 'Loads up to six rockets or six bouncing grenades into a rotary barrel.',
      primary: { name: 'Rocket load (1–6)', dmg: 75, rof: 1.15, note: 'Single rocket 75 dmg; hold to load up to 6 (450 max)' },
      alt: { name: 'Grenade load (1–6)', dmg: 75, rof: 1.15, note: 'Bouncing timed grenades' },
      sfx: [['Launch', 'eightball']], fav: ['eightball'],
    },
    'flak-cannon': {
      role: 'Close', blurb: 'Industrial scrap-metal cannon firing nine red-hot ricocheting shrapnel chunks or an explosive shell.',
      primary: { name: '9-chunk spread', dmg: 144, rof: 1.0, note: '9 ricocheting chunks × 16 dmg at point-blank' },
      alt: { name: 'Flak shell', dmg: 70, rof: 0.9, note: 'Arcing shell that bursts into shrapnel on impact' },
      sfx: [['Primary', 'flak-fire'], ['Shell burst', 'flak-chunk']], fav: ['flak'],
    },
    'razorjack': {
      role: 'Close', blurb: 'Launches ricocheting razor blades capable of instant decapitation and mid-flight curve control.',
      primary: { name: 'Flat blade', dmg: 30, rof: 2.2, note: 'Ricochets off walls; 3.5× on headshot' },
      alt: { name: 'Guided blade', dmg: 30, rof: 1.9, note: 'Tilts and steers with your view' },
      sfx: [['Blade', 'razor-fire']], fav: ['razorjack'],
    },
    'ges-bio-rifle': {
      role: 'Bio', blurb: 'Sprays toxic Tarydium waste globs that cling to walls and floors as area-denial traps.',
      primary: { name: 'Toxic glob', dmg: 20, rof: 3.3, note: 'Sticks and explodes on contact or timeout' },
      alt: { name: 'Charged super-glob', dmg: 120, rof: 0.45, note: 'Hold to charge a massive splash glob' },
      sfx: [], fav: ['bio'],
    },
    'sniper-rifle': {
      role: 'Precision', blurb: 'High-caliber scoped rifle with instant hitscan rounds and lethal headshots.',
      primary: { name: 'Rifle round', dmg: 45, rof: 1.45, note: '100 dmg on headshot' },
      alt: { name: 'Scope zoom', dmg: 100, rof: 1.45, note: 'Variable zoom + headshot figure' },
      sfx: [['Shot', 'rifle-fire']], fav: ['rifle', 'sniper'],
    },
    'minigun': {
      role: 'Rapid', blurb: 'Rotary hitscan cannon that chews through armor at close and mid range.',
      primary: { name: 'Accurate stream', dmg: 14, rof: 10.0, note: 'Steady high-RoF hitscan' },
      alt: { name: 'Overdrive spray', dmg: 14, rof: 16.5, note: 'Blistering close-quarters spread' },
      sfx: [['Spin & fire', 'minigun-fire']], fav: ['minigun'],
    },
    'combat-assault-rifle': {
      role: 'Rapid', blurb: 'Return to Na Pali UMS marine rifle pairing rapid burst fire with a heavy knockback blast.',
      primary: { name: 'Assault burst', dmg: 14, rof: 9.0, note: 'Fast automatic fire (RTNP)' },
      alt: { name: 'Concussive blast', dmg: 45, rof: 1.1, note: 'Short-range burst with knockback' },
      sfx: [['Burst', 'car-fire']], fav: ['combat assault'],
    },
    'grenade-launcher': {
      role: 'Explosive', blurb: 'Return to Na Pali launcher firing bouncing grenades or remote-detonated charges.',
      primary: { name: 'Timed grenade', dmg: 85, rof: 1.1, note: 'Explodes on contact with enemies or after fuse' },
      alt: { name: 'Remote charge', dmg: 95, rof: 0.9, note: 'Detonate on release' },
      sfx: [], fav: ['grenade'],
    },
    'rocket-launcher': {
      role: 'Explosive', blurb: 'Return to Na Pali UMS heavy launcher with laser-guided steering and burst fire.',
      primary: { name: 'Heavy rocket', dmg: 90, rof: 1.0, note: 'Direct high-explosive warhead (RTNP)' },
      alt: { name: 'Guided rocket', dmg: 90, rof: 0.85, note: 'Follows your crosshair mid-flight' },
      sfx: [['Launch', 'rl-fire']], fav: ['rocket'],
    },
  },

  ut99: {
    'impact-hammer': {
      role: 'Melee', blurb: 'Pneumatic mining piston for point-blank gibs, rocket deflection, and impact-jumping across ledges.',
      primary: { name: 'Charged piston', dmg: 140, rof: 0.85, note: 'Full-charge melee hit; also launches you upward' },
      alt: { name: 'EMP deflect', dmg: 20, rof: 1.8, note: 'Deflects incoming projectiles' },
      sfx: [], fav: ['impact hammer'],
    },
    'enforcer': {
      role: 'Sidearm', blurb: 'Standard tournament sidearm—pick up a second one to fire Akimbo.',
      primary: { name: 'Aimed shot', dmg: 17, rof: 3.3, note: 'Accurate hitscan; doubles when dual-wielded' },
      alt: { name: 'Rapid tilt-fire', dmg: 17, rof: 5.5, note: 'Faster fire with wider spread' },
      sfx: [], fav: ['enforcer'],
    },
    'bio-rifle': {
      role: 'Bio', blurb: 'Coats doorways and flag stands in volatile Tarydium sludge that bursts into sub-globs.',
      primary: { name: 'Sludge glob', dmg: 20, rof: 3.8, note: 'Rapid sticky globs' },
      alt: { name: 'Charged super-glob', dmg: 135, rof: 0.45, note: 'Instant kill on an unarmored opponent' },
      sfx: [['Gel splash', 'bio-hit']], fav: ['bio'],
    },
    'shock-rifle': {
      role: 'Energy', blurb: 'The signature weapon of UT99: crisp hitscan beam, drifting plasma core, and a room-clearing combo.',
      primary: { name: 'Shock beam', dmg: 40, rof: 1.43, note: 'Instant hitscan beam with momentum push' },
      alt: { name: 'Shock core', dmg: 55, rof: 1.35, note: 'Moving plasma orb' },
      combo: { name: 'Shock combo', dmg: 165, rof: 0.9, note: 'Primary beam detonates the core in a huge radius' },
      sfx: [['Beam', 'shock-fire'], ['Core', 'shock-core'], ['Combo', 'shock-combo']], fav: ['shock'],
    },
    'pulse-gun': {
      role: 'Plasma', blurb: 'Rapid green plasma spheres on primary and a continuous melting shaft on alt-fire.',
      primary: { name: 'Plasma stream', dmg: 20, rof: 6.2, note: 'Fast glowing projectiles' },
      alt: { name: 'Plasma shaft', dmg: 14, rof: 10.0, note: 'Continuous 140 DPS close-range beam' },
      sfx: [['Plasma', 'pulse-fire']], fav: ['pulse'],
    },
    'ripper': {
      role: 'Close', blurb: 'Sends bouncing titanium discs down corridors—headshots take heads clean off.',
      primary: { name: 'Ricochet disc', dmg: 30, rof: 3.0, note: 'Bounces off walls; 105 dmg headshot' },
      alt: { name: 'Explosive disc', dmg: 34, rof: 1.5, note: 'Explodes on impact with splash knockback' },
      sfx: [['Blade', 'ripper-alt']], fav: ['ripper'],
    },
    'minigun': {
      role: 'Rapid', blurb: 'Hitscan bullet hose that shreds open-air jumpers and finishes wounded opponents.',
      primary: { name: 'Tight stream', dmg: 10, rof: 11.5, note: 'Accurate hitscan burst' },
      alt: { name: 'High-speed spray', dmg: 10, rof: 18.0, note: 'Maximum close-range DPS with wide spread' },
      sfx: [], fav: ['minigun'],
    },
    'flak-cannon': {
      role: 'Close', blurb: 'Nine blazing shrapnel shards up close or a lobbed flak shell that shreds around corners.',
      primary: { name: '9-chunk blast', dmg: 144, rof: 1.0, note: '9 × 16 dmg chunks at point-blank; ricochets once' },
      alt: { name: 'Flak shell', dmg: 70, rof: 0.9, note: 'Arcing shell + shrapnel splash' },
      sfx: [], fav: ['flak'],
    },
    'rocket-launcher': {
      role: 'Explosive', blurb: 'Loads up to six homing or spread rockets—or a shower of bouncing grenades.',
      primary: { name: 'Rocket (1–6 load)', dmg: 75, rof: 1.1, note: 'Single rocket 75 dmg; hold to load up to 6 (450 max)' },
      alt: { name: 'Grenades (1–6)', dmg: 75, rof: 1.1, note: 'Bouncing grenades for blind corners' },
      sfx: [], fav: ['rocket'],
    },
    'sniper-rifle': {
      role: 'Precision', blurb: 'Fast-cycling tournament sniper rifle—deadly on Facing Worlds and Morpheus.',
      primary: { name: 'Rifle shot', dmg: 45, rof: 1.65, note: '100 dmg instant headshot' },
      alt: { name: 'Headshot / zoom', dmg: 100, rof: 1.65, note: 'Continuous zoom up to 8×' },
      sfx: [['Crack', 'sniper-fire']], fav: ['sniper'],
    },
    'redeemer': {
      role: 'Super', blurb: 'Portable thermonuclear warhead with direct-fire and remote-camera guidance.',
      primary: { name: 'Free-flight nuke', dmg: 1000, rof: 0.35, note: 'Massive shockwave radius' },
      alt: { name: 'Guided warhead', dmg: 1000, rof: 0.25, note: 'Steer from the missile nose camera' },
      sfx: [['Launch', 'redeemer-launch'], ['Detonation', 'redeemer-nuke']], fav: ['redeemer'],
    },
    'enhanced-shock-rifle': {
      role: 'Super', blurb: 'The InstaGib super-shock rifle: one clean beam vaporizes any target on contact.',
      primary: { name: 'InstaGib beam', dmg: 1000, rof: 1.25, note: 'One-shot vaporization at any range' },
      alt: { name: 'InstaGib beam', dmg: 1000, rof: 1.25, note: 'Same lethal beam on both triggers' },
      sfx: [['Beam', 'shock-fire']], fav: ['enhanced shock', 'instagib'],
    },
    'translocator': {
      role: 'Utility', blurb: 'Toss a beacon across gaps and teleport straight to it—essential in CTF and Domination.',
      primary: { name: 'Launch beacon', dmg: 0, rof: 1.6, note: 'Throws destination disc' },
      alt: { name: 'Telefrag warp', dmg: 1000, rof: 1.6, note: 'Teleports to beacon; telefrags anyone standing on it' },
      sfx: [['Throw', 'trans-throw'], ['Warp', 'trans-warp']], fav: ['translocator'],
    },
    'chainsaw': {
      role: 'Melee', blurb: 'Close-quarters saw blade that saws through armor or swings wide for a decapitation.',
      primary: { name: 'Continuous saw', dmg: 25, rof: 5.0, note: 'Constant close-contact damage' },
      alt: { name: 'Wide slash', dmg: 75, rof: 1.3, note: 'Sideways decapitating swing' },
      sfx: [], fav: ['chainsaw'],
    },
  },

  ut2003: {
    'assault-rifle': {
      role: 'Sidearm', blurb: 'Standard UE2 spawn weapon combining rapid bullets with chargeable under-barrel grenades.',
      primary: { name: 'Auto fire', dmg: 7, rof: 8.5, note: 'Light hitscan chip damage' },
      alt: { name: 'Charged grenade', dmg: 70, rof: 1.0, note: 'Hold to lob farther' },
      sfx: [], fav: ['assault'],
    },
    'shield-gun': {
      role: 'Melee', blurb: 'Charged impact piston on primary and a front-facing energy barrier that reflects hitscan fire.',
      primary: { name: 'Impact piston', dmg: 150, rof: 0.85, note: 'Full charge gibs at melee range; powers shield-jumps' },
      alt: { name: 'Energy shield', dmg: 0, rof: 1.0, note: 'Absorbs frontal damage and reflects beams' },
      sfx: [['Hammer', 'shield-impact']], fav: ['shield'],
    },
    'bio-rifle': {
      role: 'Bio', blurb: 'Fires quick caustic globs or charges a ten-ammo mega-blob that splatters on impact.',
      primary: { name: 'Bio glob', dmg: 21, rof: 3.0, note: 'Sticks to floors and walls' },
      alt: { name: 'Charged glob', dmg: 190, rof: 0.4, note: 'Max-charge blob kills even armored foes' },
      sfx: [['Launch', 'bio-fire']], fav: ['bio'],
    },
    'shock-rifle': {
      role: 'Energy', blurb: 'Tuned for UT2003’s faster dodge-jump pace with crisp hitscan beams and lethal air combos.',
      primary: { name: 'Shock beam', dmg: 45, rof: 1.43, note: 'High-precision hitscan beam' },
      alt: { name: 'Shock core', dmg: 45, rof: 1.67, note: 'Fast-cycling energy sphere' },
      combo: { name: 'Shock combo', dmg: 200, rof: 0.9, note: 'Massive 200-damage vortex explosion' },
      sfx: [['Beam', 'shock-fire'], ['Core', 'shock-alt'], ['Combo', 'shock-combo']], fav: ['shock'],
    },
    'link-gun': {
      role: 'Plasma', blurb: 'Fires plasma bolts or locks a green shaft onto teammates to supercharge their weapons.',
      primary: { name: 'Plasma bolts', dmg: 30, rof: 5.0, note: '150 DPS projectile stream' },
      alt: { name: 'Link beam', dmg: 14, rof: 10.0, note: '140 DPS shaft; boosts linked allies by +50% each' },
      sfx: [['Plasma', 'link-fire']], fav: ['link'],
    },
    'minigun': {
      role: 'Rapid', blurb: 'Six-barrel rotary cannon with a fast spray on primary and heavy, accurate rounds on alt.',
      primary: { name: 'Rapid spray', dmg: 7, rof: 18.0, note: 'Blistering close-range fire' },
      alt: { name: 'Heavy rounds', dmg: 14, rof: 8.5, note: 'Tighter accuracy at medium range' },
      sfx: [['Burst', 'minigun-fire']], fav: ['minigun'],
    },
    'flak-cannon': {
      role: 'Close', blurb: 'Nine hot shrapnel chunks that dominate corridors or an explosive flak shell over cover.',
      primary: { name: '9-chunk blast', dmg: 117, rof: 1.1, note: '9 × 13 dmg ricocheting chunks' },
      alt: { name: 'Flak shell', dmg: 90, rof: 0.95, note: 'Explosive shell plus secondary shrapnel' },
      sfx: [['Primary', 'flak-fire'], ['Shell', 'flak-alt']], fav: ['flak'],
    },
    'rocket-launcher': {
      role: 'Explosive', blurb: 'Triple-barrel launcher firing single rockets, three-rocket spreads, or tight spirals.',
      primary: { name: 'Single rocket', dmg: 90, rof: 1.1, note: 'Direct rocket hit + splash' },
      alt: { name: '3-rocket volley', dmg: 270, rof: 0.55, note: 'Load up to 3 rockets; tap primary mid-load for spiral' },
      sfx: [['Volley', 'rocket-fire']], fav: ['rocket'],
    },
    'lightning-gun': {
      role: 'Precision', blurb: 'High-voltage rail bolt replacing UT99’s sniper rifle with bright arcs and 140-damage headshots.',
      primary: { name: 'Lightning bolt', dmg: 70, rof: 0.67, note: 'Instant hitscan; chains lightly on impact' },
      alt: { name: 'Headshot / zoom', dmg: 140, rof: 0.67, note: 'Variable zoom + 140 dmg headshot' },
      sfx: [['Discharge', 'lightning-fire']], fav: ['lightning', 'sniper'],
    },
    'translocator': {
      role: 'Utility', blurb: 'Recharging beacon launcher with a built-in spy camera on the landed disc.',
      primary: { name: 'Launch beacon', dmg: 0, rof: 1.5, note: 'Up to 6 recharging uses' },
      alt: { name: 'Telefrag warp', dmg: 1000, rof: 1.5, note: 'Instant warp or telefrag' },
      sfx: [], fav: ['translocator'],
    },
    'ball-launcher': {
      role: 'Utility', blurb: 'Bombing Run carrier tool for passing the ball to teammates or blasting it through the goal.',
      primary: { name: 'Launch ball', dmg: 0, rof: 1.2, note: 'Pass or shoot for 3 points' },
      alt: { name: 'Teammate lock', dmg: 0, rof: 1.2, note: 'Locks pass onto an ally' },
      sfx: [], fav: ['ball'],
    },
    'ion-painter': {
      role: 'Super', blurb: 'Laser designator that calls an orbital Ion Cannon beam down on open-sky arenas.',
      primary: { name: 'Designate strike', dmg: 1000, rof: 0.2, note: 'Hold beam on target until orbital strike lands' },
      alt: { name: 'Zoom sight', dmg: 1000, rof: 0.2, note: 'Magnified targeting optic' },
      sfx: [['Orbital strike', 'ion-cannon']], fav: ['ion'],
    },
    'redeemer': {
      role: 'Super', blurb: 'Thermonuclear warhead with remote fly-by-wire camera and full arena shockwave.',
      primary: { name: 'Free-flight nuke', dmg: 1000, rof: 0.35, note: 'Instant devastation on impact' },
      alt: { name: 'Guided warhead', dmg: 1000, rof: 0.25, note: 'First-person guided missile' },
      sfx: [['Launch', 'redeemer-fire']], fav: ['redeemer'],
    },
  },

  ut2004: {
    'assault-rifle': {
      role: 'Sidearm', blurb: 'Twin-capable spawn rifle with steady hitscan rounds and lobbed under-barrel grenades.',
      primary: { name: 'Auto fire', dmg: 7, rof: 8.5, note: 'Doubles when dual-wielded' },
      alt: { name: 'Charged grenade', dmg: 70, rof: 1.0, note: 'Bouncing explosive grenade' },
      sfx: [], fav: ['assault'],
    },
    'shield-gun': {
      role: 'Melee', blurb: 'Point-blank hydraulic hammer, shield-jumping booster, and reflective frontal barrier.',
      primary: { name: 'Impact piston', dmg: 150, rof: 0.85, note: 'Full charge gibs on contact' },
      alt: { name: 'Energy shield', dmg: 0, rof: 1.0, note: 'Blocks damage and reflects hitscan' },
      sfx: [['Hammer', 'shield-impact']], fav: ['shield'],
    },
    'bio-rifle': {
      role: 'Bio', blurb: 'Covers PowerNodes and chokepoints with toxic globs or a 190-damage super-charge.',
      primary: { name: 'Bio glob', dmg: 21, rof: 3.0, note: 'Area-denial sludge' },
      alt: { name: 'Charged glob', dmg: 190, rof: 0.4, note: 'Splatters into smaller globs on hit' },
      sfx: [['Launch', 'bio-fire']], fav: ['bio'],
    },
    'shock-rifle': {
      role: 'Energy', blurb: 'The backbone of competitive UT2004 TAM and Duel: 45-damage beams and 200-damage combos.',
      primary: { name: 'Shock beam', dmg: 45, rof: 1.43, note: 'Crisp hitscan beam' },
      alt: { name: 'Shock core', dmg: 45, rof: 1.67, note: 'Plasma orb' },
      combo: { name: 'Shock combo', dmg: 200, rof: 0.9, note: 'High-radius implosion blast' },
      sfx: [['Beam', 'shock-fire'], ['Core', 'shock-alt'], ['Combo', 'shock-combo']], fav: ['shock'],
    },
    'link-gun': {
      role: 'Plasma', blurb: 'Repairs vehicles and Onslaught PowerNodes on alt-fire while doubling as a fierce plasma rifle.',
      primary: { name: 'Plasma bolts', dmg: 30, rof: 5.0, note: 'Fast rapid-fire plasma' },
      alt: { name: 'Repair / link beam', dmg: 14, rof: 10.0, note: '140 DPS; heals vehicles, nodes, and links allies' },
      sfx: [['Plasma', 'link-fire']], fav: ['link'],
    },
    'minigun': {
      role: 'Rapid', blurb: 'Relentless rotary fire that keeps flyers off balance and chews through light vehicles.',
      primary: { name: 'Rapid spray', dmg: 7, rof: 18.0, note: 'High-speed stream' },
      alt: { name: 'Heavy rounds', dmg: 14, rof: 8.5, note: 'Heavier, tighter shots' },
      sfx: [['Burst', 'minigun-fire']], fav: ['minigun'],
    },
    'flak-cannon': {
      role: 'Close', blurb: 'Close-quarters king: nine ricocheting shrapnel chunks or a devastating arcing shell.',
      primary: { name: '9-chunk blast', dmg: 117, rof: 1.1, note: '9 × 13 dmg point-blank spread' },
      alt: { name: 'Flak shell', dmg: 90, rof: 0.95, note: 'Explosive shell with shrapnel burst' },
      sfx: [['Primary', 'flak-fire'], ['Shell', 'flak-alt']], fav: ['flak'],
    },
    'rocket-launcher': {
      role: 'Explosive', blurb: 'Three-barrel launcher with target lock-on, horizontal spread, and tight spiral salvos.',
      primary: { name: 'Single rocket', dmg: 90, rof: 1.1, note: '90 dmg direct hit; locks on when tracking' },
      alt: { name: '3-rocket volley', dmg: 270, rof: 0.55, note: 'Loads up to 3 rockets' },
      sfx: [['Volley', 'rocket-fire']], fav: ['rocket'],
    },
    'lightning-gun': {
      role: 'Precision', blurb: 'Blinding hitscan rail bolt with 70 body damage and 140-damage headshots.',
      primary: { name: 'Lightning bolt', dmg: 70, rof: 0.67, note: 'Long-range electric bolt' },
      alt: { name: 'Headshot / zoom', dmg: 140, rof: 0.67, note: 'Zoom optic + 140 dmg headshot' },
      sfx: [['Discharge', 'lightning-fire']], fav: ['lightning'],
    },
    'sniper-rifle': {
      role: 'Precision', blurb: 'The Classic Sniper Rifle returned in UT2004 with smoke tracers and rapid 120-damage headshots.',
      primary: { name: 'Classic round', dmg: 60, rof: 0.85, note: 'Hits cleanly without giving away a bright bolt' },
      alt: { name: 'Headshot / zoom', dmg: 120, rof: 0.85, note: '120 dmg on headshot' },
      sfx: [['Shot', 'sniper-2k4']], fav: ['sniper'],
    },
    'avril': {
      role: 'Anti-Vehicle', blurb: 'Anti-Vehicle Rocket Launcher firing massive laser-guided missiles built to down Mantas and Goliaths.',
      primary: { name: 'Guided missile', dmg: 125, rof: 0.35, note: 'Tracks locked vehicles with high blast' },
      alt: { name: 'Lock-on zoom', dmg: 125, rof: 0.35, note: 'Laser designator for homing guidance' },
      sfx: [], fav: ['avril'],
    },
    'grenade-launcher': {
      role: 'Explosive', blurb: 'Onslaught sticky-bomb launcher that plants up to eight remote charges on vehicles or nodes.',
      primary: { name: 'Sticky grenade', dmg: 100, rof: 1.25, note: 'Clings to hulls, nodes, and players' },
      alt: { name: 'Detonate all', dmg: 100, rof: 1.25, note: 'Triggers every planted grenade at once' },
      sfx: [['Thump', 'grenade-2k4']], fav: ['grenade'],
    },
    'mine-layer': {
      role: 'Explosive', blurb: 'Deploys spider mines that scuttle toward enemies and chase your alt-fire laser dot.',
      primary: { name: 'Spider mine', dmg: 95, rof: 1.0, note: 'Up to 8 autonomous mines active' },
      alt: { name: 'Laser guide', dmg: 95, rof: 1.0, note: 'Directs nearby spider mines to a target' },
      sfx: [], fav: ['mine'],
    },
    'translocator': {
      role: 'Utility', blurb: 'Personal teleporter with a live disc camera for scouting routes and capturing flags.',
      primary: { name: 'Launch beacon', dmg: 0, rof: 1.5, note: 'Recharging beacon disc' },
      alt: { name: 'Telefrag warp', dmg: 1000, rof: 1.5, note: 'Instant teleport or telefrag' },
      sfx: [], fav: ['translocator'],
    },
    'ball-launcher': {
      role: 'Utility', blurb: 'Passes and shoots the Bombing Run ball while letting the carrier lock onto teammates.',
      primary: { name: 'Launch ball', dmg: 0, rof: 1.2, note: 'Throw or score' },
      alt: { name: 'Teammate lock', dmg: 0, rof: 1.2, note: 'Locks pass to ally' },
      sfx: [], fav: ['ball'],
    },
    'ion-painter': {
      role: 'Super', blurb: 'Marks an outdoor coordinate for a blinding orbital Ion Cannon strike.',
      primary: { name: 'Orbital strike', dmg: 1000, rof: 0.2, note: 'Devastates open-air PowerNodes' },
      alt: { name: 'Zoom sight', dmg: 1000, rof: 0.2, note: 'Long-range targeting optic' },
      sfx: [['Orbital strike', 'ion-cannon']], fav: ['ion'],
    },
    'target-painter': {
      role: 'Super', blurb: 'Calls in a supersonic bomber run that blankets an Onslaught lane in carpet bombs.',
      primary: { name: 'Airstrike call', dmg: 1000, rof: 0.18, note: 'Marks a bombing run across open terrain' },
      alt: { name: 'Zoom sight', dmg: 1000, rof: 0.18, note: 'Long-range targeting optic' },
      sfx: [], fav: ['target painter'],
    },
    'redeemer': {
      role: 'Super', blurb: 'One-shot tactical nuke that clears an entire Onslaught node or vehicle column.',
      primary: { name: 'Free-flight nuke', dmg: 1000, rof: 0.35, note: 'Straight-line nuclear warhead' },
      alt: { name: 'Guided warhead', dmg: 1000, rof: 0.25, note: 'Fly-by-wire missile camera' },
      sfx: [['Launch', 'redeemer-fire']], fav: ['redeemer'],
    },
  },

  ut3: {
    'impact-hammer': {
      role: 'Melee', blurb: 'UT99’s melee piston returned in UT3 with an EMP alt-fire that strips enemy powerups and damages vehicles.',
      primary: { name: 'Charged piston', dmg: 140, rof: 0.9, note: 'Point-blank gib or hammer-jump' },
      alt: { name: 'EMP blast', dmg: 60, rof: 1.2, note: 'Strips enemy belt/powerups and disrupts vehicles' },
      sfx: [['Discharge', 'hammer-fire']], fav: ['impact hammer'],
    },
    'enforcer': {
      role: 'Sidearm', blurb: 'Classic UT99 sidearm reborn in Unreal Engine 3 with three-round burst alt-fire and Akimbo dual-wield.',
      primary: { name: 'Single shot', dmg: 20, rof: 3.1, note: 'Accurate hitscan; doubles when dual-wielded' },
      alt: { name: '3-round burst', dmg: 60, rof: 1.4, note: 'Rapid 3×20 burst' },
      sfx: [['Shot', 'enforcer-fire']], fav: ['enforcer'],
    },
    'bio-rifle': {
      role: 'Bio', blurb: 'Heavy industrial sludge projector capable of rapid traps or a full-charge gib glob.',
      primary: { name: 'Bio glob', dmg: 21, rof: 3.1, note: 'Sticky toxic glob' },
      alt: { name: 'Charged glob', dmg: 185, rof: 0.42, note: 'Heavy charge bursts into splash droplets' },
      sfx: [['Fire', 'bio-fire']], fav: ['bio'],
    },
    'shock-rifle': {
      role: 'Energy', blurb: 'Heavy metallic redesign keeping the exact UT rhythm: 45-damage beams and 215-damage combos.',
      primary: { name: 'Shock beam', dmg: 45, rof: 1.3, note: 'Instant hitscan beam' },
      alt: { name: 'Shock core', dmg: 55, rof: 1.65, note: 'Glowing purple energy orb' },
      combo: { name: 'Shock combo', dmg: 215, rof: 0.85, note: 'Violent purple implosion wave' },
      sfx: [['Beam', 'shock-fire'], ['Combo', 'shock-combo']], fav: ['shock'],
    },
    'link-gun': {
      role: 'Plasma', blurb: 'Fires fast plasma bolts or projects an auto-tracking beam that heals nodes, vehicles, and allies.',
      primary: { name: 'Plasma bolts', dmg: 26, rof: 6.2, note: 'Rapid plasma stream' },
      alt: { name: 'Link beam', dmg: 14, rof: 10.0, note: '140 DPS shaft; heals Warfare nodes and vehicles' },
      sfx: [['Plasma', 'link-fire']], fav: ['link'],
    },
    'stinger-minigun': {
      role: 'Rapid', blurb: 'Merges Unreal’s Tarydium Stinger with the Minigun—fast crystal stream or heavy pinning spikes.',
      primary: { name: 'Tarydium stream', dmg: 14, rof: 10.0, note: 'High-RoF crystal hail' },
      alt: { name: 'Heavy shard', dmg: 38, rof: 2.5, note: 'High-knockback shard that pins ragdolls to walls' },
      sfx: [['Shard', 'stinger-fire']], fav: ['stinger', 'minigun'],
    },
    'flak-cannon': {
      role: 'Close', blurb: 'Chunky industrial shrapnel cannon blasting nine white-hot shards or a heavy flak shell.',
      primary: { name: '9-chunk blast', dmg: 162, rof: 0.91, note: '9 × 18 dmg chunks at point-blank' },
      alt: { name: 'Flak shell', dmg: 100, rof: 0.85, note: 'Direct 100 dmg shell + shrapnel' },
      sfx: [['Blast', 'flak-fire'], ['Shell', 'flak-alt']], fav: ['flak'],
    },
    'rocket-launcher': {
      role: 'Explosive', blurb: 'Loads up to three rockets in spread, spiral, or bouncy-grenade mode with heat-seeking lock.',
      primary: { name: 'Single rocket', dmg: 100, rof: 1.0, note: '100 dmg direct rocket' },
      alt: { name: '3-rocket volley', dmg: 300, rof: 0.5, note: 'Spread, spiral, or grenade load' },
      sfx: [['Launch', 'rocket-fire']], fav: ['rocket'],
    },
    'sniper-rifle': {
      role: 'Precision', blurb: 'Long-range tournament rifle with crisp 70-damage body shots and 140-damage headshots.',
      primary: { name: 'Rifle shot', dmg: 70, rof: 0.75, note: 'High-impact hitscan round' },
      alt: { name: 'Headshot / zoom', dmg: 140, rof: 0.75, note: 'Zoom scope + 140 dmg headshot' },
      sfx: [], fav: ['sniper'],
    },
    'avril': {
      role: 'Anti-Vehicle', blurb: 'Longbow anti-armor launcher firing guided rockets that can pause mid-air or lock onto Necris walkers.',
      primary: { name: 'Anti-armor rocket', dmg: 125, rof: 0.35, note: 'Massive bonus damage to vehicles' },
      alt: { name: 'Laser lock', dmg: 125, rof: 0.35, note: 'Locks onto vehicles and spider mines' },
      sfx: [['Launch', 'avril-fire']], fav: ['avril'],
    },
    'redeemer': {
      role: 'Super', blurb: 'Shoulder-fired nuclear missile towering over the wielder, with remote guidance.',
      primary: { name: 'Free-flight nuke', dmg: 1000, rof: 0.35, note: 'Clears entire Warfare nodes' },
      alt: { name: 'Guided warhead', dmg: 1000, rof: 0.25, note: 'Remote fly-by-wire camera' },
      sfx: [['Launch', 'redeemer-fire'], ['Explosion', 'redeemer-nuke']], fav: ['redeemer'],
    },
    'translocator': {
      role: 'Utility', blurb: 'Tactical teleport beacon for CTF routes and vertical flanks.',
      primary: { name: 'Launch beacon', dmg: 0, rof: 1.5, note: 'Throws destination disc' },
      alt: { name: 'Telefrag warp', dmg: 1000, rof: 1.5, note: 'Instant warp or telefrag' },
      sfx: [], fav: ['translocator'],
    },
  },

  ut4: {
    'impact-hammer': {
      role: 'Melee', blurb: 'Auto-releasing melee piston for hammer-jumping, close gibs, and EMP projectile deflection.',
      primary: { name: 'Charged piston', dmg: 140, rof: 0.9, note: 'High-impact melee + jump boost' },
      alt: { name: 'EMP blast', dmg: 40, rof: 1.3, note: 'Deflects projectiles and knocks targets back' },
      sfx: [], fav: ['impact hammer'],
    },
    'enforcer': {
      role: 'Sidearm', blurb: 'Crisp Unreal Engine 4 sidearm with single-shot accuracy and rapid three-round burst alt-fire.',
      primary: { name: 'Aimed shot', dmg: 20, rof: 3.3, note: 'Clean hitscan pistol' },
      alt: { name: '3-round burst', dmg: 60, rof: 1.4, note: 'Fast close-range burst' },
      sfx: [], fav: ['enforcer'],
    },
    'bio-rifle': {
      role: 'Bio', blurb: 'Fires toxic globs or deploys an alt-fire bio-web mine that tethers and bursts on nearby enemies.',
      primary: { name: 'Bio glob', dmg: 21, rof: 3.1, note: 'Sticky area denial' },
      alt: { name: 'Charged glob / web', dmg: 180, rof: 0.45, note: 'Huge charged glob or proximity web trap' },
      sfx: [['Fire', 'bio-fire'], ['Splash', 'bio-burst']], fav: ['bio'],
    },
    'shock-rifle': {
      role: 'Energy', blurb: 'Sleek UE4 Shock Rifle built around tight duels, moving shock combos, and crisp hitscan beams.',
      primary: { name: 'Shock beam', dmg: 45, rof: 1.3, note: 'Instant precision beam' },
      alt: { name: 'Shock core', dmg: 55, rof: 1.65, note: 'Energy sphere' },
      combo: { name: 'Shock combo', dmg: 215, rof: 0.85, note: 'Signature high-radius combo detonation' },
      sfx: [['Beam', 'shock-fire']], fav: ['shock'],
    },
    'link-gun': {
      role: 'Plasma', blurb: 'Fires fast plasma bolts on primary and a pulling, continuous plasma tether beam on alt-fire.',
      primary: { name: 'Plasma bolts', dmg: 26, rof: 6.2, note: 'Fast plasma stream' },
      alt: { name: 'Tether beam', dmg: 14, rof: 10.0, note: '140 DPS beam with subtle pull effect' },
      sfx: [['Plasma', 'link-fire']], fav: ['link'],
    },
    'minigun': {
      role: 'Rapid', blurb: 'UT4’s Tarydium Stinger Minigun: blistering crystal stream or heavy piercing alt-fire shards.',
      primary: { name: 'Crystal stream', dmg: 14, rof: 10.0, note: 'High-RoF suppressive hail' },
      alt: { name: 'Heavy shard', dmg: 35, rof: 2.5, note: 'Knockback crystal spikes' },
      sfx: [['Fire', 'minigun-fire']], fav: ['minigun', 'stinger'],
    },
    'flak-cannon': {
      role: 'Close', blurb: 'Nine hot shrapnel chunks and a heavy flak shell—the cleanest UE4 reimagining of a UT classic.',
      primary: { name: '9-chunk blast', dmg: 162, rof: 0.95, note: '9 × 18 dmg ricocheting chunks' },
      alt: { name: 'Flak shell', dmg: 100, rof: 0.85, note: 'Lobbed explosive shell + shrapnel' },
      sfx: [['Primary', 'flak-fire'], ['Shell', 'flak-alt']], fav: ['flak'],
    },
    'grenade-launcher': {
      role: 'Explosive', blurb: 'Dedicated bouncing and sticky grenade launcher designed for indirect corner pressure.',
      primary: { name: 'Bouncing grenade', dmg: 90, rof: 1.15, note: 'Ricochets around tight corridors' },
      alt: { name: 'Sticky / detonate', dmg: 90, rof: 1.15, note: 'Plants and remote-detonates charges' },
      sfx: [], fav: ['grenade'],
    },
    'rocket-launcher': {
      role: 'Explosive', blurb: 'Three-barrel launcher firing crisp single rockets, three-rocket bursts, or bouncing grenades.',
      primary: { name: 'Single rocket', dmg: 100, rof: 1.0, note: '100 dmg direct hit' },
      alt: { name: '3-rocket volley', dmg: 300, rof: 0.5, note: 'Loads up to 3 rockets' },
      sfx: [], fav: ['rocket'],
    },
    'sniper-rifle': {
      role: 'Precision', blurb: 'Heavy precision rifle with 70-damage body shots and clean 140-damage headshots.',
      primary: { name: 'Rifle shot', dmg: 70, rof: 0.72, note: 'Instant long-range hitscan' },
      alt: { name: 'Headshot / zoom', dmg: 140, rof: 0.72, note: 'Zoom optic + 140 dmg headshot' },
      sfx: [['Crack', 'sniper-fire']], fav: ['sniper'],
    },
    'lightning-rifle': {
      role: 'Precision', blurb: 'Pre-alpha electric rail rifle returning the UT2004 Lightning Gun feel with chain-lightning discharge.',
      primary: { name: 'Electric bolt', dmg: 70, rof: 0.68, note: 'High-voltage hitscan beam' },
      alt: { name: 'Headshot / zoom', dmg: 140, rof: 0.68, note: '140 dmg headshot + arc discharge' },
      sfx: [], fav: ['lightning'],
    },
    'redeemer': {
      role: 'Super', blurb: 'Guided tactical nuke—can be shot down mid-flight by a steady sniper or shock beam.',
      primary: { name: 'Free-flight nuke', dmg: 1000, rof: 0.35, note: 'Massive shockwave radius' },
      alt: { name: 'Guided warhead', dmg: 1000, rof: 0.25, note: 'Steerable missile camera' },
      sfx: [['Launch', 'redeemer-fire'], ['Detonation', 'redeemer-nuke']], fav: ['redeemer'],
    },
    'translocator': {
      role: 'Utility', blurb: 'High-speed CTF teleport disc with recharge indicator and telefrag lethality.',
      primary: { name: 'Launch beacon', dmg: 0, rof: 1.5, note: 'Throws destination disc' },
      alt: { name: 'Telefrag warp', dmg: 1000, rof: 1.5, note: 'Instant warp or telefrag' },
      sfx: [], fav: ['translocator'],
    },
  },
};

const LINEAGES = [
  {
    id: 'shock-rifle', name: 'Shock Rifle',
    blurb: 'From Unreal’s ASMD to UT4: beam, core, and the most iconic two-button combo in arena shooters.',
    versions: [['unreal', 'asmd'], ['ut99', 'shock-rifle'], ['ut2003', 'shock-rifle'], ['ut2004', 'shock-rifle'], ['ut3', 'shock-rifle'], ['ut4', 'shock-rifle']],
  },
  {
    id: 'flak-cannon', name: 'Flak Cannon',
    blurb: 'Yellow-and-black industrial fury—nine bouncing shrapnel chunks and a lobbed flak shell across every single game.',
    versions: [['unreal', 'flak-cannon'], ['ut99', 'flak-cannon'], ['ut2003', 'flak-cannon'], ['ut2004', 'flak-cannon'], ['ut3', 'flak-cannon'], ['ut4', 'flak-cannon']],
  },
  {
    id: 'rocket-launcher', name: 'Rocket Launcher',
    blurb: 'Started as the six-barrel Eightball Gun, tightened to three barrels in UE2–UE4, always built for multi-rocket salvos.',
    versions: [['unreal', 'eightball'], ['ut99', 'rocket-launcher'], ['ut2003', 'rocket-launcher'], ['ut2004', 'rocket-launcher'], ['ut3', 'rocket-launcher'], ['ut4', 'rocket-launcher']],
  },
  {
    id: 'bio-rifle', name: 'Bio-Rifle',
    blurb: 'Six generations of toxic Tarydium sludge—sticky floor traps on primary, one-shot mega-globs on alt.',
    versions: [['unreal', 'ges-bio-rifle'], ['ut99', 'bio-rifle'], ['ut2003', 'bio-rifle'], ['ut2004', 'bio-rifle'], ['ut3', 'bio-rifle'], ['ut4', 'bio-rifle']],
  },
  {
    id: 'minigun', name: 'Minigun & Stinger',
    blurb: 'Rapid hitscan lead in Unreal through UT2004, fused with the original Tarydium Stinger in UT3 and UT4.',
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
