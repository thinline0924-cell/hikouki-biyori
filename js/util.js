// 計算の道具箱:乱数・ノイズ(自然なでこぼこ)・補間など
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)); // なめらかに近づける
export const wrapPi = (a) => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI; };
export const DEG = Math.PI / 180;
// 折れ線で値を読みかえる(計器の目盛りなど) pts: [[x,y],...]
export function pw(pts, x) {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    if (x <= pts[i][0]) { const a = pts[i - 1], b = pts[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); }
  }
  return pts[pts.length - 1][1];
}
export function rng(seed) { // 同じ種なら同じ並びになる乱数
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const GX = [1, -1, 1, -1, 1.4, -1.4, 0, 0], GY = [1, 1, -1, -1, 0, 0, 1.4, -1.4];
export class Noise {
  constructor(seed) {
    const r = rng(seed), p = new Uint8Array(512), a = [...Array(256).keys()];
    for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; }
    for (let i = 0; i < 512; i++) p[i] = a[i & 255];
    this.p = p;
  }
  n(x, y) { // だいたい -1〜1
    const p = this.p, xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, X = xi & 255, Y = yi & 255;
    const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    const g = (h, a, b) => GX[h & 7] * a + GY[h & 7] * b;
    const a = g(p[p[X] + Y], fx, fy), b = g(p[p[X + 1] + Y], fx - 1, fy);
    const c = g(p[p[X] + Y + 1], fx, fy - 1), d = g(p[p[X + 1] + Y + 1], fx - 1, fy - 1);
    return a + (b - a) * u + (c + (d - c) * u - a - (b - a) * u) * v;
  }
  fbm(x, y, o = 5, g = 0.5) { let s = 0, a = 1, t = 0; for (let i = 0; i < o; i++) { s += a * this.n(x, y); t += a; a *= g; x = x * 2.03 + 17.3; y = y * 2.03 - 9.1; } return s / t; }
  ridge(x, y, o = 5) { // とがった尾根 0〜1
    let s = 0, a = 0.5, w = 1, t = 0;
    for (let i = 0; i < o; i++) { let n = 1 - Math.abs(this.n(x, y)) * 1.25; if (n < 0) n = 0; n *= n; s += n * a * w; t += a; w = clamp(n * 1.8); a *= 0.5; x = x * 2.07 + 5.2; y = y * 2.07 + 11.7; }
    return s / t;
  }
}
export const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const s2l = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
export const hex = (h) => { const n = typeof h === 'number' ? h : parseInt(h.slice(1), 16); return [s2l((n >> 16) / 255), s2l(((n >> 8) & 255) / 255), s2l((n & 255) / 255)]; };
export const $ = (q) => document.querySelector(q);
