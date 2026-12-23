// こわれた形を作る道具:切る・曲げる・へこませる(形の点を直接うごかす)
import * as THREE from 'three';
import { Kit } from './render.js';
const V3 = THREE.Vector3, _m = new THREE.Matrix4(), _i = new THREE.Matrix4(), _n = new THREE.Matrix3(), R = Math.random;
// root から見た位置で、obj の中の形をひとつずつ調べる
function each(obj, root, f) { root.updateWorldMatrix(true, true); obj.updateWorldMatrix(true, true); _i.copy(root.matrixWorld).invert(); const L = []; obj.traverse((m) => { if (m.isMesh && m.geometry.attributes.color && m.geometry.attributes.normal) L.push(m); }); for (const m of L) f(m, _m.multiplyMatrices(_i, m.matrixWorld).clone()); }
const setG = (g, o) => { for (const [k, a] of [['position', o.p], ['normal', o.n], ['color', o.c]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); g.boundingSphere = g.boundingBox = null; return g; };

// f(x,y,z) が正の側を切りとって返す(切り口をまたぐ三角形は、2つに割る)
export function cut(obj, root, f) {
  const out = [];
  each(obj, root, (m, M) => {
    const A = m.geometry.attributes, P = A.position.array, N = A.normal.array, C = A.color.array, k = { p: [], n: [], c: [] }, q = { p: [], n: [], c: [] }, v = new V3(), N3 = _n.getNormalMatrix(M).clone(); let cutN = 0;
    const emit = (o, L, off) => { for (let i = 1; i < L.length - 1; i++) for (const a of [L[0], L[i], L[i + 1]]) { if (off) { v.set(a[0], a[1], a[2]).applyMatrix4(M); o.p.push(v.x, v.y, v.z); v.set(a[3], a[4], a[5]).applyMatrix3(N3).normalize(); o.n.push(v.x, v.y, v.z); } else { o.p.push(a[0], a[1], a[2]); o.n.push(a[3], a[4], a[5]); } o.c.push(a[6], a[7], a[8]); } };
    for (let i = 0; i < P.length; i += 9) {
      const T = [0, 3, 6].map((j) => { const b = i + j, a = [P[b], P[b + 1], P[b + 2], N[b], N[b + 1], N[b + 2], C[b], C[b + 1], C[b + 2]]; v.set(a[0], a[1], a[2]).applyMatrix4(M); a.d = f(v.x, v.y, v.z); return a; }), s = T.filter((a) => a.d > 0).length;
      if (!s) { emit(k, T); continue; } cutN++; if (s === 3) { emit(q, T, 1); continue; }
      const K = [], O = []; for (let j = 0; j < 3; j++) { const a = T[j], b = T[(j + 1) % 3]; (a.d > 0 ? O : K).push(a); if (a.d > 0 !== b.d > 0) { const t = a.d / (a.d - b.d), h = a.map((x, z) => x + (b[z] - x) * t); K.push(h); O.push(h); } } emit(k, K); emit(q, O, 1);
    }
    if (cutN) { setG(m.geometry, k); if (q.p.length) out.push({ m: m.material, ...q }); }
  }); return out;
}
// 切りとった形を、ひとつの部品にまとめる
export function piece(L) {
  if (!L.length) return null; const b = new THREE.Box3(), v = new V3(); for (const o of L) for (let i = 0; i < o.p.length; i += 3) b.expandByPoint(v.set(o.p[i], o.p[i + 1], o.p[i + 2])); const c = b.getCenter(new V3()), g = new THREE.Group(), s = b.getSize(new V3());
  for (const o of L) { const q = setG(new THREE.BufferGeometry(), o); q.translate(-c.x, -c.y, -c.z); const m = new THREE.Mesh(q, o.m); m.castShadow = m.receiveShadow = true; g.add(m); } g.position.copy(c); g.userData.r = Math.max(0.08, Math.min(s.x, s.y, s.z) * 0.6); return g;
}
// 折れ口から、骨がのぞく
export function splinters(L0, s, wood) {
  const G = new THREE.Group(); for (const up of [0, 1]) { const L = L0.map((o) => { const p = []; for (let i = 0; i < o.p.length; i += 3) if ((o.p[i + 1] > 0.6) == up) p.push(o.p[i], o.p[i + 1], o.p[i + 2]); return { p }; }).filter((o) => o.p.length); if (L.length) G.add(spl(L, s, wood)); } return G; // 複葉機は、上下のつばさに分けて
}
function spl(L, s, wood) {
  let x = 1e9, y = 0, n = 0, z0 = 1e9, z1 = -1e9; for (const o of L) for (let i = 0; i < o.p.length; i += 3) x = Math.min(x, s * o.p[i]); for (const o of L) for (let i = 0; i < o.p.length; i += 3) if (s * o.p[i] < x + 0.35) { y += o.p[i + 1]; n++; z0 = Math.min(z0, o.p[i + 2]); z1 = Math.max(z1, o.p[i + 2]); } y /= n || 1; const k = new Kit(), w = z1 - z0;
  for (let i = 0; i < 9; i++) { const z = z0 + w * (0.12 + 0.72 * i / 8), l = 0.12 + R() * 0.42; k.rod(wood ? 'wood' : 'steel', wood ? '#c79a63' : '#8b9096', [s * (x - 0.35), y + (R() - 0.5) * 0.05, z], [s * (x + l), y + (R() - 0.5) * 0.16, z + (R() - 0.5) * 0.12], 0.012 + R() * 0.014, 5); } return k.build();
}
// 点をまとめて動かす fn(v):v は root から見た位置
export function warp(obj, root, fn) { each(obj, root, (m, M) => { const P = m.geometry.attributes.position, I = M.clone().invert(), v = new V3(); for (let i = 0; i < P.count; i++) { fn(v.fromBufferAttribute(P, i).applyMatrix4(M)); v.applyMatrix4(I); P.setXYZ(i, v.x, v.y, v.z); } P.needsUpdate = true; m.geometry.boundingSphere = null; }); }
// へこみと、すりきず・すす
export function dent(objs, root, at, r, d) {
  for (const obj of objs) each(obj, root, (m, M) => { const g = m.geometry, P = g.attributes.position, C = g.attributes.color, I = M.clone().invert(), v = new V3(), a = new V3(...at); let hit = 0; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M); const q = v.distanceTo(a); if (q > r) continue; hit = 1; const k = 1 - q / r, w = Math.sin(v.x * 17 + v.y * 11) * Math.cos(v.z * 13 + v.y * 7); v.y += (a.y < 0.2 ? 1 : -1) * d * k * (0.8 + w * 0.7); v.z += (a.z < -1 ? 1 : 0) * d * k * (1.1 + w); v.x *= 1 - k * d * 0.4 * w; v.applyMatrix4(I); P.setXYZ(i, v.x, v.y, v.z); const s = 1 - k * (0.45 + 0.35 * w); C.setXYZ(i, C.getX(i) * s, C.getY(i) * s, C.getZ(i) * s); } if (hit) { P.needsUpdate = C.needsUpdate = true; } });
}
