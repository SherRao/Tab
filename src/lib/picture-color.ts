/**
 * The main color of a picture, as an OKLCH hue in degrees. Pure and
 * dependency-free: it takes decoded RGBA pixels, so the same code can read a
 * preset in a test, an upload on the server, or a canvas in the browser.
 */

/** Below this chroma a pixel counts as grey and votes for no hue. */
const MIN_CHROMA = 0.04;
/** Near-black and near-white pixels carry no reliable hue. */
const MIN_LIGHTNESS = 0.2;
const MAX_LIGHTNESS = 0.97;
/** A picture needs this share of colorful pixels to have a main color. */
const MIN_COLORFUL_SHARE = 0.05;
const BINS = 36;

function linear(channel: number): number {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** sRGB (0-255) to OKLab. */
export function oklab(r: number, g: number, b: number): [number, number, number] {
  const [lr, lg, lb] = [linear(r), linear(g), linear(b)];
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/**
 * The hue (0-360) the most color in the picture shares, or null when the
 * picture is mostly grey or transparent. Each opaque pixel votes for its hue,
 * weighted by its chroma; the strongest run of three neighboring 10° bins wins,
 * and its hue is the chroma-weighted average of the pixels in it.
 */
export function pictureHue(rgba: ArrayLike<number>): number | null {
  const weight = Array.from({ length: BINS }, () => 0);
  const sumA = Array.from({ length: BINS }, () => 0);
  const sumB = Array.from({ length: BINS }, () => 0);
  let opaque = 0;
  let colorful = 0;

  for (let i = 0; i + 3 < rgba.length; i += 4) {
    if (rgba[i + 3] < 128) continue;
    opaque++;
    const [L, a, b] = oklab(rgba[i], rgba[i + 1], rgba[i + 2]);
    const chroma = Math.hypot(a, b);
    if (chroma < MIN_CHROMA || L < MIN_LIGHTNESS || L > MAX_LIGHTNESS) continue;
    colorful++;
    const hue = ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
    const bin = Math.floor(hue / (360 / BINS)) % BINS;
    weight[bin] += chroma;
    sumA[bin] += a;
    sumB[bin] += b;
  }
  if (opaque === 0 || colorful / opaque < MIN_COLORFUL_SHARE) return null;

  let best = 0;
  let center = 0;
  for (let k = 0; k < BINS; k++) {
    const run = weight[(k + BINS - 1) % BINS] + weight[k] + weight[(k + 1) % BINS];
    if (run > best) {
      best = run;
      center = k;
    }
  }
  let a = 0;
  let b = 0;
  for (const k of [(center + BINS - 1) % BINS, center, (center + 1) % BINS]) {
    a += sumA[k];
    b += sumB[k];
  }
  return Math.round(((Math.atan2(b, a) * 180) / Math.PI + 360) % 360);
}
