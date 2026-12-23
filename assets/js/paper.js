/* Studio backdrops. The game decides the hue, the skin decides the brightness:
 * a dark skin gets light paper, a light skin gets dark paper, a mixed one gets tinted grey.
 * bots/data/skins.json holds the measured tone of every character (scripts/render-figures.mjs).
 */
export const ERAS = [
  { id: 'unreal', name: 'Unreal', long: 'Unreal', year: 1998, hue: 200, c: [0.055, 0.026, 0.045] },
  { id: 'ut99', name: 'UT99', long: 'Unreal Tournament', year: 1999, hue: 76, c: [0.055, 0.026, 0.070] },
  { id: 'ut2003', name: 'UT2003', long: 'Unreal Tournament 2003', year: 2002, hue: 262, c: [0.095, 0.034, 0.046] },
  { id: 'ut2004', name: 'UT2004', long: 'Unreal Tournament 2004', year: 2004, hue: 322, c: [0.085, 0.032, 0.042] },
  { id: 'ut3', name: 'UT3', long: 'Unreal Tournament 3', year: 2007, hue: 30, c: [0.105, 0.036, 0.046] },
  { id: 'ut4', name: 'UT4', long: 'Unreal Tournament 4', year: 2016, hue: 155, c: [0.065, 0.028, 0.052] },
];
export const era = (id) => ERAS.find((e) => e.id === id);

export const TONES = ['dark', 'grey', 'light'];
const LIGHTNESS = { dark: 0.245, grey: 0.405, light: 0.755 };

export function oklch(L, C, H) {
  const a = C * Math.cos((H * Math.PI) / 180), b = C * Math.sin((H * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((v) => {
    const x = Math.min(1, Math.max(0, v));
    return x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055;
  });
}
export const css = (rgb) => '#' + rgb.map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
const fromHex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const luma = (rgb) => rgb.reduce((s, v, i) => s + (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4) * [0.2126, 0.7152, 0.0722][i], 0);

function finish(paper, H, lift) {
  const bright = luma(paper) > 0.2;
  const ink = bright ? oklch(0.19, 0.035, H) : oklch(0.965, 0.014, H);
  return {
    paper, ink, bright, lift,
    soft: mix(ink, paper, bright ? 0.18 : 0.2),
    pool: mix(paper, bright ? [1, 1, 1] : ink, bright ? 0.3 : 0.1),
    edge: mix(paper, [0, 0, 0], bright ? 0.1 : 0.3),
    shadow: mix(paper, [0, 0, 0], 0.88),
    mark: bright ? [0.72, 0.0, 0.1] : [1, 0.85, 0.28],
  };
}

export function backdrop(eraId, tone) {
  const e = era(eraId);
  return finish(oklch(LIGHTNESS[tone], e.c[TONES.indexOf(tone)], e.hue), e.hue, { dark: 1.02, grey: 1.18, light: 1.3 }[tone]);
}
export const ownBackdrop = (hex) => finish(fromHex(hex), 250, 1.12);

// Writes a backdrop into an element's CSS variables; the stylesheet does the rest.
export function wear(el, b) {
  for (const k of ['paper', 'ink', 'soft', 'pool', 'edge']) el.style.setProperty(`--${k}`, css(b[k]));
  el.style.colorScheme = b.bright ? 'light' : 'dark';
}
export const paperStyle = (b) => ['paper', 'ink', 'soft', 'pool', 'edge'].map((k) => `--${k}:${css(b[k])}`).join(';');
