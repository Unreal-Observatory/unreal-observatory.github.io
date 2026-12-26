/* Weapon figures and armour rules behind weapons/data/armory.json (written by build-armory.mjs).
 *
 * Where the numbers come from: the class defaults and scripts of each game's own packages.
 *   dmg  damage of one hit on a player. For a spread it is every chunk together, for a random range the middle.
 *   rof  shots per second. UE1: length of the fire animation or the Sleep between shots; UE2: FireRate; UE3 and UE4: FireInterval.
 *   est  true when the value sits in native code that cannot be read from the files. The page marks it with "≈".
 * Do not add a number from memory without est. */

/* One entry per armour a player can wear. tiers: [armour points above this floor, share of the damage they take]. */
export const ARMOR_RULES = {
  unreal: {
    maxHp: 200, amp: null,
    types: [
      { name: 'Kevlar Suit', max: 100, tiers: [[0, 0.8]] },
      { name: 'Assault Vest', max: 100, tiers: [[0, 0.9]] },
      { name: 'Shield Belt', max: 100, tiers: [[0, 1]] },
      { name: 'Power Shield', max: 200, tiers: [[0, 1]] },
    ],
  },
  ut99: {
    maxHp: 199, amp: 3,
    types: [
      { name: 'Thigh Pads', max: 50, tiers: [[0, 0.5]] },
      { name: 'Body Armor', max: 100, tiers: [[0, 0.75]] },
      { name: 'Shield Belt', max: 150, tiers: [[0, 1]] },
    ],
  },
  ut2003: {
    maxHp: 199, amp: 2,
    types: [
      { name: 'Shield Pack', max: 50, tiers: [[0, 1]] },
      { name: 'Super Shield Pack', max: 100, tiers: [[0, 1]] },
      { name: 'Both shields', max: 150, tiers: [[0, 1]] },
    ],
  },
  ut2004: {
    maxHp: 199, amp: 2,
    types: [
      { name: 'Shield Pack', max: 50, tiers: [[0, 0.5]] },
      { name: 'Super Shield Pack', max: 100, tiers: [[0, 0.75]] },
      { name: 'Both shields', max: 150, tiers: [[100, 1], [50, 0.75], [0, 0.5]] },
    ],
  },
  ut3: {
    maxHp: 199, amp: 2,
    types: [
      { name: 'Helmet', max: 20, tiers: [[0, 0.5]] },
      { name: 'Thigh Pads', max: 30, tiers: [[0, 0.5]] },
      { name: 'Armor Vest', max: 50, tiers: [[0, 0.75]] },
      { name: 'Shield Belt', max: 100, tiers: [[0, 1]] },
    ],
  },
  ut4: {
    maxHp: 199, amp: 2,
    types: [
      { name: 'Thigh Pads', max: 50, tiers: [[0, 0.5]] },
      { name: 'Chest Armor', max: 100, tiers: [[0, 0.5]] },
      { name: 'Shield Belt', max: 150, tiers: [[100, 1], [0, 0.5]] },
    ],
  },
};

export const SPECS = {
  unreal: {
    'dispersion-pistol': {
      role: 'Sidearm', blurb: 'Recharging energy pistol that starts on the Vortex Rikers and grows through four weapon power-ups.',
      primary: { name: 'Energy bolt', dmg: 15, rof: 2.7, note: 'Recharges by itself; power-ups raise a bolt to 25, 40, 55 and 75 damage' },
      alt: { name: 'Charged blast', dmg: 28, rof: 0.4, note: 'Hold for two seconds for a splash bolt; stronger with every power-up' },
      sfx: [['Fire', 'disp-fire']], fav: ['dispersion'],
    },
    'automag': {
      role: 'Sidearm', blurb: 'Reliable semi-auto pistol with a fast sideways gangsta-grip alt-fire.',
      primary: { name: 'Single shot', dmg: 17, rof: 2.8, note: 'Pinpoint hitscan' },
      alt: { name: 'Rapid tilt-fire', dmg: 17, rof: 4.6, note: 'Faster fire with wider spread' },
      sfx: [['Shot', 'automag-fire']], fav: ['automag'],
    },
    'stinger': {
      role: 'Rapid', blurb: 'Tarydium crystal shard projector—rapid single shards or a five-shard shotgun spread.',
      primary: { name: 'Shard stream', dmg: 14, rof: 5, note: 'Fast crystal projectiles' },
      alt: { name: '5-shard spread', dmg: 70, rof: 0.9, note: 'Five shards at once (5 × 14)' },
      sfx: [['Fire', 'stinger-fire']], fav: ['stinger'],
    },
    'asmd': {
      role: 'Energy', blurb: 'The original Shock Rifle: instant beam, slow energy core, and the series-defining shock combo.',
      primary: { name: 'Shock beam', dmg: 35, rof: 1.4, note: 'Instant hitscan beam with pushback' },
      alt: { name: 'Energy core', dmg: 55, rof: 2.1, note: 'Slow plasma sphere' },
      combo: { name: 'Shock combo', dmg: 215, rof: 0.85, note: 'Shoot the core with primary for a wide blast' },
      sfx: [['Beam', 'asmd-fire'], ['Core', 'asmd-alt'], ['Combo', 'asmd-combo']], fav: ['asmd', 'shock'],
    },
    'eightball': {
      role: 'Explosive', blurb: 'Loads up to six rockets or six bouncing grenades into a rotary barrel.',
      primary: { name: 'Rocket load (1–6)', dmg: 85, rof: 1.1, note: 'One rocket does 85; hold to load up to six (510 together)' },
      alt: { name: 'Grenade load (1–6)', dmg: 100, rof: 1.1, note: 'Bouncing timed grenades, 100 each' },
      sfx: [['Launch', 'eightball']], fav: ['eightball'],
    },
    'flak-cannon': {
      role: 'Close', blurb: 'Industrial scrap-metal cannon firing eight red-hot ricocheting shrapnel chunks or an explosive shell.',
      primary: { name: '8-chunk spread', dmg: 128, rof: 0.9, note: 'Eight ricocheting chunks × 16 damage at point-blank' },
      alt: { name: 'Flak shell', dmg: 70, rof: 0.9, note: 'Arcing shell that bursts into shrapnel on impact' },
      sfx: [['Primary', 'flak-fire'], ['Shell burst', 'flak-chunk']], fav: ['flak'],
    },
    'razorjack': {
      role: 'Close', blurb: 'Launches ricocheting razor blades capable of instant decapitation and mid-flight curve control.',
      primary: { name: 'Flat blade', dmg: 30, rof: 2.1, note: 'Ricochets off walls; 3.5× (105) on a headshot' },
      alt: { name: 'Guided blade', dmg: 30, rof: 2.1, note: 'Tilts and steers with your view' },
      sfx: [['Blade', 'razor-fire']], fav: ['razorjack'],
    },
    'ges-bio-rifle': {
      role: 'Bio', blurb: 'Sprays toxic Tarydium waste globs that cling to walls and floors as area-denial traps.',
      primary: { name: 'Toxic glob', dmg: 40, rof: 3.4, note: 'Sticks and explodes on contact or timeout' },
      alt: { name: 'Charged super-glob', dmg: 140, rof: 0.2, note: 'About 140 after a full charge of almost five seconds, less when released early' },
      sfx: [], fav: ['bio'],
    },
    'sniper-rifle': {
      role: 'Precision', blurb: 'High-caliber scoped rifle with instant hitscan rounds and lethal headshots.',
      primary: { name: 'Rifle round', dmg: 45, rof: 1.7, note: '100 damage on a headshot' },
      alt: { name: 'Headshot / zoom', dmg: 100, rof: 1.7, note: 'Alt-fire zooms; the figure is a headshot' },
      sfx: [['Shot', 'rifle-fire']], fav: ['sniper'],
    },
    'minigun': {
      role: 'Rapid', blurb: 'Rotary hitscan cannon that chews through armor at close and mid range.',
      primary: { name: 'Accurate stream', dmg: 10, rof: 7.7, note: '8–13 damage per bullet, steady and accurate' },
      alt: { name: 'Overdrive spray', dmg: 10, rof: 14.3, note: '8–13 per bullet at full spin, with a wide spread' },
      sfx: [['Spin & fire', 'minigun-fire']], fav: ['minigun'],
    },
    'combat-assault-rifle': {
      role: 'Rapid', blurb: 'Return to Na Pali marine rifle: a hail of light bullets, or five rounds spent on one explosive shot.',
      primary: { name: 'Automatic fire', dmg: 4, rof: 25, note: '2–6 damage per bullet, 2–11 in multiplayer; up to 25 bullets a second' },
      alt: { name: 'Explosive round', dmg: 30, rof: 1.1, est: true, note: '30 damage on a direct hit, for five rounds of ammo; its fire rate is approximate' },
      sfx: [['Burst', 'car-fire']], fav: ['combat assault'],
    },
    'grenade-launcher': {
      role: 'Explosive', blurb: 'Return to Na Pali launcher firing bouncing grenades or remote-detonated charges.',
      primary: { name: 'Timed grenade', dmg: 90, rof: 0.8, note: 'Explodes on contact with enemies or after its fuse' },
      alt: { name: 'Remote charge', dmg: 80, rof: 0.8, note: 'Goes off when you set it off' },
      sfx: [], fav: ['grenade'],
    },
    'rocket-launcher': {
      role: 'Explosive', blurb: 'Return to Na Pali heavy launcher with straight or guided rockets.',
      primary: { name: 'Heavy rocket', dmg: 80, rof: 1, note: 'Flies straight ahead' },
      alt: { name: 'Guided rocket', dmg: 80, rof: 1, note: 'Follows your crosshair mid-flight' },
      sfx: [['Launch', 'rl-fire']], fav: ['& rocket'],
    },
  },

  ut99: {
    'impact-hammer': {
      role: 'Melee', blurb: 'Pneumatic mining piston for point-blank gibs, rocket deflection, and impact-jumping across ledges.',
      primary: { name: 'Charged piston', dmg: 90, rof: 0.5, note: '60 damage per second of charge, up to 90; also launches you upward' },
      alt: { name: 'Deflecting pulse', dmg: 20, rof: 1.8, note: 'Up to 20 damage; throws projectiles back' },
      sfx: [], fav: ['impact hammer'],
    },
    'enforcer': {
      role: 'Sidearm', blurb: 'Standard tournament sidearm—pick up a second one to fire Akimbo.',
      primary: { name: 'Aimed shot', dmg: 17, rof: 2.6, note: 'Accurate hitscan; a second Enforcer doubles the fire' },
      alt: { name: 'Rapid tilt-fire', dmg: 17, rof: 3.5, note: 'Faster fire with wider spread' },
      sfx: [], fav: ['enforcer'],
    },
    'bio-rifle': {
      role: 'Bio', blurb: 'Coats doorways and flag stands in volatile Tarydium sludge that bursts into sub-globs.',
      primary: { name: 'Sludge glob', dmg: 20, rof: 3.5, note: 'Rapid sticky globs' },
      alt: { name: 'Charged super-glob', dmg: 320, rof: 0.2, note: 'About 320 on a direct hit after a full four-second charge, 75 to 135 for a short one' },
      sfx: [['Gel splash', 'bio-hit']], fav: ['bio'],
    },
    'shock-rifle': {
      role: 'Energy', blurb: 'The signature weapon of UT99: crisp hitscan beam, drifting plasma core, and a room-clearing combo.',
      primary: { name: 'Shock beam', dmg: 40, rof: 1.3, note: 'Instant hitscan beam with momentum push' },
      alt: { name: 'Shock core', dmg: 55, rof: 1.9, note: 'Moving plasma orb' },
      combo: { name: 'Shock combo', dmg: 165, rof: 0.9, note: 'Primary beam detonates the core in a huge radius' },
      sfx: [['Beam', 'shock-fire'], ['Core', 'shock-core'], ['Combo', 'shock-combo']], fav: ['shock'],
    },
    'pulse-gun': {
      role: 'Plasma', blurb: 'Rapid green plasma spheres on primary and a continuous melting shaft on alt-fire.',
      primary: { name: 'Plasma stream', dmg: 20, rof: 5.6, note: 'Fast glowing projectiles' },
      alt: { name: 'Plasma shaft', dmg: 7.2, rof: 10, note: 'Continuous close-range beam, 72 damage a second' },
      sfx: [['Plasma', 'pulse-fire']], fav: ['pulse'],
    },
    'ripper': {
      role: 'Close', blurb: 'Sends bouncing titanium discs down corridors—headshots take heads clean off.',
      primary: { name: 'Ricochet disc', dmg: 30, rof: 2.6, note: 'Bounces off walls; 105 on a headshot' },
      alt: { name: 'Explosive disc', dmg: 34, rof: 1.4, note: 'Explodes on impact with splash knockback' },
      sfx: [['Blade', 'ripper-alt']], fav: ['ripper'],
    },
    'minigun': {
      role: 'Rapid', blurb: 'Hitscan bullet hose that shreds open-air jumpers and finishes wounded opponents.',
      primary: { name: 'Tight stream', dmg: 11, rof: 7.7, note: '9–14 damage per bullet, accurate' },
      alt: { name: 'High-speed spray', dmg: 11, rof: 12.5, note: '9–14 per bullet at full spin, with a wide spread' },
      sfx: [], fav: ['minigun'],
    },
    'flak-cannon': {
      role: 'Close', blurb: 'Eight blazing shrapnel chunks up close or a lobbed flak shell that shreds around corners.',
      primary: { name: '8-chunk blast', dmg: 128, rof: 0.9, note: 'Eight chunks × 16 damage at point-blank; they ricochet' },
      alt: { name: 'Flak shell', dmg: 70, rof: 0.9, note: 'Arcing shell + shrapnel splash' },
      sfx: [], fav: ['flak'],
    },
    'rocket-launcher': {
      role: 'Explosive', blurb: 'Loads up to six homing or spread rockets—or a shower of bouncing grenades.',
      primary: { name: 'Rocket (1–6 load)', dmg: 75, rof: 1.1, note: 'One rocket does 75; hold to load up to six (450 together)' },
      alt: { name: 'Grenades (1–6)', dmg: 80, rof: 1.1, note: 'Bouncing grenades for blind corners, 80 each' },
      sfx: [], fav: ['rocket'],
    },
    'sniper-rifle': {
      role: 'Precision', blurb: 'Fast-cycling tournament sniper rifle—deadly on Facing Worlds and Morpheus.',
      primary: { name: 'Rifle shot', dmg: 45, rof: 1.5, note: '100 damage on a headshot' },
      alt: { name: 'Headshot / zoom', dmg: 100, rof: 1.5, note: 'Alt-fire zooms; the figure is a headshot' },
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
      primary: { name: 'InstaGib beam', dmg: 1000, rof: 0.9, note: 'One-shot vaporization at any range' },
      alt: { name: 'InstaGib beam', dmg: 1000, rof: 0.9, note: 'Same lethal beam on both triggers' },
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
      primary: { name: 'Continuous saw', dmg: 20, rof: 6.7, note: 'Constant close-contact damage' },
      alt: { name: 'Wide slash', dmg: 110, rof: 1.8, note: 'Sideways decapitating swing' },
      sfx: [], fav: ['chainsaw'],
    },
  },

  ut2003: {
    'assault-rifle': {
      role: 'Sidearm', blurb: 'Standard UE2 spawn weapon combining rapid bullets with chargeable under-barrel grenades.',
      primary: { name: 'Auto fire', dmg: 7, rof: 6.7, note: 'Light hitscan chip damage' },
      alt: { name: 'Charged grenade', dmg: 70, rof: 1, note: 'Hold to lob farther' },
      sfx: [], fav: ['assault'],
    },
    'shield-gun': {
      role: 'Melee', blurb: 'Charged impact piston on primary and a front-facing energy barrier that reflects hitscan fire.',
      primary: { name: 'Impact piston', dmg: 150, rof: 0.4, note: '40 to 150 damage depending on the charge; powers shield-jumps' },
      alt: { name: 'Energy shield', dmg: 0, rof: 1, note: 'Absorbs frontal damage and reflects beams' },
      sfx: [['Hammer', 'shield-impact']], fav: ['shield'],
    },
    'bio-rifle': {
      role: 'Bio', blurb: 'Fires quick caustic globs or charges a ten-ammo mega-blob that splatters on impact.',
      primary: { name: 'Bio glob', dmg: 43, rof: 3, note: 'Sticks to floors and walls' },
      alt: { name: 'Charged glob', dmg: 250, rof: 0.4, note: 'Up to 250 for a full ten-ammo charge' },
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
      primary: { name: 'Plasma bolts', dmg: 30, rof: 5, note: '150 damage a second as a projectile stream' },
      alt: { name: 'Link beam', dmg: 15, rof: 5, note: '75 damage a second; every linked teammate adds +150%' },
      sfx: [['Plasma', 'link-fire']], fav: ['link'],
    },
    'minigun': {
      role: 'Rapid', blurb: 'Six-barrel rotary cannon with a fast spray on primary and heavy, accurate rounds on alt.',
      primary: { name: 'Rapid spray', dmg: 7, rof: 15, note: '6–7 damage per bullet' },
      alt: { name: 'Heavy rounds', dmg: 13, rof: 5, note: '12–14 per bullet, tighter at medium range' },
      sfx: [['Burst', 'minigun-fire']], fav: ['minigun'],
    },
    'flak-cannon': {
      role: 'Close', blurb: 'Nine hot shrapnel chunks that dominate corridors or an explosive flak shell over cover.',
      primary: { name: '9-chunk blast', dmg: 117, rof: 1.18, note: 'Nine ricocheting chunks × 13 damage' },
      alt: { name: 'Flak shell', dmg: 90, rof: 1, note: 'Explosive shell plus secondary shrapnel' },
      sfx: [['Primary', 'flak-fire'], ['Shell', 'flak-alt']], fav: ['flak'],
    },
    'rocket-launcher': {
      role: 'Explosive', blurb: 'Triple-barrel launcher firing single rockets, three-rocket spreads, or tight spirals.',
      primary: { name: 'Single rocket', dmg: 90, rof: 1.1, note: 'Direct rocket hit + splash' },
      alt: { name: '3-rocket volley', dmg: 270, rof: 0.55, note: 'Load up to three rockets; tap primary mid-load for a spiral' },
      sfx: [['Volley', 'rocket-fire']], fav: ['rocket'],
    },
    'lightning-gun': {
      role: 'Precision', blurb: 'High-voltage rail bolt replacing UT99’s sniper rifle with bright arcs and 140-damage headshots.',
      primary: { name: 'Lightning bolt', dmg: 70, rof: 0.56, note: 'Instant hitscan; chains lightly on impact' },
      alt: { name: 'Headshot / zoom', dmg: 140, rof: 0.56, note: 'Alt-fire zooms; the figure is a headshot' },
      sfx: [['Discharge', 'lightning-fire']], fav: ['lightning', 'sniper'],
    },
    'translocator': {
      role: 'Utility', blurb: 'Recharging beacon launcher with a built-in spy camera on the landed disc.',
      primary: { name: 'Launch beacon', dmg: 0, rof: 4, note: 'Up to 6 recharging uses' },
      alt: { name: 'Telefrag warp', dmg: 1000, rof: 4, note: 'Instant warp or telefrag' },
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
      primary: { name: 'Designate strike', dmg: 150, rof: 0.2, note: '150 damage per blast wave, six waves in a row' },
      alt: { name: 'Zoom sight', dmg: 0, rof: 0.2, note: 'Magnified targeting optic' },
      sfx: [['Orbital strike', 'ion-cannon']], fav: ['ion'],
    },
    'redeemer': {
      role: 'Super', blurb: 'Thermonuclear warhead with remote fly-by-wire camera and full arena shockwave.',
      primary: { name: 'Free-flight nuke', dmg: 250, rof: 0.35, note: '250 damage per blast wave, six growing waves in a row' },
      alt: { name: 'Guided warhead', dmg: 250, rof: 0.25, note: 'First-person guided missile with the same six waves' },
      sfx: [['Launch', 'redeemer-fire']], fav: ['redeemer'],
    },
  },

  ut2004: {
    'assault-rifle': {
      role: 'Sidearm', blurb: 'Twin-capable spawn rifle with steady hitscan rounds and lobbed under-barrel grenades.',
      primary: { name: 'Auto fire', dmg: 7, rof: 6.25, note: 'Doubles when dual-wielded' },
      alt: { name: 'Charged grenade', dmg: 70, rof: 1, note: 'Bouncing explosive grenade' },
      sfx: [], fav: ['assault'],
    },
    'shield-gun': {
      role: 'Melee', blurb: 'Point-blank hydraulic hammer, shield-jumping booster, and reflective frontal barrier.',
      primary: { name: 'Impact piston', dmg: 150, rof: 0.4, note: '40 to 150 damage depending on the charge' },
      alt: { name: 'Energy shield', dmg: 0, rof: 1, note: 'Blocks damage and reflects hitscan' },
      sfx: [['Hammer', 'shield-impact']], fav: ['shield'],
    },
    'bio-rifle': {
      role: 'Bio', blurb: 'Covers PowerNodes and chokepoints with toxic globs or a 210-damage super-charge.',
      primary: { name: 'Bio glob', dmg: 39, rof: 3, note: 'Area-denial sludge' },
      alt: { name: 'Charged glob', dmg: 210, rof: 0.4, note: 'Up to 210 for a full charge; splatters into smaller globs' },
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
      primary: { name: 'Plasma bolts', dmg: 30, rof: 5, note: 'Fast rapid-fire plasma' },
      alt: { name: 'Repair / link beam', dmg: 9, rof: 8.3, note: '75 damage a second; heals vehicles and nodes, and every linked teammate adds +150%' },
      sfx: [['Plasma', 'link-fire']], fav: ['link'],
    },
    'minigun': {
      role: 'Rapid', blurb: 'Relentless rotary fire that keeps flyers off balance and chews through light vehicles.',
      primary: { name: 'Rapid spray', dmg: 7, rof: 15, note: '7–8 damage per bullet' },
      alt: { name: 'Heavy rounds', dmg: 15, rof: 5, note: '14–16 per bullet, tighter shots' },
      sfx: [['Burst', 'minigun-fire']], fav: ['minigun'],
    },
    'flak-cannon': {
      role: 'Close', blurb: 'Close-quarters king: nine ricocheting shrapnel chunks or a devastating arcing shell.',
      primary: { name: '9-chunk blast', dmg: 117, rof: 1.12, note: 'Nine chunks × 13 damage at point-blank' },
      alt: { name: 'Flak shell', dmg: 90, rof: 0.9, note: 'Explosive shell with shrapnel burst' },
      sfx: [['Primary', 'flak-fire'], ['Shell', 'flak-alt']], fav: ['flak'],
    },
    'rocket-launcher': {
      role: 'Explosive', blurb: 'Three-barrel launcher with target lock-on, horizontal spread, and tight spiral salvos.',
      primary: { name: 'Single rocket', dmg: 90, rof: 1.1, note: '90 on a direct hit; locks on when tracking' },
      alt: { name: '3-rocket volley', dmg: 270, rof: 0.55, note: 'Loads up to 3 rockets' },
      sfx: [['Volley', 'rocket-fire']], fav: ['rocket'],
    },
    'lightning-gun': {
      role: 'Precision', blurb: 'Blinding hitscan rail bolt with 70 body damage and 140-damage headshots.',
      primary: { name: 'Lightning bolt', dmg: 70, rof: 0.63, note: 'Long-range electric bolt' },
      alt: { name: 'Headshot / zoom', dmg: 140, rof: 0.63, note: 'Alt-fire zooms; the figure is a headshot' },
      sfx: [['Discharge', 'lightning-fire']], fav: ['lightning'],
    },
    'sniper-rifle': {
      role: 'Precision', blurb: 'The Classic Sniper Rifle returned in UT2004 with a puff of smoke and 120-damage headshots.',
      primary: { name: 'Classic round', dmg: 60, rof: 0.75, note: 'Hits cleanly without giving away a bright bolt' },
      alt: { name: 'Headshot / zoom', dmg: 120, rof: 0.75, note: 'Alt-fire zooms; the figure is a headshot' },
      sfx: [['Shot', 'sniper-2k4']], fav: ['sniper'],
    },
    'avril': {
      role: 'Anti-Vehicle', blurb: 'Anti-Vehicle Rocket Launcher firing massive laser-guided missiles built to down Mantas and Goliaths.',
      primary: { name: 'Guided missile', dmg: 125, rof: 0.25, note: 'One missile every four seconds; tracks locked vehicles' },
      alt: { name: 'Lock-on zoom', dmg: 0, rof: 0.25, note: 'Zooms and keeps the lock for homing guidance' },
      sfx: [], fav: ['avril'],
    },
    'grenade-launcher': {
      role: 'Explosive', blurb: 'Onslaught sticky-bomb launcher that plants up to eight remote charges on vehicles or nodes.',
      primary: { name: 'Sticky grenade', dmg: 100, rof: 1.54, note: 'Clings to hulls, nodes, and players' },
      alt: { name: 'Detonate all', dmg: 100, rof: 1.54, note: 'Triggers every planted grenade at once, 100 each' },
      sfx: [['Thump', 'grenade-2k4']], fav: ['grenade'],
    },
    'mine-layer': {
      role: 'Explosive', blurb: 'Deploys spider mines that scuttle toward enemies and chase your alt-fire laser dot.',
      primary: { name: 'Spider mine', dmg: 95, rof: 0.9, note: 'Several mines hunt on their own' },
      alt: { name: 'Laser guide', dmg: 0, rof: 0.9, note: 'Directs nearby spider mines to a target' },
      sfx: [], fav: ['mine'],
    },
    'translocator': {
      role: 'Utility', blurb: 'Personal teleporter with a live disc camera for scouting routes and capturing flags.',
      primary: { name: 'Launch beacon', dmg: 0, rof: 4, note: 'Recharging beacon disc' },
      alt: { name: 'Telefrag warp', dmg: 1000, rof: 4, note: 'Instant teleport or telefrag' },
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
      primary: { name: 'Orbital strike', dmg: 150, rof: 0.2, note: '150 damage per blast wave, six waves in a row' },
      alt: { name: 'Zoom sight', dmg: 0, rof: 0.2, note: 'Long-range targeting optic' },
      sfx: [['Orbital strike', 'ion-cannon']], fav: ['ion'],
    },
    'target-painter': {
      role: 'Super', blurb: 'Calls in a supersonic bomber run that blankets an Onslaught lane in carpet bombs.',
      primary: { name: 'Airstrike call', dmg: 600, rof: 0.18, note: '600 damage per bomb, a whole row of them' },
      alt: { name: 'Zoom sight', dmg: 0, rof: 0.18, note: 'Long-range targeting optic' },
      sfx: [], fav: ['target painter'],
    },
    'redeemer': {
      role: 'Super', blurb: 'One-shot tactical nuke that clears an entire Onslaught node or vehicle column.',
      primary: { name: 'Free-flight nuke', dmg: 250, rof: 0.35, note: '250 damage per blast wave, six growing waves in a row' },
      alt: { name: 'Guided warhead', dmg: 250, rof: 0.25, note: 'Fly-by-wire missile camera with the same six waves' },
      sfx: [['Launch', 'redeemer-fire']], fav: ['redeemer'],
    },
  },

  ut3: {
    'impact-hammer': {
      role: 'Melee', blurb: 'UT99’s melee piston returned in UT3 with an EMP alt-fire that strips enemy powerups and damages vehicles.',
      primary: { name: 'Charged piston', dmg: 140, rof: 0.4, note: '20 to 140 damage depending on the charge; hammer-jumps too' },
      alt: { name: 'EMP blast', dmg: 0, rof: 0.9, note: 'Knocks powerups off players; up to 150 damage to vehicles' },
      sfx: [['Discharge', 'hammer-fire']], fav: ['impact hammer'],
    },
    'enforcer': {
      role: 'Sidearm', blurb: 'Classic UT99 sidearm reborn in Unreal Engine 3 with three-round burst alt-fire and Akimbo dual-wield.',
      primary: { name: 'Single shot', dmg: 20, rof: 2.8, note: 'Accurate hitscan; doubles when dual-wielded' },
      alt: { name: '3-round burst', dmg: 60, rof: 1.4, est: true, note: 'Three quick shots × 20; the pause between bursts is approximate' },
      sfx: [['Shot', 'enforcer-fire']], fav: ['enforcer'],
    },
    'bio-rifle': {
      role: 'Bio', blurb: 'Heavy industrial sludge projector capable of rapid traps or a full-charge gib glob.',
      primary: { name: 'Bio glob', dmg: 21, rof: 2.9, note: 'Sticky toxic glob' },
      alt: { name: 'Charged glob', dmg: 210, rof: 0.4, est: true, note: 'Ten times a normal glob when fully charged; bursts into droplets' },
      sfx: [['Fire', 'bio-fire']], fav: ['bio'],
    },
    'shock-rifle': {
      role: 'Energy', blurb: 'Heavy metallic redesign keeping the exact UT rhythm: 45-damage beams and 215-damage combos.',
      primary: { name: 'Shock beam', dmg: 45, rof: 1.3, note: 'Instant hitscan beam' },
      alt: { name: 'Shock core', dmg: 55, rof: 1.67, note: 'Glowing purple energy orb' },
      combo: { name: 'Shock combo', dmg: 215, rof: 0.85, note: 'Violent purple implosion wave' },
      sfx: [['Beam', 'shock-fire'], ['Combo', 'shock-combo']], fav: ['shock'],
    },
    'link-gun': {
      role: 'Plasma', blurb: 'Fires fast plasma bolts or projects an auto-tracking beam that heals nodes, vehicles, and allies.',
      primary: { name: 'Plasma bolts', dmg: 26, rof: 6.25, note: 'Rapid plasma stream' },
      alt: { name: 'Link beam', dmg: 10, rof: 10, note: '100 damage a second; heals Warfare nodes and vehicles' },
      sfx: [['Plasma', 'link-fire']], fav: ['link'],
    },
    'stinger-minigun': {
      role: 'Rapid', blurb: 'Merges Unreal’s Tarydium Stinger with the Minigun—fast crystal stream or heavy pinning spikes.',
      primary: { name: 'Tarydium stream', dmg: 14, rof: 10, note: 'High-RoF crystal hail' },
      alt: { name: 'Heavy shard', dmg: 38, rof: 3.6, note: 'High-knockback shard that pins ragdolls to walls' },
      sfx: [['Shard', 'stinger-fire']], fav: ['stinger', 'minigun'],
    },
    'flak-cannon': {
      role: 'Close', blurb: 'Chunky industrial shrapnel cannon blasting nine white-hot shards or a heavy flak shell.',
      primary: { name: '9-chunk blast', dmg: 162, rof: 0.91, note: 'Nine chunks × 18 damage at point-blank' },
      alt: { name: 'Flak shell', dmg: 100, rof: 0.91, note: 'Direct 100-damage shell + shrapnel' },
      sfx: [['Blast', 'flak-fire'], ['Shell', 'flak-alt']], fav: ['flak'],
    },
    'rocket-launcher': {
      role: 'Explosive', blurb: 'Loads up to three rockets in spread, spiral, or bouncy-grenade mode with heat-seeking lock.',
      primary: { name: 'Single rocket', dmg: 100, rof: 1, note: '100 on a direct hit' },
      alt: { name: '3-rocket volley', dmg: 300, rof: 0.5, note: 'Spread, spiral, or grenade load' },
      sfx: [['Launch', 'rocket-fire']], fav: ['rocket'],
    },
    'sniper-rifle': {
      role: 'Precision', blurb: 'Long-range tournament rifle with crisp 70-damage body shots and 140-damage headshots.',
      primary: { name: 'Rifle shot', dmg: 70, rof: 0.75, note: 'High-impact hitscan round' },
      alt: { name: 'Headshot / zoom', dmg: 140, rof: 0.75, note: 'Alt-fire zooms; the figure is a headshot' },
      sfx: [], fav: ['sniper'],
    },
    'avril': {
      role: 'Anti-Vehicle', blurb: 'Longbow anti-armor launcher firing guided rockets that lock onto vehicles and Necris walkers.',
      primary: { name: 'Anti-armor rocket', dmg: 125, rof: 0.25, note: 'One rocket every four seconds' },
      alt: { name: 'Laser lock', dmg: 0, rof: 0.25, note: 'Locks onto vehicles and guides spider mines' },
      sfx: [['Launch', 'avril-fire']], fav: ['avril'],
    },
    'redeemer': {
      role: 'Super', blurb: 'Shoulder-fired nuclear missile towering over the wielder, with remote guidance.',
      primary: { name: 'Free-flight nuke', dmg: 250, rof: 0.35, note: '250 damage per blast wave, several growing waves in a row' },
      alt: { name: 'Guided warhead', dmg: 250, rof: 0.25, note: 'Remote fly-by-wire camera with the same waves' },
      sfx: [['Launch', 'redeemer-fire'], ['Explosion', 'redeemer-nuke']], fav: ['redeemer'],
    },
    'translocator': {
      role: 'Utility', blurb: 'Tactical teleport beacon for CTF routes and vertical flanks.',
      primary: { name: 'Launch beacon', dmg: 0, rof: 4, note: 'Throws destination disc' },
      alt: { name: 'Telefrag warp', dmg: 1000, rof: 4, note: 'Instant warp or telefrag' },
      sfx: [], fav: ['translocator'],
    },
  },

  ut4: {
    'impact-hammer': {
      role: 'Melee', blurb: 'Melee piston for hammer-jumping, close gibs, and knocking projectiles away.',
      primary: { name: 'Charged piston', dmg: 140, rof: 0.9, note: 'High-impact melee + jump boost' },
      alt: { name: 'Projectile shield', dmg: 0, rof: 0.75, note: 'Knocks incoming projectiles away' },
      sfx: [], fav: ['impact hammer'],
    },
    'enforcer': {
      role: 'Sidearm', blurb: 'Crisp Unreal Engine 4 sidearm with single-shot accuracy and rapid burst alt-fire.',
      primary: { name: 'Aimed shot', dmg: 22, rof: 3, note: 'Clean hitscan pistol' },
      alt: { name: '3-round burst', dmg: 66, rof: 1, est: true, note: 'One burst a second, 22 per bullet; three bullets assumed' },
      sfx: [], fav: ['enforcer'],
    },
    'bio-rifle': {
      role: 'Bio', blurb: 'Fires toxic globs, or charges up one big glob that sticks and waits.',
      primary: { name: 'Bio glob', dmg: 21, rof: 3.1, est: true, note: 'Sticky area denial' },
      alt: { name: 'Charged glob', dmg: 180, rof: 0.45, est: true, note: 'Grows with the charge' },
      sfx: [['Fire', 'bio-fire'], ['Splash', 'bio-burst']], fav: ['bio'],
    },
    'shock-rifle': {
      role: 'Energy', blurb: 'Sleek UE4 Shock Rifle built around tight duels, moving shock combos, and crisp hitscan beams.',
      primary: { name: 'Shock beam', dmg: 45, rof: 1.43, note: 'Instant precision beam' },
      alt: { name: 'Shock core', dmg: 45, rof: 1.61, note: 'Energy sphere' },
      combo: { name: 'Shock combo', dmg: 199, rof: 0.85, note: 'Signature high-radius combo detonation' },
      sfx: [['Beam', 'shock-fire']], fav: ['shock'],
    },
    'link-gun': {
      role: 'Plasma', blurb: 'Fires fast plasma bolts on primary and a pulling, continuous plasma tether beam on alt-fire.',
      primary: { name: 'Plasma bolts', dmg: 26, rof: 7.75, est: true, note: 'Fast plasma stream; the damage per bolt is approximate' },
      alt: { name: 'Tether beam', dmg: 28, rof: 4, note: '112 damage a second, with a pull' },
      sfx: [['Plasma', 'link-fire']], fav: ['link'],
    },
    'minigun': {
      role: 'Rapid', blurb: 'UT4’s Minigun: a blistering bullet stream or bursting shards on alt-fire.',
      primary: { name: 'Bullet stream', dmg: 12, rof: 11.4, note: 'High-RoF suppressive hail' },
      alt: { name: 'Bursting shard', dmg: 12, rof: 3, note: '12 on the hit, plus the shards it bursts into' },
      sfx: [['Fire', 'minigun-fire']], fav: ['minigun', 'stinger'],
    },
    'flak-cannon': {
      role: 'Close', blurb: 'Hot shrapnel chunks and a heavy flak shell—the cleanest UE4 reimagining of a UT classic.',
      primary: { name: 'Chunk blast', dmg: 100, rof: 1.25, est: true, note: '12 for the centre chunk and 11 for each other one; nine chunks assumed' },
      alt: { name: 'Flak shell', dmg: 100, rof: 1, est: true, note: 'Lobbed explosive shell + shrapnel' },
      sfx: [['Primary', 'flak-fire'], ['Shell', 'flak-alt']], fav: ['flak'],
    },
    'grenade-launcher': {
      role: 'Explosive', blurb: 'Dedicated bouncing and sticky grenade launcher designed for indirect corner pressure.',
      primary: { name: 'Bouncing grenade', dmg: 90, rof: 1.15, est: true, note: '90 at the centre of the blast; the fire rate is approximate' },
      alt: { name: 'Sticky / detonate', dmg: 90, rof: 1.15, est: true, note: 'Plants and remote-detonates charges, 90 each' },
      sfx: [], fav: ['grenade'],
    },
    'rocket-launcher': {
      role: 'Explosive', blurb: 'Three-barrel launcher firing crisp single rockets, three-rocket bursts, or bouncing grenades.',
      primary: { name: 'Single rocket', dmg: 100, rof: 1, est: true, note: 'Direct hit + splash' },
      alt: { name: '3-rocket volley', dmg: 300, rof: 0.5, est: true, note: 'Loads up to 3 rockets' },
      sfx: [], fav: ['rocket'],
    },
    'sniper-rifle': {
      role: 'Precision', blurb: 'Heavy precision rifle with 65-damage body shots and far deadlier headshots.',
      primary: { name: 'Rifle shot', dmg: 65, rof: 0.77, note: 'Instant long-range hitscan' },
      alt: { name: 'Headshot / zoom', dmg: 125, rof: 0.77, est: true, note: 'Alt-fire zooms; the figure is a headshot' },
      sfx: [['Crack', 'sniper-fire']], fav: ['sniper'],
    },
    'lightning-rifle': {
      role: 'Precision', blurb: 'Pre-alpha electric rail rifle returning the UT2004 Lightning Gun feel with chain-lightning discharge.',
      primary: { name: 'Electric bolt', dmg: 45, rof: 1.1, note: 'High-voltage hitscan beam' },
      alt: { name: 'Headshot / zoom', dmg: 125, rof: 1.1, est: true, note: 'Alt-fire zooms; the figure is a headshot' },
      sfx: [], fav: ['lightning'],
    },
    'redeemer': {
      role: 'Super', blurb: 'Guided tactical nuke—can be shot down mid-flight by a steady sniper or shock beam.',
      primary: { name: 'Free-flight nuke', dmg: 500, rof: 0.35, est: true, note: 'Massive shockwave radius' },
      alt: { name: 'Guided warhead', dmg: 500, rof: 0.25, note: '500 at the centre of the blast; steerable missile camera' },
      sfx: [['Launch', 'redeemer-fire'], ['Detonation', 'redeemer-nuke']], fav: ['redeemer'],
    },
    'translocator': {
      role: 'Utility', blurb: 'High-speed CTF teleport disc with recharge indicator and telefrag lethality.',
      primary: { name: 'Launch beacon', dmg: 0, rof: 4, note: 'Throws destination disc' },
      alt: { name: 'Telefrag warp', dmg: 1000, rof: 4, note: 'Instant warp or telefrag' },
      sfx: [], fav: ['translocator'],
    },
  },
};
