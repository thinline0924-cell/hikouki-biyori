// 町と村:家(かわら・かやぶき・板張り)、道、畑、生け垣、電柱
import * as THREE from 'three';
import { Kit, mat } from './render.js';
import { HALF } from './terrain.js';
import { rng, clamp } from './util.js';

const PI = Math.PI, tint = new THREE.Color();
// 組んだ部品を、向きと場所を変えて大きな Kit にまとめる(まとめるほど軽い)
export function put(k, q, x, y, z, ry = 0) {
  const C = Math.cos(ry), S = Math.sin(ry);
  for (const m in q.b) { const a = q.b[m], o = (k.b[m] ||= { p: [], n: [], c: [] }); for (let i = 0; i < a.p.length; i += 3) { const X = a.p[i], Z = a.p[i + 2], U = a.n[i], W = a.n[i + 2]; o.p.push(x + X * C + Z * S, y + a.p[i + 1], z - X * S + Z * C); o.n.push(U * C + W * S, a.n[i + 1], -U * S + W * C); } for (const v of a.c) o.c.push(v); }
}
const tri = (k, m, c, P) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P.flat(), 3)); g.computeVertexNormals(); k.add(m, c, g); };
const quad = (k, m, c, a, b, d, e) => tri(k, m, c, [a, b, d, a, d, e]);

// 屋根:厚みのある2枚の面+むね(てっぺんの瓦)+のき。むねは z 方向。hip:よせむね(四方に流れる)の深さ
export function gable(k, m, c, w, h, d, p = [0, 0, 0], over = 0.7, { hip = 0, edge = '#5a4636', ridge = c, t = 0.22 } = {}) {
  const [x, y, z] = p, W = w / 2 + over, D = d / 2 + over, y0 = y - over * h / (w / 2), T = y + h, R = D - hip;
  for (const s of [-1, 1]) {
    quad(k, m, c, [x + s * W, y0, z - D], [x, T, z - R], [x, T, z + R], [x + s * W, y0, z + D]);
    quad(k, 'wood', edge, [x + s * W, y0 - t, z - D], [x, T - t, z - R], [x, T - t, z + R], [x + s * W, y0 - t, z + D]);
    quad(k, 'wood', edge, [x + s * W, y0, z - D], [x + s * W, y0 - t, z - D], [x + s * W, y0 - t, z + D], [x + s * W, y0, z + D]);
    if (hip) { tri(k, m, c, [[x - W, y0, z + s * D], [x + W, y0, z + s * D], [x, T, z + s * R]]); quad(k, 'wood', edge, [x - W, y0, z + s * D], [x + W, y0, z + s * D], [x + W, y0 - t, z + s * D], [x - W, y0 - t, z + s * D]); for (const q of [-1, 1]) k.rod('matte', ridge, [x + q * W, y0 + 0.05, z + s * D], [x, T + 0.05, z + s * R], 0.16, 5); }
    else for (const q of [-1, 1]) quad(k, 'wood', edge, [x + q * W, y0 + 0.02, z + s * D], [x, T + 0.02, z + s * D], [x, T - t * 2, z + s * D], [x + q * W, y0 - t * 2, z + s * D]);
  }
  k.cyl('matte', ridge, 0.2, 0.2, R * 2 + 0.2, [x, T + 0.08, z], [PI / 2, 0, 0], 6);
}
// 妻(つま:三角の壁)
const peak = (k, m, c, w, h, z, y) => tri(k, m, c, [[-w / 2, y, z], [w / 2, y, z], [0, y + h, z]]);
// 窓:枠・さん・まど台。s:向き(0=前 1=右 2=うしろ 3=左)
function pane(k, X, Y, Z, w, h, s, fr = '#f2ead8', lit = '#ffcf80', shut) {
  const q = new Kit(); q.box('glow', lit, [w, h, 0.06], [0, 0, 0]); for (const a of [-1, 1]) { q.box('matte', fr, [0.14, h + 0.28, 0.16], [a * (w / 2 + 0.04), 0, 0.04]); q.box('matte', fr, [w + 0.28, 0.14, 0.16], [0, a * (h / 2 + 0.04), 0.04]); if (shut) q.box('board', shut, [w * 0.46, h + 0.1, 0.09], [a * (w * 0.76 + 0.1), 0, 0.03]); }
  q.box('matte', fr, [0.08, h, 0.1], [0, 0, 0.03]); q.box('matte', fr, [w, 0.08, 0.1], [0, h * 0.12, 0.03]); q.box('matte', fr, [w + 0.5, 0.1, 0.34], [0, -h / 2 - 0.12, 0.12]); put(k, q, X, Y, Z, s * PI / 2);
}
const stack = (k, x, y, z, h) => { k.box('stone', '#8d7264', [0.95, h, 0.95], [x, y + h / 2, z]); k.box('matte', '#6a5a52', [1.2, 0.22, 1.2], [x, y + h, z]); k.cyl('matte', '#4a4240', 0.24, 0.28, 0.6, [x, y + h + 0.35, z], [0, 0, 0], 7); };

// 家のかたち。前(道の側)は +z。どれも w=はば h=壁の高さ d=奥行き
export const HOUSE = {
  // 瓦屋根の民家:下は板、上は漆喰(しっくい)、縁側つき
  jp(k, r, { w = 10, h = 4.6, d = 8 } = {}) {
    const q = new Kit(), rc = ['#4d545e', '#5a616a', '#6a5148', '#454b55'][r() * 4 | 0], wd = ['#6b4e38', '#7a5a42', '#5a4232'][r() * 3 | 0], up = ['#ece3cd', '#e2d4b6', '#f1ebdc'][r() * 3 | 0];
    q.box('stone', '#8d877c', [w + 0.5, 2.6, d + 0.5], [0, -1, 0]); q.box('board', wd, [w, h * 0.48, d], [0, 0.3 + h * 0.24, 0]); q.box('plaster', up, [w - 0.06, h * 0.54, d - 0.06], [0, 0.3 + h * 0.74, 0]);
    for (const x of [-1, -0.34, 0.34, 1]) for (const s of [-1, 1]) q.box('wood', '#4a3628', [0.22, h, 0.22], [x * (w / 2 - 0.08), 0.3 + h / 2, s * (d / 2 - 0.02)]);
    const g = new Kit(); const hip = r() < 0.5 ? 0 : d * 0.42, e = r() < 0.5; gable(g, 'tile', rc, d, d * 0.27, w, [0, h + 0.3, 0], 1.0, { hip, ridge: '#3b4048' }); if (!hip) for (const s of [-1, 1]) peak(g, 'plaster', up, d, d * 0.27, s * (w / 2 - 0.05), h + 0.3); put(q, g, 0, 0, 0, PI / 2);
    // 下屋(げや:ひさし)と縁側
    const X = e ? 1 : -1; quad(q, 'tile', rc, [-w / 2 - 0.3, h * 0.6, d / 2], [w / 2 + 0.3, h * 0.6, d / 2], [w / 2 + 0.3, h * 0.6 - 0.65, d / 2 + 1.7], [-w / 2 - 0.3, h * 0.6 - 0.65, d / 2 + 1.7]); quad(q, 'wood', '#5a4636', [-w / 2 - 0.3, h * 0.6 - 0.15, d / 2], [w / 2 + 0.3, h * 0.6 - 0.15, d / 2], [w / 2 + 0.3, h * 0.6 - 0.8, d / 2 + 1.7], [-w / 2 - 0.3, h * 0.6 - 0.8, d / 2 + 1.7]);
    for (const x of [-1, 0, 1]) q.box('wood', '#4a3628', [0.18, h * 0.6 - 0.6, 0.18], [x * (w / 2 - 0.1), (h * 0.6 - 0.6) / 2, d / 2 + 1.4]); q.box('wood', '#8a6a4c', [w * 0.56, 0.16, 1.2], [-X * w * 0.2, 0.62, d / 2 + 0.65]);
    for (let i = 0; i < 3; i++) { const x = -X * w * 0.2 + (i - 1) * w * 0.18; q.box('glow', '#f3dcae', [w * 0.165, 1.75, 0.08], [x, 1.6, d / 2 + 0.03]); for (let j = -1; j < 2; j++) q.box('wood', '#5a4030', [0.05, 1.75, 0.12], [x + j * w * 0.055, 1.6, d / 2 + 0.05]); q.box('wood', '#5a4030', [w * 0.165, 0.05, 0.12], [x, 1.75, d / 2 + 0.05]); }
    q.box('board', '#4f3a2c', [1.7, 2.1, 0.12], [X * w * 0.32, 1.35, d / 2 + 0.05]); for (const s of [1, 3]) pane(q, (s === 1 ? 1 : -1) * w / 2, h * 0.72 + 0.3, 0, 1.5, 1.1, s, '#5a4030'); pane(q, w * 0.2, h * 0.72 + 0.3, -d / 2, 1.9, 1.1, 2, '#5a4030'); return q;
  },
  // かやぶきの大きな屋根
  kaya(k, r) { const q = new Kit(), w = 12, d = 9, h = 3; q.box('stone', '#8d877c', [w + 0.4, 2.6, d + 0.4], [0, -1, 0]); q.box('board', '#6b4e38', [w, h, d], [0, 0.3 + h / 2, 0]); const g = new Kit(); gable(g, 'thatch', ['#9a8357', '#8a7850', '#a08a60'][r() * 3 | 0], d, 5.6, w, [0, h + 0.3, 0], 1.2, { hip: 3.4, ridge: '#6a5238', edge: '#7a6642', t: 0.7 }); g.box('thatch', '#7a6540', [0.9, 0.5, 6.4], [0, h + 6, 0]); put(q, g, 0, 0, 0, PI / 2); for (let i = 0; i < 4; i++) q.box('glow', '#f3dcae', [1.5, 1.8, 0.08], [-3.6 + i * 1.75, 1.5, d / 2 + 0.03]); for (let i = 0; i < 9; i++) q.box('wood', '#4a3628', [0.1, 1.9, 0.14], [-4.5 + i * 0.87, 1.5, d / 2 + 0.05]); q.box('board', '#4a3628', [1.9, 2.1, 0.12], [4, 1.35, d / 2 + 0.05]); return q; },
  // 北の漁村:色とりどりの板張りに、白い窓わく
  nord(k, r, { w = 8, h = 5, d = 10, wall, roof } = {}) {
    const q = new Kit(), wc = wall || ['#e9e2d0', '#b5493a', '#d6a548', '#55758a', '#5f7f62', '#c9d1d2'][r() * 6 | 0], rc = roof || ['#8e3f34', '#a24a3a', '#4f545c'][r() * 3 | 0], H = w * 0.62, tr = '#f4eee0';
    q.box('stone', '#8b8782', [w + 0.4, 4.4, d + 0.4], [0, -1.7, 0]); q.box('board', wc, [w, h - 0.4, d], [0, 0.4 + (h - 0.4) / 2, 0]); for (const s of [-1, 1]) { peak(q, 'board', wc, w, H, s * d / 2, h); for (const t of [-1, 1]) q.box('matte', tr, [0.24, h - 0.3, 0.24], [s * w / 2, 0.4 + (h - 0.3) / 2, t * d / 2]); }
    gable(q, 'tile', rc, w, H, d, [0, h, 0], 0.55, { edge: tr }); for (const s of [1, 3]) for (const z of [-0.28, 0.28]) pane(q, (s === 1 ? 1 : -1) * w / 2, h * 0.56, z * d, 1.2, 1.5, s, tr);
    pane(q, -w * 0.27, h * 0.5, d / 2, 1.2, 1.5, 0, tr); pane(q, 0, h + H * 0.3, d / 2, 1.1, 1.2, 0, tr); for (const x of [-0.24, 0.24]) pane(q, x * w, h * 0.55, -d / 2, 1.2, 1.5, 2, tr);
    q.box('board', '#4a5a60', [1.25, 2.3, 0.14], [w * 0.22, 1.5, d / 2 + 0.05]); q.box('matte', tr, [1.55, 0.16, 0.2], [w * 0.22, 2.72, d / 2 + 0.06]); q.box('stone', '#99948a', [2, 0.4, 1.3], [w * 0.22, 0.2, d / 2 + 0.6]); quad(q, 'tile', rc, [w * 0.22 - 1.1, 3.2, d / 2], [w * 0.22 + 1.1, 3.2, d / 2], [w * 0.22 + 1.1, 2.8, d / 2 + 1.1], [w * 0.22 - 1.1, 2.8, d / 2 + 1.1]); stack(q, w * 0.22, h + H * 0.3, -d * 0.18, H * 0.95); return q;
  },
  // 南の島と谷の村:白い壁に、赤い瓦と木の雨戸
  isle(k, r, { w = 9, h = 4.4, d = 8 } = {}) {
    const q = new Kit(), wc = ['#f1e8d4', '#ead6b2', '#e6c7a4', '#f3efe4'][r() * 4 | 0], rc = ['#b5573c', '#a84c36', '#bf6a48'][r() * 3 | 0], sh = ['#3f7480', '#5a7a52', '#8a5a3c', '#476a94'][r() * 4 | 0];
    q.box('stone', '#a08a74', [w + 0.4, 2.8, d + 0.4], [0, -1, 0]); q.box('plaster', wc, [w, h, d], [0, 0.3 + h / 2, 0]); const hip = r() < 0.6 ? d * 0.4 : 0; if (!hip) for (const s of [-1, 1]) peak(q, 'plaster', wc, w, w * 0.27, s * d / 2, h + 0.3); gable(q, 'tile', rc, w, w * 0.27, d, [0, h + 0.3, 0], 0.75, { hip, ridge: '#8a4030' });
    for (const s of [1, 3]) for (const z of [-0.25, 0.25]) pane(q, (s === 1 ? 1 : -1) * w / 2, h * 0.58, z * d, 1.1, 1.4, s, '#f6f0e2', '#ffcf80', sh); pane(q, -w * 0.25, h * 0.58, d / 2, 1.2, 1.4, 0, '#f6f0e2', '#ffcf80', sh); pane(q, 0, h * 0.58, -d / 2, 1.2, 1.4, 2, '#f6f0e2', '#ffcf80', sh);
    q.box('board', sh, [1.3, 2.3, 0.14], [w * 0.2, 1.45, d / 2 + 0.05]); for (const x of [0, 0.4]) q.box('wood', '#8a6a4c', [0.2, 2.7, 0.2], [w * x - 0.1 + 0.2, 1.4, d / 2 + 2]); for (let i = 0; i < 7; i++) q.box('wood', '#9a7a56', [w * 0.5, 0.1, 0.12], [w * 0.2, 2.82, d / 2 + 0.2 + i * 0.32]); for (const x of [-0.05, 0.45]) q.box('wood', '#8a6a4c', [0.14, 0.16, 2.4], [w * x, 2.7, d / 2 + 1.1]); if (r() < 0.5) stack(q, -w * 0.2, h + 0.6, -d * 0.2, 2.2); return q;
  },
};
export function home(style, x, y, z, ry, r, opt, k) { const q = HOUSE[style](null, r, opt); if (k) { put(k, q, x, y, z, ry); return null; } const g = q.build(); g.position.set(x, y, z); g.rotation.y = ry; return g; }

// ---------- 道と畑(地面にはりつく帯) ----------
let ground = null;
const groundMat = () => (ground ||= (() => {
  const m = mat({ lambert: true, vc: true, transparent: true, depthWrite: false, vHead: 'attribute vec4 aU; varying vec4 vU;', vert: 'vU=aU;', fHead: 'varying vec4 vU;', // aU: よこ(-1〜1), たて(m), 種類(0=道 1=畑), 畑:たて方向のはし(-1〜1) 道:道の終わりでうすくなる(0〜1)
    frag: `float n1=texture2D(uNoise,vLp.xz/17.).r,n2=texture2D(uNoise,vLp.xz/3.1).g; if(vU.z<.5){ float ax=abs(vU.x); float rt=smoothstep(.2,.0,abs(ax-.42)); diffuseColor.rgb*=.8+n1*.34+n2*.18+rt*.12; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.2,.27,.08),smoothstep(.16,.0,ax)*smoothstep(.42,.62,n1)*.65*step(diffuseColor.b,diffuseColor.r)); diffuseColor.a=smoothstep(1.,.62,ax+(n1-.5)*.55)*smoothstep(0.,1.,vU.w+(n1-.5)*.8); }
      else { float px=length(vec2(dFdx(vU.y),dFdy(vU.y))),s=.5+.5*cos(vU.y*3.4); s=mix(s,.5,smoothstep(.35,1.1,px)); diffuseColor.rgb*=mix(vec3(.5,.42,.36),vec3(1.12),smoothstep(.2,.75,s+(n2-.5)*.5))*(.82+n1*.36); float e=max(abs(vU.x),abs(vU.w)); diffuseColor.a=smoothstep(1.,.9,e+(n1-.5)*.12); }` });
  m.polygonOffset = true; m.polygonOffsetFactor = -3; m.polygonOffsetUnits = -6; return m;
})());

// なだらかな所をえらんで、2点をむすぶ道をさがす(ダイクストラ法)
function findWay(T, A, B, bad) {
  const S = 36, M = 620, x0 = Math.max(-HALF + 60, Math.min(A[0], B[0]) - M), z0 = Math.max(-HALF + 60, Math.min(A[1], B[1]) - M), W = Math.ceil((Math.min(HALF - 60, Math.max(A[0], B[0]) + M) - x0) / S) + 1, H = Math.ceil((Math.min(HALF - 60, Math.max(A[1], B[1]) + M) - z0) / S) + 1;
  const n = W * H, h = new Float32Array(n), D = new Float32Array(n).fill(1e9), F = new Int32Array(n).fill(-1), id = (p) => clamp(Math.round((p[0] - x0) / S), 0, W - 1) + clamp(Math.round((p[1] - z0) / S), 0, H - 1) * W, a = id(A), b = id(B), bk = [[a]]; for (let i = 0; i < n; i++) { const x = x0 + (i % W) * S, z = z0 + (i / W | 0) * S; h[i] = T.heightAt(x, z); if (bad(x, z)) h[i] = NaN; } D[a] = 0; if (h[a] !== h[a]) h[a] = T.heightAt(...A); if (h[b] !== h[b]) h[b] = T.heightAt(...B);
  for (let q = 0; q < bk.length; q++) for (const u of bk[q] || []) { if (D[u] < q || D[u] >= q + 1) continue; if (u === b) { q = 1e9; break; } const x = u % W, y = u / W | 0; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const X = x + i, Y = y + j; if ((!i && !j) || X < 0 || Y < 0 || X >= W || Y >= H) continue; const v = Y * W + X; if (!(h[v] > 3)) continue; const l = Math.hypot(i, j), g = Math.abs(h[v] - h[u]) / (S * l); if (g > 0.5) continue; const w = D[u] + l * (1 + g * g * 260); if (w < D[v] && w < 4000) { D[v] = w; F[v] = u; (bk[w | 0] ||= []).push(v); } } }
  if (F[b] < 0) return null; let P = []; for (let v = b; v >= 0; v = F[v]) P.push([x0 + (v % W) * S, z0 + (v / W | 0) * S]); P.reverse(); P[0] = A; P[P.length - 1] = B; for (let k = 0; k < 5; k++) P = P.map((p, i) => (i && i < P.length - 1 ? [(P[i - 1][0] + P[i + 1][0]) / 4 + p[0] / 2, (P[i - 1][1] + P[i + 1][1]) / 4 + p[1] / 2] : p));
  return P;
}
const walk = (P, st) => { const o = []; let left = 0; for (let i = 0; i < P.length - 1; i++) { const [a, b] = P[i], [c, d] = P[i + 1], L = Math.hypot(c - a, d - b); if (L < 1e-3) continue; for (; left < L; left += st) o.push([a + (c - a) * left / L, b + (d - b) * left / L, (c - a) / L, (d - b) / L]); left -= L; } return o; };

export class Towns {
  constructor(sc) {
    const { T, course: c } = sc, r = rng(c.seed * 91 + 5), G = { P: [], C: [], U: [], I: [] }; this.sc = sc; this.lots = []; this.houses = []; this.ways = []; this.greens = []; this.fields = []; this.G = G; this.r = r;
    const near = (x, z) => sc.nearStrip(x, z, 46), bad = (x, z) => c.strips.some((s) => { const u = (x - s.x) * s.dx + (z - s.z) * s.dz, v = -(x - s.x) * s.dz + (z - s.z) * s.dx; return Math.abs(v) < 44 && Math.abs(u) < s.len / 2 + 160; }) || (c.paddies || []).some((p) => Math.hypot(x - p[0], z - p[1]) < p[2] - 30);
    this.bad = (x, z) => near(x, z) || bad(x, z); this.wayBad = bad; const at = (id) => sc.spots.find((s) => s.id === id);
    const gate = (s) => [s.x - s.dz * 92 - s.dx * 10, s.z + s.dx * 92 - s.dz * 10]; // 格納庫の前の広場
    for (const t of c.towns || []) {
      const st = c.strips[t.by || 0]; let p; if (t.spot) { const s = at(t.spot); p = [s.x, s.z]; } else p = sc.search(...(t.at || [st.x, st.z]), 1500, (x, z) => { const h = T.heightAt(x, z), d = Math.hypot(x - st.x, z - st.z); if (h < 6 || this.bad(x, z)) return -99; let m = 0; for (let i = 0; i < 8; i++) { const X = x + Math.cos(i * 0.785) * 110, Z = z + Math.sin(i * 0.785) * 110; if (T.heightAt(X, Z) < 4 || sc.nearStrip(X, Z, 60)) m += 3; m += T.slopeAt(X, Z)[2] * 5; } return -m - Math.abs(d - 900) / 260 - (sc.spots.some((s) => Math.hypot(s.x - x, s.z - z) < 150) ? 6 : 0); });
      t.c = p; const main = findWay(T, gate(st), p, bad); if (main) this.ways.push({ P: main, w: 3.4 }); const L = main || [[p[0] - 200, p[1]], p], e = L[L.length - 1], f = L[Math.max(0, L.length - 4)], a = Math.atan2(e[1] - f[1], e[0] - f[0]);
      for (const [da, len] of [[0, 170], [PI / 2, 190], [-PI / 2, 190]]) { const q = [p]; let A = a + da; for (let i = 0; i < len / 24; i++) { const o = q[q.length - 1]; let best = 1e9, bp = null, ba = A; for (const j of [-0.35, -0.15, 0, 0.15, 0.35]) { const X = o[0] + Math.cos(A + j) * 24, Z = o[1] + Math.sin(A + j) * 24, s = Math.abs(T.heightAt(X, Z) - T.heightAt(...o)) + Math.abs(j) * 2 + (T.heightAt(X, Z) < 4 || bad(X, Z) ? 99 : 0); if (s < best) { best = s; bp = [X, Z]; ba = A + j; } } if (best > 10) break; q.push(bp); A = ba; } if (q.length > 2) this.ways.push({ P: q, w: 2.6, lane: 1 }); }
      this.lot(p, 3000, () => this.settle(t, p)); this.plots(t, p, a);
    }
    for (const [a, b] of c.roads || []) { const A = Array.isArray(a) ? a : a.startsWith?.('strip') ? gate(c.strips[+a[5] || 0]) : [at(a).x, at(a).z], s = at(b), w = findWay(T, A, [s.x, s.z], bad); if (w) this.ways.push({ P: w, w: 2.8, cut: s.make === 'station' ? 16 : s.make === 'school' ? 58 : 24 }); }
    for (const w of this.ways) this.ribbon(w); this.poles(); { const s = at('school'); if (s) { const a = s.obj.rotation.y; this.yard(s.x + Math.sin(a) * 42, s.z + Math.cos(a) * 42, 31); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(G.P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(G.C, 3)); g.setAttribute('aU', new THREE.Float32BufferAttribute(G.U, 4)); g.setIndex(G.I); g.computeVertexNormals(); if (G.I.length) { const m = new THREE.Mesh(g, groundMat()); m.receiveShadow = true; m.renderOrder = 1; sc.g.add(m); }
  }
  // ひとかたまりごとに分けて、遠い時は 庭の小物(yd)から かくす
  lot(p, far, f) { this.k = new Kit(); this.yd = new Kit(); f(); for (const [q, d] of [[this.k, far], [this.yd, 520]]) if (Object.keys(q.b).length) { const g = q.build(); this.sc.g.add(g); this.lots.push({ g, x: p[0], z: p[1], d: d + 260 }); } }
  see(p) { for (const l of this.lots) l.g.visible = Math.hypot(l.x - p.x, l.z - p.z) < l.d; }
  free(x, z, R) { return !this.bad(x, z) && this.sc.T.heightAt(x, z) > 3.5 && !this.houses.some((h) => Math.hypot(h[0] - x, h[1] - z) < R + h[2]) && !this.sc.spots.some((s) => Math.hypot(s.x - x, s.z - z) < (s.id === 'village' ? 0 : 44)); }
  onWay(x, z, m) { for (const w of this.ways) for (const [a, b] of (w.S ||= walk(w.P, 9))) if (Math.abs(a - x) < m && Math.abs(b - z) < m && Math.hypot(a - x, b - z) < m) return true; return false; }
  blocks(x, z) { if (!this.grid) { const g = this.grid = new Set(), add = (X, Z, m) => { for (let a = -m; a <= m; a += 7) for (let b = -m; b <= m; b += 7) g.add(((X + a) / 8 | 0) * 4096 + ((Z + b) / 8 | 0)); }; for (const w of this.ways) for (const q of walk(w.P, 6)) add(q[0], q[1], 7); for (const h of this.houses) add(h[0], h[1], 14); for (const f of this.fields) add(f[0], f[1], 28); } return this.grid.has((x / 8 | 0) * 4096 + (z / 8 | 0)); }
  // 道にそって家をならべる
  settle(t, p) {
    const T = this.sc.T, r = this.r, st = [].concat(t.style); let n = 0; const all = this.ways.flatMap((w) => walk(w.P, 9).map((q) => [...q, w.w])).filter((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < (t.R || 230)).sort((a, b) => Math.hypot(a[0] - p[0], a[1] - p[1]) - Math.hypot(b[0] - p[0], b[1] - p[1]));
    for (const [x, z, dx, dz, w] of all) for (const s of [-1, 1]) {
      if (n >= t.n) return; const off = w + 8.5 + r() * 3, X = x - dz * s * off, Z = z + dx * s * off; if (!this.free(X, Z, 9.5) || this.onWay(X, Z, 9.5)) continue; const y = [[-5, -5], [5, -5], [-5, 5], [5, 5]].map(([a, b]) => T.heightAt(X + a, Z + b)), hi = Math.max(...y), lo = Math.min(...y); if (hi - lo > (t.steep || 3.1)) continue;
      const ry = Math.atan2(dz * s, -dx * s) + (r() - 0.5) * 0.1, Y = lo + (hi - lo) * (t.steep ? 0.6 : 0.72); home(st[r() * st.length | 0], X, Y, Z, ry, r, undefined, this.k); this.houses.push([X, Z, 9.5]); n++; this.garden(X, Y, Z, ry, t);
    }
  }
  // 庭:生け垣(北と谷は柵)、物置、たきぎ、洗濯もの
  garden(x, y, z, ry, t) {
    const T = this.sc.T, r = this.r, k = this.yd, C = Math.cos(ry), S = Math.sin(ry), W = (a, b) => [x + a * C + b * S, z - a * S + b * C], at = (a, b, f) => { const [X, Z] = W(a, b); if (!this.onWay(X, Z, 4.6)) f(X, T.heightAt(X, Z), Z); };
    const side = [[-8, -8, -8, 7.5], [8, -8, 8, 7.5], [-8, -8, 8, -8], [-8, 7.5, -2.5, 7.5], [2.5, 7.5, 8, 7.5]]; for (const [a, b, c, d] of side) { if (r() < 0.22) continue; const L = Math.hypot(c - a, d - b), n = Math.max(2, Math.round(L / (t.hedge ? 1.7 : 2.3))); for (let i = 0; i <= n; i++) { const u = i / n; at(a + (c - a) * u, b + (d - b) * u, (X, Y, Z) => { if (t.hedge) { const g = new THREE.IcosahedronGeometry(1.08, 1), p = g.attributes.position, a0 = r() * 6; for (let q = 0; q < p.count; q++) { const e = 1 + 0.12 * Math.sin(p.getX(q) * 5 + a0 + p.getY(q) * 4) + 0.1 * Math.sin(p.getZ(q) * 6 + a0); p.setXYZ(q, p.getX(q) * e, p.getY(q) * e * 0.92, p.getZ(q) * e); } g.computeVertexNormals(); const v = r() * 0.12; k.add('matte', (x, y) => '#' + tint.setRGB(0.05 + v * 0.35, 0.115 + v * 0.4, 0.028).multiplyScalar(0.7 + clamp((y - Y) / 1.5) * 0.95).getHexString(), g, [X, Y + 0.55, Z]); } else { k.box('wood', '#d8cdb4', [0.15, 1.3, 0.15], [X, Y + 0.45, Z]); if (i < n) { const [X2, Z2] = W(a + (c - a) * (i + 1) / n, b + (d - b) * (i + 1) / n), Y2 = T.heightAt(X2, Z2); if (!this.onWay(X2, Z2, 4.6)) for (const h of [0.5, 0.95]) k.rod('wood', '#cfc3a8', [X, Y + h, Z], [X2, Y2 + h, Z2], 0.055, 4); } } }); } }
    if (r() < 0.45) { const a = r() < 0.5 ? -6 : 6; at(a, -6, (X, Y, Z) => { const q = new Kit(); q.box('board', '#7c6248', [2.6, 3, 2.2], [0, 0.6, 0]); gable(q, 'tile', '#6a5a52', 2.6, 0.7, 2.2, [0, 2.1, 0], 0.3, { t: 0.1 }); put(k, q, X, Y, Z, ry); }); }
    if (r() < 0.4) at(6.4, 2, (X, Y, Z) => { for (let i = 0; i < 9; i++) k.cyl('wood', '#a5825c', 0.17, 0.17, 1.4, [X, Y + 0.18 + (i / 3 | 0) * 0.32, Z + (i % 3) * 0.35], [0, 0, PI / 2], 6); });
    if (r() < 0.4) { const [X, Z] = W(-6.6, -2), [U, V] = W(-6.6, 4), a = T.heightAt(X, Z), b = T.heightAt(U, V); k.rod('wood', '#8a6a4c', [X, a, Z], [X, a + 2.1, Z], 0.06, 4); k.rod('wood', '#8a6a4c', [U, b, V], [U, b + 2.1, V], 0.06, 4); k.rod('wood', '#c9bda0', [X, a + 2, Z], [U, b + 2, V], 0.03, 4); for (let i = 0; i < 4; i++) { const u = (i + 0.8) / 5; k.box('cloth', ['#f4eee0', '#c8d8e0', '#e8b8a0', '#f4eee0'][i], [0.05, 1.05, 0.95], [X + (U - X) * u, a + (b - a) * u + 1.45, Z + (V - Z) * u], [0, ry, 0]); } }
    for (let i = 0; i < 3; i++) { const a = r() * PI * 2, [X, Z] = W(Math.cos(a) * 10.5, Math.sin(a) * 10.5); if (!this.onWay(X, Z, 7)) this.greens.push([X, Z]); }
  }
  // 畑:道と家をさけて、斜面にそわせる
  plots(t, p, a) {
    const T = this.sc.T, r = this.r, col = t.crops || ['#8a9a48', '#b7a552', '#6d8a3e', '#76664a', '#a3b058']; let n = 0; if (!t.plots) return; const C = Math.cos(a), S = Math.sin(a);
    for (let q = 0; q < 420 && n < t.plots; q++) { const u = (r() - 0.5) * 2, v = (r() - 0.5) * 2, X = p[0] + (Math.round(u * 9) * 52) * C - (Math.round(v * 11) * 40) * S, Z = p[1] + (Math.round(u * 9) * 52) * S + (Math.round(v * 11) * 40) * C; if (this.fields.some((f) => Math.hypot(f[0] - X, f[1] - Z) < 30) || Math.hypot(X - p[0], Z - p[1]) > 470 || T.slopeAt(X, Z)[2] > 0.2 || !this.free(X, Z, 24) || this.onWay(X, Z, 27)) continue; let lo = 1e9; for (const i of [-24, 24]) for (const j of [-18, 18]) lo = Math.min(lo, T.heightAt(X + i, Z + j)); if (lo < 4) continue; n++; this.fields.push([X, Z]); this.patch(X, Z, a, 24, 17.5, col[r() * col.length | 0]); }
  }
  patch(x, z, a, L, W, c) { const { P, C, U, I } = this.G, T = this.sc.T, o = P.length / 3, nx = 8, nz = 6, q = new THREE.Color(c), A = Math.cos(a), B = Math.sin(a); for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const u = i / nx * 2 - 1, v = j / nz * 2 - 1, X = x + u * L * A - v * W * B, Z = z + u * L * B + v * W * A; P.push(X, T.heightAt(X, Z) + 0.22, Z); C.push(q.r, q.g, q.b); U.push(u, v * W, 1, v); if (i < nx && j < nz) { const e = o + j * (nx + 1) + i; I.push(e, e + nx + 1, e + 1, e + 1, e + nx + 1, e + nx + 2); } } }
  yard(x, z, R) { const { P, C, U, I } = this.G, T = this.sc.T, q = new THREE.Color('#bda676'), n = 28, m = 6, o = P.length / 3; for (let j = 0; j <= m; j++) for (let i = 0; i < n; i++) { const a = i / n * PI * 2, d = R * j / m, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; P.push(X, T.heightAt(X, Z) + 0.2, Z); C.push(q.r, q.g, q.b); U.push(0.64 + 0.36 * j / m, 0, 0, 1); if (j < m) { const e = o + j * n + i, f = o + j * n + (i + 1) % n; I.push(e, f, e + n, f, f + n, e + n); } } } // 校庭
  ribbon(w) {
    const { P, C, U, I } = this.G, T = this.sc.T, q = new THREE.Color(this.sc.course.road || '#b59a6e'); let S = walk(w.P, 6); if (w.cut) S = S.slice(0, Math.max(2, S.length - Math.round(w.cut / 6))); const o = P.length / 3, V = 4; S.forEach(([x, z], i) => { const a = S[Math.max(0, i - 1)], b = S[Math.min(S.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l; for (let j = 0; j <= V; j++) { const u = j / V * 2 - 1, X = x - dz * u * w.w * 1.45, Z = z + dx * u * w.w * 1.45; P.push(X, T.heightAt(X, Z) + 0.16, Z); C.push(q.r, q.g, q.b); U.push(u, i * 6, 0, w.lane ? Math.min(1, (S.length - 1 - i) / 5) : 1); if (j < V && i < S.length - 1) { const e = o + i * (V + 1) + j; I.push(e, e + 1, e + V + 1, e + 1, e + V + 2, e + V + 1); } } });
  }
  // 電柱と電線(1本目の道ぞい)
  poles() {
    const T = this.sc.T; for (const w of this.ways) { if (w.lane) continue; let last = null; const W = walk(w.P, 46); for (let s0 = 0; s0 < W.length; s0 += 12) this.lot(W[Math.min(W.length - 1, s0 + 6)], 900, () => W.slice(s0, s0 + 12).forEach(([x, z, dx, dz], i0) => { const i = i0 + s0, k = this.k; const X = x - dz * (w.w + 2.6), Z = z + dx * (w.w + 2.6), y = T.heightAt(X, Z); if (i < 1 || y < 2 || this.sc.nearStrip(X, Z, 60) || this.sc.spots.some((s) => Math.hypot(s.x - X, s.z - Z) < 75 && s.id !== 'village') || this.houses.some((h) => Math.hypot(h[0] - X, h[1] - Z) < 6)) { last = null; return; } k.cyl('wood', '#5f4a38', 0.13, 0.2, 9, [X, y + 4, Z], [0, 0, 0], 6); const a = Math.atan2(-dz, dx); k.box('wood', '#5f4a38', [0.14, 0.16, 2.2], [X, y + 7.8, Z], [0, a, 0]); const e = [-0.95, 0.95].map((s) => [X - dz * s, y + 7.95, Z + dx * s]); e.forEach((q) => k.cyl('matte', '#e8e6dc', 0.07, 0.09, 0.22, q, [0, 0, 0], 5)); if (last) e.forEach((q, j) => { let p = last[j]; for (let s = 1; s <= 4; s++) { const u = s / 4, c = [0, 1, 2].map((m) => last[j][m] + (q[m] - last[j][m]) * u); c[1] -= Math.sin(u * PI) * 0.8; k.rod('matte', '#33302e', p, c, 0.025, 3); p = c; } }); last = e; })); }
  }
}
