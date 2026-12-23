// 機体の形を作る道具:胴体・つばさ・脚や支柱・車輪。どれも切れ目のない、まるみのある面にする
import * as THREE from 'three';
import { Kit } from './render.js';
const PI = Math.PI, V3 = THREE.Vector3, cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

// 行きすぎない、なめらかな補間
function mono(xs, ys) {
  const n = xs.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  for (let i = 0; i < n; i++) { const a = d[i - 1], b = d[i]; m.push(a === undefined ? b : b === undefined ? a : a * b <= 0 ? 0 : 2 * a * b / (a + b)); }
  return (x) => { let i = 0; while (i < n - 2 && x > xs[i + 1]) i++; const h = xs[i + 1] - xs[i], t = cl((x - xs[i]) / h), t2 = t * t, t3 = t2 * t; return ys[i] * (2 * t3 - 3 * t2 + 1) + m[i] * h * (t3 - 2 * t2 + t) + ys[i + 1] * (3 * t2 - 2 * t3) + m[i + 1] * h * (t3 - t2); };
}
// 点の格子(rows × cols)を面にする。pick(中心x,y,z,行,列) → [Kit, 素材, 色](null なら面を作らない)
export function grid(P, cols, closed, pick, xf) {
  const rows = P.length / cols, V = [], I = [], Q = []; if (xf) P.forEach((p) => p.applyMatrix4(xf)); P.forEach((p) => V.push(p.x, p.y, p.z));
  for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols - (closed ? 0 : 1); c++) { const a = r * cols + c, b = r * cols + (c + 1) % cols; I.push(a, b, a + cols, b, b + cols, a + cols); Q.push([a, b, a + cols, b + cols, r, c]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setIndex(I); g.computeVertexNormals(); const N = g.attributes.normal.array;
  Q.forEach(([a, b, c, d, r, q], i) => { const m = (k) => (V[a * 3 + k] + V[b * 3 + k] + V[c * 3 + k] + V[d * 3 + k]) / 4, o = pick(m(0), m(1), m(2), r, q); if (!o) return; const p = [], n = []; for (let j = 0; j < 6; j++) { const v = I[i * 6 + j] * 3; p.push(V[v], V[v + 1], V[v + 2]); n.push(N[v], N[v + 1], N[v + 2]); } o[0].raw(o[1], o[2], p, n); });
}
function fan(k, m, c, pts, xf) { // 平らなふた
  const o = new V3(); pts.forEach((p) => o.add(p)); o.divideScalar(pts.length); const nn = new V3(), u = new V3(), w = new V3(), n = pts.length; for (let i = 0; i < n; i++) nn.add(u.copy(pts[i]).sub(o).cross(w.copy(pts[(i + 1) % n]).sub(o))); nn.normalize();
  const P = [], N = []; for (let i = 0; i < n; i++) for (const q of [o, pts[i], pts[(i + 1) % n]]) { P.push(q.x, q.y, q.z); N.push(nn.x, nn.y, nn.z); } k.raw(m, typeof c === 'function' ? c(o.x, o.y, o.z, 0) : c, P, N);
}
// ---------- 胴体 ----------
// secs: [z, 下のy, 上のy, 幅, 角ばり(2=楕円), いちばん太い高さ]。route(x,y,z,v) → [Kit, 素材, 色]  v:-1 まっ下 〜 1 まっ上
export function body(route, secs, { n = 32, step = 0.22, cap = [1, 1], p = [0, 0, 0], zs = [], up = false } = {}) {
  const S = shape(secs), Z = [...zs]; for (let i = 0; i < secs.length - 1; i++) { const a = secs[i][0], b = secs[i + 1][0], m = Math.max(1, Math.round((b - a) / step)); for (let j = 0; j < m; j++) Z.push(a + (b - a) * j / m); } Z.push(secs.at(-1)[0]); Z.sort((a, b) => a - b); const zz = Z.filter((z, i) => !i || z - Z[i - 1] > 1e-3 || zs.includes(z) && !zs.includes(Z[i - 1]));
  const P = []; for (const z of zz) for (let i = 0; i < n; i++) { const [x, y] = S.at(z, (i + 0.5) / n * PI * 2); P.push(up ? new V3(x + p[0], z + p[1], y + p[2]) : new V3(x + p[0], y + p[1], z + p[2])); }
  const vOf = (c) => Math.sin((c + 1) / n * PI * 2); grid(P, n, true, (x, y, z, r, c) => route(x - p[0], y - p[1], z - p[2], vOf(c)));
  [0, zz.length - 1].forEach((r, i) => { if (!cap[i]) return; const o = route(0, S.v[1](zz[r]), zz[r] + (i ? -1e-3 : 1e-3), 0); if (o) fan(o[0], o[1], o[2], P.slice(r * n, r * n + n)); });
}
export function shape(secs) { // 断面を計算する道具
  const z = secs.map((s) => s[0]), f = [1, 2, 3, 4, 5].map((k) => mono(z, secs.map((s) => s[k] ?? (k === 4 ? 2.3 : (s[1] + s[2]) / 2))));
  const at = (q, a) => { const C = Math.cos(a), Sn = Math.sin(a), e = 2 / f[3](q), yc = f[4](q), h = Sn > 0 ? f[1](q) - yc : yc - f[0](q); return [Math.sign(C) * Math.abs(C) ** e * f[2](q) / 2, yc + Math.sign(Sn) * Math.abs(Sn) ** e * h]; };
  return { at, v: [f[0], f[4]] };
}
// 胴体の断面にそった輪(風防の枠など)
export function hoop(k, m, c, secs, z, r = 0.014, a0 = 0, a1 = PI, n = 18) { const S = shape(secs); limb(k, m, c, [...Array(n + 1)].map((_, i) => { const [x, y] = S.at(z, a0 + (a1 - a0) * i / n); return [x, y, z]; }), [[r, r]], { sub: 1, n: 8 }); }
export function rail(k, m, c, secs, a, z0, z1, r = 0.014, n = 14) { const S = shape(secs); limb(k, m, c, [...Array(n + 1)].map((_, i) => { const z = z0 + (z1 - z0) * i / n, [x, y] = S.at(z, a); return [x, y, z]; }), [[r, r]], { sub: 1, n: 8 }); }

// ---------- つばさ ----------
// sts: [x, y, 前縁z, 翼弦, 厚み, ひねり]。a〜b は前から後ろへの使う範囲(動翼は a>0)
const half = (s) => 5 * (0.2969 * Math.sqrt(s) - 0.126 * s - 0.3516 * s * s + 0.2843 * s ** 3 - 0.1036 * s ** 4);
export function foil(k, m, col, sts, { a = 0, b = 1, cam = 0.02, N = 9, caps = [1, 1], xf } = {}) {
  const S = []; for (let i = 0; i <= N; i++) { const u = i / N; S.push(a > 0 ? a + (b - a) * u : b * (1 - Math.cos(u * PI / 2)) ** 1.25); }
  const cols = [...S].reverse().map((s) => [s, 1]); if (a > 0) cols.push([a, 0.7, 1], [a, 0, 1.35], [a, -0.7, 1]); cols.push(...(a > 0 ? S : S.slice(1)).map((s) => [s, -1]));
  const P = [], w = cols.length; for (const [x, y, z, c, t, tw = 0] of sts) for (const [s, sg, bk] of cols) { const h = half(s) * t + 0.002; let dz = s * c - (bk ? h * bk * 0.8 : 0), dy = sg * h + cam * c * 4 * s * (1 - s); if (tw) { const q = dz - c * 0.4, C = Math.cos(tw), Sn = Math.sin(tw); dz = c * 0.4 + q * C - dy * Sn; dy = q * Sn + dy * C; } P.push(new V3(x, y + dy, z + dz)); }
  const cf = typeof col === 'function' ? col : () => col; const M = P.map((p) => p.clone()); grid(P, w, false, (x, y, z) => [k, m, cf(x, y, z)], xf); if (xf) M.forEach((p) => p.applyMatrix4(xf));
  const R = sts.length; if (b < 0.999) { const B = []; for (let r = 0; r < R; r++) B.push(M[r * w].clone(), M[r * w + w - 1].clone()); grid(B, 2, false, (x, y, z) => [k, m, cf(x, y, z)]); } // 動翼がはまる所のかべ
  [0, R - 1].forEach((r, i) => { if (caps[i]) fan(k, m, cf, M.slice(r * w, r * w + w)); });
}
// ---------- 曲がった棒・脚・管 ---------- pts をなめらかにつなぐ。rad: [前後の半径, 左右の半径]
export function limb(k, m, c, pts, rad, { n = 10, sub = 5, tear = 0, caps = 1, ref } = {}) {
  const A = pts.map((p) => new V3(...p)), cv = new THREE.CatmullRomCurve3(A, false, 'centripetal'), T = (A.length - 1) * sub, P = [], t = new V3(), s = new V3(), f = new V3(), ez = new V3(0, 0, 1), ex = new V3(1, 0, 0);
  for (let i = 0; i <= T; i++) { const u = i / T, o = cv.getPoint(u); cv.getTangent(u, t); f.copy(ref || (Math.abs(t.z) > 0.93 ? ex : ez)); f.addScaledVector(t, -f.dot(t)).normalize(); s.copy(t).cross(f).normalize(); const q = u * (rad.length - 1), j = Math.min(rad.length - 1, q | 0), g = Math.min(rad.length - 1, j + 1), w = q - j, rc = rad[j][0] * (1 - w) + rad[g][0] * w, rt = rad[j][1] * (1 - w) + rad[g][1] * w; for (let e = 0; e < n; e++) { const h = e / n * PI * 2, C = Math.cos(h); P.push(o.clone().addScaledVector(f, C * rc).addScaledVector(s, Math.sin(h) * rt * (1 - tear * C))); } }
  const M = caps && [P.slice(0, n), P.slice(T * n, T * n + n)].map((q) => q.map((p) => p.clone())); grid(P, n, true, (x, y, z) => [k, m, typeof c === 'function' ? c(x, y, z) : c]); if (M) M.forEach((q) => fan(k, m, c, q));
}
// 流線形の支柱。両はしは太くひろがり、相手の面にとけこむ
export function strut(k, m, c, a, b, ch = 0.08, th = 0.028, foot = 1.7) {
  const L = (t) => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * t), len = Math.hypot(...a.map((x, i) => b[i] - x)), e = Math.min(0.2, 0.16 / len), F = foot; limb(k, m, c, [L(0), L(e * 0.5), L(e), L(0.5), L(1 - e), L(1 - e * 0.5), L(1)], [[ch * F, th * F * 1.5], [ch * (F * 0.6 + 0.4), th * F], [ch, th], [ch, th], [ch, th], [ch * (F * 0.6 + 0.4), th * F], [ch * F, th * F * 1.5]], { n: 12, sub: 2, tear: 0.35 });
}
export const blob = (k, m, c, p, s, n = 18) => k.sph(m, c, 1, p, s, n); // つなぎ目の、まるい覆い
// ---------- 車輪 ----------
export function tyre(k, x, y, z, R, w = 0.16, hub = '#c9ccd0', disc) {
  const r = [0, 0, PI / 2], q = R * 0.56, L = (m, c, pts) => k.lathe(m, c, pts, [x, y, z], r, 28);
  L('tire', '#2b2b2f', [[q, -w * 0.4], [q * 1.08, -w * 0.5], [R * 0.8, -w * 0.54], [R * 0.93, -w * 0.42], [R * 0.985, -w * 0.24], [R, -w * 0.1], [R, w * 0.1], [R * 0.985, w * 0.24], [R * 0.93, w * 0.42], [R * 0.8, w * 0.54], [q * 1.08, w * 0.5], [q, w * 0.4]]);
  for (const g of [-0.13, 0.13]) k.tor('tire', '#1b1b1e', R * 0.988, 0.006, [x + g * w, y, z], [0, PI / 2, 0], 28, 5); // 溝
  for (const s of [-1, 1]) { if (disc) L('skin', disc, [[q * 1.06, s * w * 0.46], [q * 0.7, s * w * 0.6], [q * 0.2, s * w * 0.74], [0, s * w * 0.76]]); else { L('hub', hub, [[q * 1.04, s * w * 0.46], [q * 0.96, s * w * 0.5], [q * 0.86, s * w * 0.36], [q * 0.5, s * w * 0.3], [q * 0.4, s * w * 0.46], [q * 0.22, s * w * 0.54], [0, s * w * 0.56]]); for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; k.cyl('tire', '#26262a', q * 0.12, q * 0.12, 0.012, [x + s * w * 0.335, y + Math.sin(a) * q * 0.68, z + Math.cos(a) * q * 0.68], r, 10); } } }
}
// ---------- 動く面のちょうつがい ---------- a→b の線を軸にしてまわる(中身は機体の座標のまま組める)
export function hinge(root, kit, a, b) {
  const A = new V3(...a), d = new V3(...b).sub(A).normalize(); if (d.x + d.y < 0) d.negate(); const q = new THREE.Quaternion().setFromUnitVectors(new V3(1, 0, 0), d), g0 = new THREE.Group(), g1 = new THREE.Group(), h = kit.build(), iq = q.clone().invert();
  g0.position.copy(A); g0.quaternion.copy(q); h.quaternion.copy(iq); h.position.copy(A).negate().applyQuaternion(iq); g1.add(h); g0.add(g1); root.add(g0); return g1;
}
export const UPR = new THREE.Matrix4().makeRotationZ(PI / 2); // つばさを立てて、垂直尾翼にする
export const kit = () => new Kit();
