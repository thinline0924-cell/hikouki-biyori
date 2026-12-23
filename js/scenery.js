// 風景の小物:木、見どころの模型、滑走路、桟橋、風鈴、煙や水しぶき、鳥、汽車
import * as THREE from 'three';
import { Kit, mat, MAT, U, ATMO } from './render.js';
import { HALF } from './terrain.js';
import { rng, clamp, smooth, lerp, damp } from './util.js';

const PI = Math.PI, V3 = THREE.Vector3;

// ---------- 木 ----------
const TREE = {
  sugi: (k, f) => { if (!f) k.cyl('matte', '#5b4330', 0.5, 0.7, 4, [0, 2, 0], [0, 0, 0], 5); const n = f ? 1 : 3; for (let i = 0; i < n; i++) k.cyl('matte', ['#2f5532', '#386238', '#437043'][i], f ? 0.1 : 1.1 - i * 0.3, f ? 3.4 : 3.6 - i * 0.7, f ? 16 : 6.4, [0, f ? 9 : 6 + i * 4, 0], [0, i, 0], f ? 4 : 7); },
  fir: (k, f) => { if (!f) k.cyl('matte', '#54402f', 0.4, 0.6, 3, [0, 1.5, 0], [0, 0, 0], 5); const n = f ? 1 : 4; for (let i = 0; i < n; i++) k.cyl('matte', ['#264936', '#2c533c', '#335e42', '#3d6b4a'][i], 0.05, f ? 3.6 : 3.9 - i * 0.8, f ? 15 : 4.6, [0, f ? 8.5 : 4.2 + i * 3.1, 0], [0, i * 1.3, 0], f ? 4 : 7); },
  snowfir: (k, f) => { const n = f ? 1 : 3; for (let i = 0; i < n; i++) { k.cyl('matte', '#3a5a52', 0.05, f ? 3.2 : 3.5 - i * 0.8, f ? 12 : 4.4, [0, f ? 7 : 3.6 + i * 2.9, 0], [0, i, 0], f ? 4 : 7); k.cyl('matte', '#e8f0f7', 0.02, f ? 2.2 : 2.5 - i * 0.6, f ? 8 : 2.6, [0, f ? 9.6 : 4.8 + i * 2.9, 0], [0, i, 0], f ? 4 : 7); } },
  pine: (k, f) => { if (!f) k.cyl('matte', '#6a4a35', 0.35, 0.6, 8, [0, 4, 0], [0, 0, 0.08], 5); for (const [x, y, z, r] of f ? [[0, 8, 0, 4]] : [[0, 9.5, 0, 3.4], [2, 7.4, 0.6, 2.4], [-1.8, 8, -0.8, 2.3]]) k.add('matte', '#55713f', new THREE.IcosahedronGeometry(r, 0), [x, y, z], [0, x, 0], [1, 0.55, 1]); },
  broad: (k, f) => { if (!f) k.cyl('matte', '#604936', 0.45, 0.8, 5, [0, 2.5, 0], [0, 0, 0], 5); const C = ['#5d8a3e', '#6f9a45', '#4d7a38']; (f ? [[0, 7, 0, 4.6]] : [[0, 8, 0, 3.9], [2.4, 6.2, 0.8, 2.9], [-2.2, 6.6, -1, 3], [0.3, 6, 2.4, 2.6]]).forEach(([x, y, z, r], i) => k.add('matte', C[i % 3], new THREE.IcosahedronGeometry(r, f ? 0 : 1), [x, y, z], [i, i * 2, 0], [1, 0.88, 1])); },
  sakura: (k, f) => { if (!f) { k.cyl('matte', '#5a4038', 0.4, 0.75, 5, [0, 2.4, 0], [0, 0, 0.1], 5); k.rod('matte', '#5a4038', [0, 3.8, 0], [2.6, 6.4, 0.5], 0.28, 4); k.rod('matte', '#5a4038', [0, 3.6, 0], [-2.5, 6.2, -0.6], 0.28, 4); } const C = ['#f3bccb', '#f8d3da', '#e9a5ba']; (f ? [[0, 6.6, 0, 4.7]] : [[0, 8, 0, 3.6], [3, 6.8, 0.6, 2.9], [-2.9, 6.8, -0.8, 2.9], [0.2, 6.5, 2.7, 2.6], [0, 6.6, -2.7, 2.5]]).forEach(([x, y, z, r], i) => k.add('matte', C[i % 3], new THREE.IcosahedronGeometry(r, f ? 0 : 1), [x, y, z], [i, i * 2, 0], [1.05, 0.72, 1.05])); },
  palm: (k, f) => { if (!f) { k.rod('matte', '#8b6f4d', [0, 0, 0], [0.7, 5, 0], 0.42, 5); k.rod('matte', '#94785a', [0.7, 5, 0], [2, 10, 0], 0.33, 5); } for (let i = 0; i < (f ? 4 : 8); i++) { const a = i / (f ? 4 : 8) * PI * 2, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 2.4, 0.9, 0.8, 2.6, 0.9, -0.8, 2.4, 0.9, 0.8, 5.6, -1.4, 0, 2.6, 0.9, -0.8], 3)); k.add('matte', i % 2 ? '#6c9a45' : '#558238', g, [f ? 1.5 : 2, 10, 0], [0, a, 0]); } },
  bush: (k, f) => { (f ? [[0, 0.9, 0, 1.9]] : [[0, 1, 0, 1.6], [1.3, 0.7, 0.5, 1.1], [-1.1, 0.6, -0.5, 1.2]]).forEach(([x, y, z, r], i) => k.add('matte', ['#6d8c46', '#7f9a50', '#5f7f3f'][i], new THREE.IcosahedronGeometry(r, 0), [x, y, z], [i, i, 0], [1, 0.75, 1])); },
  rock: (k, f, c) => { const g = new THREE.DodecahedronGeometry(2.2, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const q = 1 + 0.25 * Math.sin(p.getX(i) * 5 + p.getY(i) * 3 + p.getZ(i) * 7); p.setXYZ(i, p.getX(i) * q, p.getY(i) * q * 0.8, p.getZ(i) * q); } k.add('matte', c || '#77706c', g, [0, 0.6, 0]); },
};
export function treeModel(kind) { const k = new Kit(); TREE[kind](k, false); return k; }

// ---------- 煙・しぶき・湯気(GPUで動かす点の集まり) ----------
let ptMat = null;
export const ptH = { value: 800 }; // 粒の大きさのもと(画面の高さ)
function particleMat() {
  return (ptMat ||= new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { ...U, uH: ptH },
    vertexShader: `attribute vec4 aS,aD; attribute vec3 aC; uniform float uTime,uH; varying vec4 vC; varying vec3 vFv; varying float vK,vR;
      void main(){ float t=fract(uTime/aS.y+aS.x); float r=aS.x*91.7; vec3 q=position+vec3(aD.x*t,aS.w*(t-.15*t*t),aD.y*t);
        q+=aD.z*(.25+t)*vec3(sin(r)+.4*sin(r*3.+t*5.),.35*sin(r*2.3),cos(r*1.7)+.4*cos(r*2.+t*4.)); 
        float a=smoothstep(0.,.12,t)*(1.-t); float sz=aS.z*(.45+t);
        if(aD.w>2.5){ a*=step(fract(uTime/30.),.3)*step(t,fract(uTime/30.)*8.); }
        vec4 v=modelViewMatrix*vec4(q,1.); vFv=v.xyz; gl_Position=projectionMatrix*v; gl_PointSize=min(sz*uH*projectionMatrix[1][1]*.5/max(1.,-v.z),420.);
        vC=vec4(aC,a); vK=aD.w; vR=r; }`,
    fragmentShader: `varying vec4 vC; varying vec3 vFv; varying float vK,vR; ${ATMO}
      void main(){ vec2 p=gl_PointCoord-.5; float d=length(p)*2.; float n=texture2D(uNoise,p*.35+vR).r; float a=vC.a*smoothstep(1.,.25,d+(n-.5)*.9);
        vec3 c; if(vK>.5&&vK<1.5){ c=vC.rgb*2.2; a=vC.a*smoothstep(1.,.0,d); } else { c=vC.rgb*(uHor*.45+uZen*.35+uSunC*clamp(uSun.y*1.5+.3,0.,1.)*.42*(1.-p.y)); a*=.5; c=atmo(c,vFv); }
        if(a<.004) discard; gl_FragColor=vec4(c,a); }`,
  }));
}
export function emitter({ n = 40, life = 8, size = 20, rise = 60, drift = [10, 0], spread = 8, color = '#ffffff', kind = 0, area = 0, areaY = 0, seed = 1 }) {
  const r = rng(seed * 17 + n), P = [], S = [], D = [], C = [], c = new THREE.Color(color);
  for (let i = 0; i < n; i++) { const a = r() * 6.28, q = Math.sqrt(r()) * area; P.push(Math.cos(a) * q, r() * areaY, Math.sin(a) * q); S.push(r(), life * (0.75 + r() * 0.5), size * (0.6 + r() * 0.8), rise * (0.75 + r() * 0.5)); D.push(drift[0], drift[1], spread, kind); C.push(c.r, c.g, c.b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(S, 4)); g.setAttribute('aD', new THREE.Float32BufferAttribute(D, 4)); g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 3));
  g.boundingSphere = new THREE.Sphere(new V3(drift[0] / 2, rise / 2, drift[1] / 2), Math.hypot(drift[0], drift[1], rise) / 2 + area + areaY + spread * 2 + size);
  const m = new THREE.Points(g, particleMat()); m.renderOrder = 5; return m;
}
export const setPointScale = (h) => { ptH.value = h; };

// ---------- 見どころの模型 ----------
const roof = (k, c, w, h, d, p, over = 0.6) => { const s = new THREE.Shape([new THREE.Vector2(-w / 2 - over, 0), new THREE.Vector2(w / 2 + over, 0), new THREE.Vector2(0, h)]), g = new THREE.ExtrudeGeometry(s, { depth: d + over * 2, bevelEnabled: false }); g.translate(0, 0, -d / 2 - over); k.add('matte', c, g, p); };
const house = (k, x, y, z, ry, w, h, d, wc, rc) => { const q = new Kit(); q.box('matte', wc, [w, h + 2, d], [0, h / 2 - 1, 0]); roof(q, rc, w, h * 0.65, d, [0, h, 0]); for (const s of [-1, 1]) for (let i = 0; i < 2; i++) q.box('glow', '#ffcf80', [0.08, h * 0.3, d * 0.16], [s * w / 2, h * 0.55, (i - 0.5) * d * 0.45]); q.box('wood', '#6b4a35', [w * 0.2, h * 0.6, 0.12], [0, h * 0.3, d / 2 + 0.05]); q.box('matte', '#7a5a50', [w * 0.12, h * 0.6, w * 0.12], [w * 0.25, h * 1.35, 0]); const g = q.build(); g.position.set(x, y, z); g.rotation.y = ry; return g; };
export { house };

export const LAND = {
  none: () => new THREE.Group(),
  lighthouse(ctx) {
    const k = new Kit(); k.lathe('paint', (x, y) => (Math.floor(y / 6.2) % 2 ? '#c8503c' : '#f3ede0'), [[5.2, -4], [4.6, 0], [4, 6.2], [3.55, 12.4], [3.15, 18.6], [2.8, 24.8], [2.6, 31]], [0, 0, 0], [0, 0, 0], 14);
    k.cyl('metal', '#4a4f5c', 4, 3.4, 1, [0, 31.4, 0]); k.tor('metal', '#4a4f5c', 3.8, 0.1, [0, 33, 0], [PI / 2, 0, 0]); k.cyl('glow', '#ffe9b0', 1.8, 1.8, 3.4, [0, 33.6, 0]); k.cyl('paint', '#c8503c', 0.2, 2.9, 2.6, [0, 36.6, 0]);
    const g = k.build(); g.add(house(k, 11, 0, 3, 0.4, 7, 4, 9, '#efe6d2', '#a85a44'));
    const b = new THREE.Mesh(new THREE.ConeGeometry(17, 170, 14, 1, true), new THREE.MeshBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); b.rotation.x = PI / 2; b.position.z = -85; const p = new THREE.Group(); p.position.y = 33.6; p.add(b); g.add(p); b.visible = U.uNight.value > 0.1;
    ctx.anim.push((dt) => { p.rotation.y += dt * 0.6; }); return g;
  },
  torii() { const k = new Kit(), c = '#c5432f'; for (const s of [-1, 1]) { k.cyl('paint', c, 1.15, 1.5, 34, [s * 11, 10, 0], [0, 0, s * 0.035], 10); k.cyl('matte', '#33302f', 1.75, 1.75, 5, [s * 11.6, -2, 0]); for (const q of [-1, 1]) { k.cyl('paint', c, 0.7, 0.8, 18, [s * 11.4, 2, q * 5]); k.box('paint', c, [0.7, 1, 11], [s * 11.4, 6, 0]); } } k.box('paint', c, [27, 1.6, 1.4], [0, 20, 0]); k.box('paint', c, [31, 1.8, 2.4], [0, 26.5, 0]); for (const s of [-1, 1]) k.box('matte', '#33302f', [17, 1.1, 3.4], [s * 8.4, 28.4, 0], [0, 0, s * 0.045]); k.box('paint', '#2d2b33', [3, 5, 0.8], [0, 23, 0]); k.box('brass', '#d9b45a', [1.8, 3.6, 0.9], [0, 23, 0]); return k.build(); },
  wreck() { const k = new Kit(); const c = (x, y) => (y < 1 ? '#7a3f30' : y < 6 ? '#8a5a40' : '#5d6468'); k.loft('metal', c, [[-46, 9, 1, 8, 2], [-38, 6, 9, 13, 2.4], [-20, 5, 15, 14, 4], [16, 5, 15, 14, 4], [34, 6, 13, 13, 3], [40, 7, 8, 10, 3]], 12, [0, 0, 0], [0.12, 0, 0.3]); k.box('metal', '#a89a86', [11, 9, 11], [-4, 15, 24], [0.12, 0, 0.3]); k.box('metal', '#8a5a40', [8, 4, 7], [-6, 21, 24], [0.12, 0, 0.3]); k.cyl('metal', '#7a3f30', 1.8, 1.8, 9, [-7, 24, 28], [0.12, 0, 0.3]); k.rod('metal', '#6a5040', [-1, 11, -14], [-7, 31, -16], 0.5); k.rod('metal', '#6a5040', [-6, 27, -15], [6, 20, -30], 0.3); return k.build(); },
  sail(ctx) { const G = new THREE.Group(); for (let i = 0; i < 5; i++) { const k = new Kit(); boat(k, ['#f4ead2', '#e8a27a', '#a8c8d6', '#f1d27a', '#f4ead2'][i]); const g = k.build(); const a = i * 1.7; g.position.set(Math.cos(a) * 260 * (0.4 + i * 0.16), 0, Math.sin(a) * 260); g.rotation.y = i * 2; G.add(g); ctx.anim.push((dt, t) => { g.rotation.z = Math.sin(t * 0.7 + i) * 0.05; g.position.y = Math.sin(t * 0.9 + i * 2) * 0.3; }); } G.userData.sea = true; return G; },
  whale(ctx) {
    const G = new THREE.Group(); G.userData.sea = true;
    for (let i = 0; i < 4; i++) {
      const k = new Kit(), c = (x, y) => (y < -1.4 ? '#c9d3d8' : '#3f5668'); k.loft('gloss', c, [[-13, 0, 2, 1.6], [-10, 0.2, 6, 5], [-4, 0.2, 7.6, 6.6], [4, 0, 6, 5.4], [11, 0.3, 2.6, 2.6], [16, 0.8, 0.9, 0.9]], 12); for (const s of [-1, 1]) { k.box('gloss', '#3f5668', [6, 0.4, 2.4], [s * 5, -1.6, -5], [0, s * 0.5, s * -0.3]); k.box('gloss', '#3f5668', [4.6, 0.4, 2.6], [s * 2.2, 0.9, 17], [0, s * -0.4, 0]); }
      if (ctx.course.id === 'aurora') k.cyl('smooth', '#efe6d0', 0.05, 0.3, 9, [0, 0.5, -17], [-PI / 2, 0, 0], 6);
      const g = k.build(), m = new THREE.Group(); m.add(g); G.add(m); const sp = emitter({ n: 26, life: 2.6, size: 6, rise: 13, drift: [2, 0], spread: 1.6, color: '#eef6fa', seed: i + 3 }); sp.position.set(0, 3, -7); m.add(sp);
      const ox = (i - 1.5) * 46, oz = (i % 2) * 70; ctx.anim.push((dt, t) => { const u = t * 0.24 + i * 1.7, s = Math.sin(u); m.position.set(ox + Math.sin(t * 0.03) * 90, -5 + s * 4.6, oz - Math.cos(t * 0.03) * 90); m.rotation.y = -t * 0.03; g.rotation.x = Math.cos(u) * -0.3; sp.visible = s > 0.35; });
    } return G;
  },
  volcano(ctx) { const G = new THREE.Group(); const m = new THREE.Mesh(new THREE.CircleGeometry(300, 40), new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'varying vec2 p; varying vec3 vFv; void main(){p=position.xy; vec4 v=modelViewMatrix*vec4(position,1.); vFv=v.xyz; gl_Position=projectionMatrix*v;}', fragmentShader: `varying vec2 p; varying vec3 vFv; ${ATMO} void main(){ float a=texture2D(uNoise,p/210.+uTime*.004).r, b=texture2D(uNoise,p/120.-uTime*.006+a*.3).a; float k=smoothstep(.22,.0,b)+smoothstep(.62,.9,a)*.6; vec3 c=mix(vec3(.05,.03,.03),vec3(6.,1.5,.22),k); gl_FragColor=vec4(atmo(c,vFv),1.);}` })); m.rotation.x = -PI / 2; m.position.y = 26; G.add(m);
    G.add(emitter({ n: 90, life: 60, size: 520, rise: 1300, drift: [1500, 420], spread: 130, color: '#8d8890', area: 120, seed: 4 })); G.add(emitter({ n: 40, life: 5, size: 9, rise: 190, drift: [30, 10], spread: 50, color: '#ff8a35', kind: 1, area: 120, seed: 9 })); const l = new THREE.PointLight(0xff6a28, 90000, 900, 1.7); l.position.y = 120; G.add(l); return G; },
  arch() { const k = new Kit(), n = 22; for (let i = 0; i <= n; i++) { const a = i / n * PI, x = Math.cos(a) * 88, y = Math.sin(a) * 104 - 6, r = 21 + Math.sin(i * 2.3) * 3 + Math.abs(Math.cos(a)) * 13; k.add('matte', ['#c26b42', '#a34f35', '#d99a68', '#b5603d'][Math.floor((y + 20) / 17) & 3], new THREE.DodecahedronGeometry(r, 0), [x, y, Math.sin(i * 1.7) * 5], [i, i * 2, 0], [1, 0.95, 1.1]); } return k.build(); },
  spire() { const k = new Kit(); [[-60, 150, 26], [10, 118, 23], [66, 82, 19]].forEach(([x, h, r], j) => { for (let i = 0; i < 11; i++) { const y = i / 11 * h; k.add('matte', ['#a34f35', '#c26b42', '#d99a68', '#c26b42', '#8a4031'][(i + j) % 5], new THREE.CylinderGeometry(r * (1.02 - 0.5 * Math.pow(i / 11, 1.5)) * (1 + 0.1 * Math.sin(i * 2.2 + j)), r * (1.1 - 0.5 * Math.pow(i / 11, 1.5)), h / 11 + 2, 9), [x + Math.sin(i + j) * 2, y, j * 12], [0, i * 0.7, 0]); } k.add('matte', '#8a4031', new THREE.DodecahedronGeometry(r * 0.74, 0), [x, h + 3, j * 12], [j, 1, 0], [1.2, 0.6, 1.2]); }); return k.build(); },
  bridge(ctx, s) { const k = new Kit(), L = 760, y = 150, c = '#7e4a3a'; s.y0 = 0; k.box('metal', '#5a4a44', [L, 2.4, 9], [0, y, 0]); for (const q of [-1, 1]) { k.box('metal', c, [L, 1.4, 1], [0, y + 15, q * 5]); for (let i = -19; i < 19; i++) { const x = i * 20 + 10; k.rod('metal', c, [x - 10, y, q * 5], [x, y + 15, q * 5], 0.55, 4); k.rod('metal', c, [x, y + 15, q * 5], [x + 10, y, q * 5], 0.55, 4); } k.box('metal', '#8d8a86', [L, 0.4, 0.4], [0, y + 1.5, q * 0.9]); } for (const x of [-230, -80, 80, 230]) { for (const a of [-1, 1]) for (const q of [-1, 1]) k.rod('metal', c, [x + a * 5, y, q * 5], [x + a * 15, -14, q * 15], 1.3, 5); for (let i = 0; i < 6; i++) { const yy = i * 25, w = 5 + (1 - yy / 150) * 10; for (const q of [-1, 1]) { k.rod('metal', c, [x - w, yy, q * w], [x + w, yy + 25, q * (w - 1.6)], 0.4, 4); k.box('metal', c, [w * 2, 0.8, 0.8], [x, yy, q * w]); } } } return k.build(); },
  dome(ctx) { const k = new Kit(); k.cyl('paint', '#e9e4d6', 11, 11.6, 11, [0, 4, 0], [0, 0, 0], 20); k.add('metal', '#c9d0d4', new THREE.SphereGeometry(11.4, 20, 9, 0.2, PI * 2 - 0.4, 0, PI / 2), [0, 9.5, 0]); k.cyl('metal', '#5b6472', 1.7, 2, 15, [0, 15, 4], [0.7, 0, 0], 10); k.box('glow', '#ffd58a', [2, 2.4, 0.3], [0, 3.6, 11.6]); k.box('glow', '#ffd58a', [0.3, 2, 2], [11.5, 5, 0]); k.box('matte', '#8a6a52', [9, 5, 7], [15, 2, 3]); roof(k, '#4f6a7a', 9, 2.6, 7, [15, 4.5, 3]); k.rod('metal', '#888e96', [20, 0, -8], [20, 22, -8], 0.25); const g = k.build(); return g; },
  balloons(ctx) { const G = new THREE.Group(), C = [['#d5583f', '#f3e3bd'], ['#3f7d9a', '#f3e3bd'], ['#e2a93c', '#a8432f'], ['#6d8f4c', '#f0d9a2'], ['#b8688a', '#f6e8d8']]; C.forEach((c, i) => { const g = balloonEnv(c, 0.8); const a = i * 1.26, y0 = [0, 40, 130, 14, 210][i]; g.position.set(Math.cos(a) * 110, y0, Math.sin(a) * 110); G.add(g); ctx.anim.push((dt, t) => { g.position.y = y0 + Math.sin(t * 0.1 + i) * (y0 > 20 ? 14 : 0.5); g.rotation.y = t * 0.03 + i; }); }); return G; },
  flag() { const k = new Kit(); k.rod('metal', '#d8d8d8', [0, -6, 0], [0, 22, 0], 0.3); k.add('cloth', '#d5583f', new THREE.PlaneGeometry(11, 6.5, 4, 1), [5.6, 18, 0]); for (let i = 0; i < 7; i++) k.add('matte', '#8b8782', new THREE.DodecahedronGeometry(3 - i * 0.3, 0), [Math.sin(i * 2) * 2.5, i * 1.1 - 2, Math.cos(i * 2) * 2.5]); return k.build(); },
  lodge() { const k = new Kit(); const G = new THREE.Group(); G.add(house(k, 0, 0, 0, 0.3, 15, 8, 20, '#8a6446', '#8e3f34')); G.add(house(k, 21, 0, 8, -0.6, 9, 5, 10, '#7b5a40', '#5b4a44')); const s = emitter({ n: 26, life: 9, size: 9, rise: 46, drift: [14, 8], spread: 2, color: '#dfe3ea' }); s.position.set(4, 14, 0); G.add(s); return G; },
  glacier() { const k = new Kit(), r = rng(5); for (let i = 0; i < 46; i++) { const a = r() * 6.28, q = r() * 190, h = 12 + r() * 40; k.add('smooth', ['#bfe3f2', '#9fd0e6', '#e8f4fa'][i % 3], new THREE.CylinderGeometry(3 + r() * 5, 9 + r() * 9, h, 5), [Math.cos(a) * q, 0, Math.sin(a) * q * 0.7], [(r() - 0.5) * 0.5, r() * 3, (r() - 0.5) * 0.5]); } const g = k.build(); g.userData.drape = true; return g; },
  village(ctx, s) { const G = new THREE.Group(), r = rng(9), k = new Kit(); let n = 0; for (let i = 0; i < 260 && n < 26; i++) { const a = r() * 6.28, q = 20 + Math.sqrt(r()) * 230, x = Math.cos(a) * q, z = Math.sin(a) * q, h = ctx.T.heightAt(s.x + x, s.z + z); if (h < 2.5 || h > 60 || ctx.T.slopeAt(s.x + x, s.z + z)[2] > 0.42 || G.children.some((c) => Math.hypot(c.position.x - x, c.position.z - z) < 21)) continue; n++; const w = 8 + r() * 4; G.add(house(k, x, h - s.y, z, r() * 6, w, 5 + r() * 2, w * 1.3, ['#f0e8d8', '#c65b45', '#e2b04e', '#d9dfe0'][n % 4], n % 3 ? '#a8402f' : '#6d3a34')); } for (let i = 0; i < 6; i++) { for (let q = 0; q < 40; q++) { const a = r() * 6.28, d = 120 + r() * 330, x = Math.cos(a) * d, z = Math.sin(a) * d; if (ctx.T.heightAt(s.x + x, s.z + z) < -4) { const b = new Kit(); fisher(b); const g = b.build(); g.position.set(x, -s.y, z); g.rotation.y = r() * 6; G.add(g); ctx.anim.push((dt, t) => { g.rotation.z = Math.sin(t + i) * 0.05; }); break; } } } return G; },
  ferry(ctx) { const k = new Kit(); k.loft('paint', (x, y) => (y < 1 ? '#a8432f' : y < 4 ? '#24405a' : '#f3ede0'), [[-34, 5, 0.6, 5], [-26, 3.6, 7, 8, 2.4], [-12, 3, 11.5, 8, 4], [22, 3, 11.5, 8, 4], [30, 3.6, 9, 7, 3]], 12); k.box('paint', '#f3ede0', [9, 4.4, 34], [0, 9, 3]); k.box('paint', '#f3ede0', [8, 3.6, 18], [0, 13, -2]); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) k.box('glow', '#ffdf9c', [0.2, 1.3, 1.5], [s * 4.55, 9.4, -10 + i * 3.4]); k.cyl('paint', (x, y) => (y > 19.5 ? '#2d2b33' : '#d5583f'), 1.9, 2.3, 8, [0, 17.5, 6], [0.1, 0, 0]); k.rod('metal', '#e8e2d2', [0, 14, -12], [0, 26, -12], 0.25); const m = new THREE.Group(); m.add(k.build()); const s = emitter({ n: 34, life: 10, size: 10, rise: 26, drift: [4, 60], spread: 2, color: '#b9b6b4' }); s.position.set(0, 22, 6); m.add(s); const w = emitter({ n: 50, life: 6, size: 9, rise: 0.4, drift: [0, 60], spread: 5, color: '#ffffff' }); w.position.set(0, 0.6, 30); m.add(w); const G = new THREE.Group(); G.add(m); G.userData.sea = true; ctx.anim.push((dt, t) => { const u = Math.sin(t * 0.02); m.position.z = -u * 420; m.rotation.y = Math.cos(t * 0.02) > 0 ? 0 : PI; m.rotation.z = Math.sin(t * 0.8) * 0.02; }); return G; },
  shrine() { const k = new Kit(); k.box('matte', '#8b8782', [16, 5, 16], [0, -1, 0]); k.box('wood', '#7a4a34', [7, 4.5, 6], [0, 3.6, 0]); roof(k, '#4a4f58', 9, 4, 8, [0, 5.8, 0], 1.6); k.box('glow', '#ffcf80', [1.6, 2, 0.2], [0, 3.6, 3.1]); for (const s of [-1, 1]) k.cyl('paint', '#c5432f', 0.45, 0.5, 9, [s * 3.4, 5, 11]); k.box('paint', '#c5432f', [10, 0.9, 0.9], [0, 9.4, 11]); k.box('paint', '#c5432f', [8.4, 0.6, 0.6], [0, 7.4, 11]); return k.build(); },
  bigsakura(ctx) { const k = new Kit(), r = rng(3), C = ['#f6c4d2', '#fbdbe2', '#ecabc0', '#f3b6c8']; k.cyl('matte', '#54403a', 2, 4, 14, [0, 6, 0], [0, 0, 0.06], 9); for (let i = 0; i < 9; i++) { const a = i * 0.7, L = 12 + (i % 3) * 3; k.rod('matte', '#54403a', [0, 11, 0], [Math.cos(a) * L, 19 + (i % 2) * 4, Math.sin(a) * L], 0.9, 5); } for (let i = 0; i < 46; i++) { const a = r() * 6.28, q = Math.sqrt(r()) * 21; k.add('matte', C[i & 3], new THREE.IcosahedronGeometry(4.4 + r() * 2.6, 1), [Math.cos(a) * q, 26 - q * q * 0.018 + r() * 5 - (q > 17 ? 5 : 0), Math.sin(a) * q], [r() * 3, r() * 3, 0], [1, 0.7, 1]); } k.box('wood', '#7a5a42', [4, 0.4, 1.2], [13, 1, 8]); const g = k.build(); const p = emitter({ n: 70, life: 9, size: 0.7, rise: -24, drift: [16, 6], spread: 9, color: '#fbd3dd', area: 20, areaY: 8 }); p.position.y = 24; g.add(p); return g; },
  school() { const k = new Kit(), G = new THREE.Group(); k.box('wood', '#8a6a4c', [46, 8, 11], [0, 3.4, 0]); roof(k, '#5a5f66', 11, 5, 46, [0, 7.4, 0], 1); const q = k.build(); G.add(q); const b = new Kit(); b.box('wood', '#8a6a4c', [46, 9, 11], [0, 3.6, 0]); for (let i = 0; i < 11; i++) for (const s of [-1, 1]) b.box('glow', i % 4 ? '#e9c98c' : '#ffdf9c', [2.4, 2.8, 0.2], [-20 + i * 4, 4.8, s * 5.6]); b.box('wood', '#80603f', [8, 15, 9], [0, 7, 3]); b.cyl('paint', '#f3ede0', 1.8, 1.8, 0.3, [0, 12, 7.6], [PI / 2, 0, 0], 18); b.box('matte', '#2d2b33', [0.2, 1.3, 0.2], [0, 12.5, 7.8]); b.box('matte', '#2d2b33', [0.9, 0.2, 0.2], [0.4, 12, 7.8]); const s = new THREE.Shape([new THREE.Vector2(-5.6, 0), new THREE.Vector2(5.6, 0), new THREE.Vector2(0, 5)]), g = new THREE.ExtrudeGeometry(s, { depth: 48, bevelEnabled: false }); b.add('matte', '#5a5f66', g, [-24, 8, 0], [0, PI / 2, 0], [1.15, 1, 1]); b.cyl('matte', '#5a5f66', 0.1, 6.4, 5, [0, 17, 3], [0, PI / 4, 0], 4); b.add('matte', '#cdb488', new THREE.CircleGeometry(30, 20), [0, 0.3, 40], [-PI / 2, 0, 0]); for (const x of [-22, -16]) b.rod('metal', '#4b7a9a', [x, 0, 44], [x, 5, 44], 0.15); b.rod('metal', '#4b7a9a', [-22, 5, 44], [-16, 5, 44], 0.15); G.remove(q); G.add(b.build()); return G; },
  windmill(ctx) { const k = new Kit(); k.cyl('paint', '#eee4cf', 4.6, 7, 22, [0, 9, 0], [0, 0, 0], 8); k.cyl('matte', '#9c4a38', 0.6, 5.6, 6.5, [0, 23, 0], [0, 0, 0], 8); k.box('wood', '#6b4a35', [2.4, 4, 0.4], [0, 2, 7]); k.box('glow', '#ffcf80', [1.4, 1.8, 0.4], [0, 11, 6]); k.tor('wood', '#7a5a42', 7.6, 0.3, [0, 7, 0], [PI / 2, 0, 0], 8); const g = k.build(); const w = new Kit(); for (let i = 0; i < 4; i++) { const a = i * PI / 2, C = Math.cos(a), S = Math.sin(a); w.rod('wood', '#6b4a35', [0, 0, 0], [C * 17, S * 17, 0], 0.32); const pl = new THREE.PlaneGeometry(13, 3.6); w.add('cloth', '#f4ead2', pl, [C * 10 - S * 1.9, S * 10 + C * 1.9, 0.1], [0, 0, a]); for (let j = 0; j < 6; j++) w.rod('wood', '#8a6a4c', [C * (4 + j * 2.4), S * (4 + j * 2.4), 0.2], [C * (4 + j * 2.4) - S * 3.8, S * (4 + j * 2.4) + C * 3.8, 0.2], 0.1, 4); } w.cyl('metal', '#4a4f5c', 0.9, 0.9, 2.4, [0, 0, -0.6], [PI / 2, 0, 0]); const r = w.build(); r.position.set(0, 21.5, 7); g.add(r); ctx.anim.push((dt) => { r.rotation.z += dt * 0.55; }); return g; },
  station() { const k = new Kit(); k.box('matte', '#b9ab92', [54, 2.2, 8], [0, 0.4, 0]); k.box('wood', '#7f5f43', [13, 5.5, 6], [-8, 4, 1]); k.box('glow', '#ffcf80', [2, 2, 0.2], [-10, 4.4, 4.1]); k.box('glow', '#ffcf80', [2, 2, 0.2], [-5, 4.4, -2.1]); const s = new THREE.Shape([new THREE.Vector2(-5, 0), new THREE.Vector2(5, 0), new THREE.Vector2(0, 2.8)]), g = new THREE.ExtrudeGeometry(s, { depth: 30, bevelEnabled: false }); k.add('matte', '#8e4636', g, [-17, 6.7, 1], [0, PI / 2, 0]); for (const x of [2, 8, 12]) k.box('wood', '#6b4a35', [0.4, 5.4, 0.4], [x, 4, -1.6]); k.box('paint', '#f3ede0', [6, 1.8, 0.2], [18, 4.6, 0]); k.rod('wood', '#6b4a35', [15.4, 1, 0], [15.4, 5.6, 0], 0.15); k.rod('wood', '#6b4a35', [20.6, 1, 0], [20.6, 5.6, 0], 0.15); k.box('wood', '#a5794f', [4, 0.4, 1.1], [5, 2.2, 0]); return k.build(); },
  icearch() { const k = new Kit(); for (let i = 0; i <= 18; i++) { const a = i / 18 * PI, r = 17 + Math.sin(i * 1.9) * 3 + Math.abs(Math.cos(a)) * 12; k.add('smooth', ['#d9eef7', '#b6dcec', '#eef8fc', '#9bcfe4'][i & 3], new THREE.IcosahedronGeometry(r, 0), [Math.cos(a) * 76, Math.sin(a) * 82 - 8, Math.sin(i) * 6], [i, i * 2, i]); } for (let i = 0; i < 8; i++) k.add('smooth', '#cfe8f3', new THREE.DodecahedronGeometry(10 + i, 0), [Math.cos(i * 2.4) * (110 + i * 6), -4, Math.sin(i * 2.4) * 80], [i, i, 0], [1.4, 0.6, 1]); const g = k.build(); g.userData.sea = true; return g; },
  geyser() { const k = new Kit(); k.cyl('matte', '#b98a4e', 6, 22, 5, [0, 0, 0], [0, 0, 0], 12); k.cyl('smooth', '#6fc6d8', 5.4, 5.4, 0.4, [0, 2.6, 0]); k.tor('matte', '#d9b46a', 12, 2, [0, 0.8, 0], [PI / 2, 0, 0], 14); const G = k.build(); G.add(emitter({ n: 120, life: 4.5, size: 26, rise: 120, drift: [-24, 12], spread: 7, color: '#ffffff', kind: 3 })); for (let i = 0; i < 5; i++) { const s = emitter({ n: 14, life: 9, size: 16, rise: 34, drift: [-22, 11], spread: 6, color: '#e8f1f6', seed: i + 2 }); s.position.set(Math.cos(i * 1.4) * 90, 0, Math.sin(i * 1.4) * 90); G.add(s); } return G; },
  iceship() { const k = new Kit(); k.loft('wood', '#5f4a3c', [[-30, 9, 0.8, 5], [-24, 6, 6, 10, 2.2], [-8, 5, 10, 11, 3], [14, 5, 10, 11, 3], [26, 8, 7, 9, 2.6]], 12, [0, 0, 0], [0.05, 0, 0.12]); for (const [z, h] of [[-14, 38], [2, 44], [17, 34]]) { k.rod('wood', '#6b5344', [-1, 8, z], [-5, h, z], 0.5); for (const y of [18, 27]) { k.rod('wood', '#6b5344', [-11 - y * 0.05, y + 1, z], [6, y - 1, z], 0.25); k.add('cloth', '#cfd6dc', new THREE.PlaneGeometry(13, 7), [-2.6 - y * 0.04, y - 3.6, z], [0, 0, 0.12]); } } for (let i = 0; i < 12; i++) k.add('smooth', ['#d9eef7', '#b6dcec'][i & 1], new THREE.DodecahedronGeometry(7 + (i % 4) * 3, 0), [Math.cos(i * 0.52) * (15 + i % 3 * 6), -2, Math.sin(i * 0.52) * 36], [i, i, i], [1.2, 0.6, 1.2]); k.box('glow', '#ffcf80', [0.4, 1, 1], [5, 11, 24]); const g = k.build(); g.userData.sea = true; return g; },
};
const boat = (k, c) => { k.loft('paint', (x, y) => (y < 0.4 ? '#2c5870' : '#f3ede0'), [[-8, 1.6, 0.4, 1.4], [-5, 0.9, 2.6, 2.4, 2.4], [2, 0.7, 3.6, 2.6, 3], [7, 0.9, 2.8, 2, 3]], 10); k.rod('wood', '#8a6a4c', [0, 1, -1], [0, 19, -1], 0.16); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 3, -0.6, 0, 18, -0.8, 1.6, 3.2, 7, 0, 3, -1.4, 0.9, 3, -7.4, 0, 16, -1.2], 3)); g.computeVertexNormals(); k.add('cloth', c, g); };
const fisher = (k) => { k.loft('paint', (x, y) => (y < 0.4 ? '#a8432f' : '#e8eef0'), [[-7, 2, 0.5, 1.8], [-4, 1, 3, 2.8, 2.4], [5, 0.8, 3.4, 2.6, 3]], 10); k.box('paint', '#f3ede0', [2.2, 2.6, 2.6], [0, 3, 2]); k.rod('metal', '#666', [0, 2, -1], [0, 8, -1], 0.1); };
export { boat };
// 気球の布の部分(縞もよう)
export function balloonEnv(cols, s = 1, basket = true) {
  const k = new Kit(), prof = [[0.9, 0], [2.6, 2.1], [5.2, 5.8], [7.6, 10], [8.8, 14.2], [8.7, 17.6], [7.4, 20.6], [5, 22.8], [2.4, 24], [0, 24.3]], seg = 24;
  k.lathe('cloth', (x, y, z) => { const g = Math.floor((Math.atan2(z, x) + PI) / (PI * 2) * seg); return y > 12.2 && y < 14.6 ? cols[2] || '#f6ecd2' : cols[(g >> 1) % 2]; }, prof, [0, 4.4, 0], [0, 0, 0], seg);
  if (basket) { k.box('wood', '#a5794f', [1.9, 1.2, 1.9], [0, 0.6, 0]); for (const a of [-1, 1]) for (const b of [-1, 1]) k.rod('metal', '#555', [a * 0.85, 1.2, b * 0.85], [a * 0.75, 4.6, b * 0.75], 0.03, 4); }
  const g = k.build(); g.scale.setScalar(s); return g;
}

// 通過点のあいだを、なるべく低い所を通ってつなぐ(ダイクストラ法=最短経路さがしの定番)
function valleyPath(T, route) {
  const M = 80, S = 200, O = -M * S / 2, id = (x, z) => clamp(Math.round((x - O) / S), 1, M - 2) + clamp(Math.round((z - O) / S), 1, M - 2) * M, hh = new Float32Array(M * M), used = new Float32Array(M * M), out = [];
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { let h = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) h = Math.max(h, T.heightAt(O + i * S + a * 80, O + j * S + b * 80)); hh[j * M + i] = h; }
  for (let k = 0; k < route.length; k++) {
    const A = id(route[k][0], route[k][1]), B = id(route[(k + 1) % route.length][0], route[(k + 1) % route.length][1]), D = new Float32Array(M * M).fill(1e9), F = new Int32Array(M * M).fill(-1), bk = [[A]]; D[A] = 0;
    for (let q = 0; q < bk.length; q++) for (const u of bk[q] || []) { if (D[u] < q || D[u] >= q + 1) continue; if (u === B) { q = 1e9; break; } const x = u % M, y = (u / M) | 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const nx = x + a, ny = y + b; if ((!a && !b) || nx < 1 || ny < 1 || nx > M - 2 || ny > M - 2) continue; const v = ny * M + nx, w = D[u] + Math.hypot(a, b) * (3 + (hh[v] / 170) ** 2 + used[v]); if (w < D[v]) { D[v] = w; F[v] = u; (bk[w | 0] ||= []).push(v); } } }
    const seg = []; for (let v = B; v !== A && v >= 0; v = F[v]) seg.push(v); seg.reverse(); for (const v of seg) { out.push([O + (v % M) * S, O + ((v / M) | 0) * S]); for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const w = v + a + b * M; if (w >= 0 && w < M * M) used[w] = 5; } }
  }
  let P = out; for (let k = 0; k < 26; k++) P = P.map((p, i) => { const a = P[(i + P.length - 1) % P.length], b = P[(i + 1) % P.length]; return [(a[0] + b[0]) / 4 + p[0] / 2, (a[1] + b[1]) / 4 + p[1] / 2]; });
  return P.filter((_, i) => i % 4 === 0).map((p) => new V3(p[0], 0, p[1]));
}

// ---------- 風景ぜんぶの組み立て ----------
export class Scenery {
  constructor(scene, T, course, opt) {
    this.g = new THREE.Group(); scene.add(this.g); this.scene = scene; this.T = T; this.course = course; this.anim = []; this.t = 0; this.opt = opt;
    this.findDocks(); this.placeSpots(); this.falls(); this.trees(); this.strips(); this.docks(); this.route(); this.birds(); this.thermals();
    if (course.paddies) this.paddies(); if (course.train) this.train(); if (course.icebergs) this.icebergs(); if (course.id === 'kazan') this.boats();
  }
  nearStrip(x, z, m = 150) { for (const s of this.course.strips) { const dx = x - s.x, dz = z - s.z, al = Math.abs(dx * s.dx + dz * s.dz), ac = Math.abs(dx * s.dz - dz * s.dx); if (al < s.len / 2 + m * 2.2 && ac < m) return true; } return false; }
  search(cx, cz, R, score) { let b = -1e9, p = [cx, cz]; for (let r = 0; r <= R; r += 38) { const n = Math.max(1, Math.ceil(r * 6.28 / 55)); for (let i = 0; i < n; i++) { const a = i / n * 6.283, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, s = score(x, z) - r * 0.0015; if (s > b) { b = s; p = [x, z]; } } } return p; }
  findDocks() {
    const T = this.T; this.dk = this.course.docks.map(([x, z], i) => {
      const clear = (a, b) => { let m = 0; for (let q = 0; q < 12; q++) { const u = q / 12 * 6.283; for (let r = 60; r <= 900; r += 60) { if (T.heightAt(a + Math.cos(u) * r, b + Math.sin(u) * r) > -2.5) break; m += 1; } } return m; };
      const p = this.search(x, z, 900, (a, b) => (T.heightAt(a, b) > -4 ? -100 : clear(a, b) / 20));
      // 離水する向き:水が長くつづき、その先に高い山がない方向(climb:飛びこえるのに要る のぼりの急さ。風に流されるぶん、幅をもたせて見る)
      let best = 0, ang = 0, top = -1e9; for (let q = 0; q < 36; q++) { const u = q * 10, dx = Math.sin(u * PI / 180), dz = -Math.cos(u * PI / 180), at = (r, w) => T.heightAt(p[0] + dx * r - dz * w, p[1] + dz * r + dx * w), H = (r) => { const w = Math.min(170, 30 + r * 0.16); return Math.max(at(r, 0), at(r, w), at(r, -w)); }; let r = 0, climb = 0; while (r < 3000 && H(r) < -2) r += 40; for (let k = Math.max(r, 900); k < 4600; k += 60) climb = Math.max(climb, (H(k) + 35) / (k - 620)); const sc = Math.min(r, 1700) + r * 0.05 - 9000 * Math.max(0, climb - 0.085); if (sc > top) { top = sc; best = r; ang = u; } }
      return { x: p[0], z: p[1], ang, run: best, name: ['船着き場', 'むこう岸の浮き桟橋'][i] };
    });
  }
  placeSpots() {
    const T = this.T, c = this.course, sl = (x, z) => T.slopeAt(x, z)[2], ok = (x, z) => (this.nearStrip(x, z, 260) ? -50 : 0);
    const rules = {
      coast: (x, z) => { const h = T.heightAt(x, z); if (h < 5 || h > 45) return -20; let w = 0; for (let i = 0; i < 8; i++) if (T.heightAt(x + Math.cos(i * 0.785) * 170, z + Math.sin(i * 0.785) * 170) < -1) w++; return Math.min(w, 5) - sl(x, z) * 6 + ok(x, z); },
      shoal: (x, z) => { const h = T.heightAt(x, z); return h > -2.5 ? -30 : -Math.abs(h + 7) * 0.4; }, water: (x, z) => (T.heightAt(x, z) < -9 ? 1 : -20),
      flat: (x, z) => { const h = T.heightAt(x, z); return h < 5 ? -30 : -sl(x, z) * 14 - T.slopeAt(x, z, 60)[2] * 8 + ok(x, z); }, high: (x, z) => T.heightAt(x, z) / 60 - sl(x, z) * 3 + ok(x, z), peak: (x, z) => T.heightAt(x, z) / 10,
    };
    this.spots = c.spots.map((s) => {
      let [x, z] = s.at; if (rules[s.on]) [x, z] = this.search(x, z, s.on === 'peak' ? 1100 : 760, rules[s.on]);
      const o = { ...s, x, z, y: T.surface(x, z) }; if (s.fall !== undefined) { this._fs = this._fs || {}; this._fs[s.fall] = o; return o; }
      const ctx = { anim: this.anim, T, course: c }, g = LAND[s.make](ctx, o); let y = T.heightAt(x, z);
      if (s.make === 'volcano') y = T.heightAt(1900, -2500); if (s.make === 'bridge') { y = 0; g.position.y = 0; } if (g.userData.sea) y = 0; if (s.make === 'torii') y = 0; if (s.make === 'wreck') y = -2; if (s.make === 'dome' || s.make === 'school') y += 0.5;
      g.position.set(x, y, z); if (['school', 'station', 'lodge', 'windmill', 'shrine', 'dome'].includes(s.make)) { const st = c.strips[0]; g.rotation.y = Math.atan2(st.x - x, st.z - z); } if (s.make === 'torii') { const st = c.strips[0]; g.rotation.y = Math.atan2(st.x - x, st.z - z); }
      if (g.userData.drape) y = T.heightAt(x, z); o.y = Math.max(0, y); this.g.add(g); o.obj = g; return o;
    });
  }
  falls() {
    const c = this.course, T = this.T; if (!c.falls) return; const cx = c.fallPath || ((z) => 1500 * Math.sin(z / 2300) + 620 * Math.sin(z / 980 + 1));
    this.fallPts = [];
    const m = this.fallMat = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, uniforms: U, vertexShader: 'varying vec2 vUv; varying vec3 vFv; void main(){ vUv=uv; vec4 v=modelViewMatrix*vec4(position,1.); vFv=v.xyz; gl_Position=projectionMatrix*v; }', fragmentShader: `varying vec2 vUv; varying vec3 vFv; ${ATMO} void main(){ float a=texture2D(uNoise,vec2(vUv.x*1.3,vUv.y*.0032-uTime*.16)).b, b=texture2D(uNoise,vec2(vUv.x*2.7+.3,vUv.y*.0085-uTime*.33)).r; float e=smoothstep(0.,.16,vUv.x)*smoothstep(1.,.84,vUv.x); float k=clamp(a*.6+b*.75,0.,1.); vec3 L=uHor*.5+uZen*.5+uSunC*.33; vec3 c=mix(vec3(.45,.68,.74),vec3(1.05),k)*L; gl_FragColor=vec4(atmo(c,vFv),e*(.55+.45*k)); }` });
    c.falls.forEach(([, z, dir], i) => {
      const x0 = cx(z); let mx = 0; for (let d = 100; d < 1900; d += 25) mx = Math.max(mx, T.heightAt(x0 + dir * d, z)); mx = Math.min(mx, 620);
      let top = 400; for (let d = 100; d < 1900; d += 15) if (T.heightAt(x0 + dir * d, z) > mx * 0.8) { top = d; break; }
      const P = [], UVs = [], I = [], w = 34, st = 14; let k = 0, L = 0, py = null, bot = null;
      for (let d = top + 210; d > 60; d -= st) { const y = T.heightAt(x0 + dir * d, z); for (let j = 0; j <= 4; j++) { const zz = z + (j / 2 - 1) * w * (1 + (top - d) / 2200); const h = Math.max(T.heightAt(x0 + dir * d, zz), Math.min(y, T.heightAt(x0 + dir * d, zz) + 6)); P.push(x0 + dir * d, Math.max(h + 3 - Math.abs(j - 2) * 0.8, 0.3), zz); UVs.push(j / 4, L); if (j < 4 && k) { const a = (k - 1) * 5 + j; I.push(a, a + 1, a + 5, a + 1, a + 6, a + 5); } } L += Math.hypot(st, py === null ? 0 : y - py); py = y; k++; if (y < 0) { bot = d; break; } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UVs, 2)); g.setIndex(I); this.g.add(new THREE.Mesh(g, m));
      bot = bot ?? 100; const bx = x0 + dir * bot; const e = emitter({ n: 70, life: 9, size: 74, rise: 90, drift: [-dir * 60, 12], spread: 36, color: '#f4fafc', area: 34, seed: i + 5 }); e.position.set(bx, 4, z); this.g.add(e); const e2 = emitter({ n: 36, life: 7, size: 46, rise: -40, drift: [-dir * 30, 6], spread: 20, color: '#f4fafc', area: 22, seed: i + 15 }); e2.position.set(x0 + dir * (bot * 0.5 + top * 0.5), T.heightAt(x0 + dir * (bot + top) / 2, z) + 20, z); this.g.add(e2);
      this.fallPts.push([bx, 10, z]); const s = this._fs?.[i]; if (s) { s.x = x0 + dir * (bot * 0.8 + top * 0.2); s.z = z; s.y = T.heightAt(s.x, z); }
    });
  }
  trees() {
    const c = this.course, T = this.T, n = T.noise, CS = 1600, G = 10; this.cells = [];
    const D = new THREE.Object3D(), col = new THREE.Color(), dens = [0.45, 0.8, 1.1][this.opt.quality];
    if (!this.constructor.mat) this.constructor.mat = mat({ lambert: true, vc: true, detail: [0, 0.25, 0.25, 0.25, 0.35, 0], vert: 'float sw=max(position.y-3.,0.)*.012; transformed.x+=sin(uTime*1.3+instanceMatrix[3].x*.05)*sw; transformed.z+=cos(uTime*1.1+instanceMatrix[3].z*.05)*sw;', vHead: 'uniform float uTime;' });
    const M = this.constructor.mat;
    for (const t of c.trees) {
      const mk = (f) => { const k = new Kit(); TREE[t.k](k, f, t.col); return k.geo(); }, near = mk(false), far = mk(true), r = rng(c.seed * 7 + t.k.charCodeAt(0) * 31 + t.k.length), B = {};
      const put = (x, z, s0) => {
        const h = T.heightAt(x, z); if (h < t.lo || h > t.hi) return; const sl = T.slopeAt(x, z, 18)[2]; if (sl > t.sl) return; if (t.n !== undefined && n.fbm(x / 420, z / 420, 3) < t.n - 0.02 + (r() - 0.5) * 0.12) return;
        if (this.nearStrip(x, z, 74)) return; for (const p of c.paddies || []) if (Math.hypot(x - p[0], z - p[1]) < p[2]) return; for (const s of this.spots) if (Math.hypot(x - s.x, z - s.z) < 42) return; for (const q of c.strips) { const u = (x - q.x) * q.dx + (z - q.z) * q.dz, v = -(x - q.x) * q.dz + (z - q.z) * q.dx; if (Math.abs(v) < 150 && Math.abs(u) < q.len / 2 + 600 && Math.abs(u) > q.len / 2) return; if (Math.abs(u) < 170 && Math.abs(v) < 130) return; }
        const key = Math.floor((x + HALF) / CS) + Math.floor((z + HALF) / CS) * G; (B[key] ||= []).push([x, h - 0.4, z, s0 * (0.75 + r() * 0.75), r() * 6.28, 0.45 + 0.55 * T.shadeAt(x, z), 0.86 + r() * 0.28]);
      };
      const N0 = Math.floor(9000 * t.d * dens);
      for (let i = 0; i < N0; i++) put((r() * 2 - 1) * HALF * 0.98, (r() * 2 - 1) * HALF * 0.98, t.k === 'rock' ? 1 + r() * r() * 5 : 1.45);
      for (const s of [...c.strips, ...this.spots]) { const m = Math.floor((s.len ? 520 : 90) * t.d * dens); for (let i = 0; i < m; i++) { const a = r() * 6.28, q = 90 + Math.sqrt(r()) * (s.len ? 1100 : 420); put(s.x + Math.cos(a) * q, s.z + Math.sin(a) * q, 1.1); } }
      for (const key in B) {
        const l = B[key], m = new THREE.InstancedMesh(far, M, l.length); let ym = 0;
        l.forEach((q, i) => { D.position.set(q[0], q[1], q[2]); D.rotation.set(0, q[4], 0); D.scale.setScalar(q[3]); D.updateMatrix(); m.setMatrixAt(i, D.matrix); m.setColorAt(i, col.setScalar(q[5] * q[6])); ym += q[1]; });
        const cx = -HALF + ((key % G) + 0.5) * CS, cz = -HALF + (Math.floor(key / G) + 0.5) * CS; m.boundingSphere = new THREE.Sphere(new V3(cx, ym / l.length, cz), CS * 0.71 + 500); m.receiveShadow = true;
        this.g.add(m); this.cells.push({ m, near, far, cx, cz, small: t.k === 'bush' || t.k === 'rock' });
      }
    }
  }
  strips() {
    this.papi = [];
    for (const s of this.course.strips) {
      const G = new THREE.Group(); G.position.set(s.x, s.h, s.z); G.rotation.y = -s.ang * PI / 180; const L = s.len, col = { grass: '#93a558', dirt: '#b98f62', snow: '#dfe9f3', paved: '#6d6e74' }[s.kind], W = 24;
      const pl = new THREE.PlaneGeometry(W * 2.6, L + 90, 12, 60); pl.rotateX(-PI / 2);
      const m = new THREE.Mesh(pl, mat({ lambert: true, color: col, transparent: true, depthWrite: false, frag: `float ax=abs(vLp.x), az=abs(vLp.z); float n1=texture2D(uNoise,vLp.xz/23.).r, n2=texture2D(uNoise,vLp.xz*vec2(.31,.045)).r, n3=texture2D(uNoise,vLp.xz/3.).g;
        float ed=smoothstep(${(W * 1.25).toFixed(1)},${(W * 0.8).toFixed(1)},ax+(n1-.5)*16.)*smoothstep(${(L / 2 + 42).toFixed(1)},${(L / 2 + 5).toFixed(1)},az+(n1-.5)*30.); float rut=smoothstep(3.2,0.,abs(ax-2.4))*.24; diffuseColor.rgb*=(.72+n1*.35+n2*.25+n3*.1-rut); diffuseColor.a=ed*.94;` }));
      m.material.polygonOffset = true; m.material.polygonOffsetFactor = -3; m.material.polygonOffsetUnits = -6; m.position.y = 0.06; m.receiveShadow = true; m.renderOrder = 1; G.add(m);
      const k = new Kit(), wh = '#f6efdc'; const mk = (x, z, a, b) => k.box('matte', wh, [a, 0.12, b], [x, 0.05, z]);
      for (const e of [-1, 1]) { for (let i = -3; i <= 3; i++) if (i) mk(i * 3.1, e * (L / 2 - 14), 1.3, 17); mk(0, e * (L / 2 + 1), 34, 1); }
      for (let z = -L / 2 + 60; z < L / 2 - 50; z += 60) mk(0, z, 0.8, 22);
      for (let z = -L / 2; z <= L / 2 + 1; z += L / 14) for (const e of [-1, 1]) { k.cyl('paint', '#e08a3c', 0.08, 0.55, 0.9, [e * 21, 0.45, z], [0, 0, 0], 8); k.sph('glow', Math.abs(z) > L / 2 - 5 ? '#7fe08a' : '#ffd98c', 0.22, [e * 21, 1, z], 1, 6); }
      G.add(k.build(false));
      // 格納庫・見張り小屋・吹き流し・ドラム缶・ベンチ
      const h = new Kit(), hx = 66; const hg = new THREE.CylinderGeometry(11, 11, 30, 16, 1, true, -PI / 2, PI); h.add('metal', (x, y, z) => (Math.floor((z + 100) / 1.9) % 2 ? '#9a5f4a' : '#8a5442'), new THREE.CylinderGeometry(11, 11, 30, 16, 16, true, -PI / 2, PI), [hx + 4, 0, 40], [PI / 2, 0, 0].map((q, i) => (i === 0 ? -PI / 2 : q)));
      h.add('wood', '#7c5a40', new THREE.CircleGeometry(10.9, 16, 0, PI), [hx + 4, 0, 26]); h.box('matte', '#2b2a30', [13, 7.4, 0.3], [hx + 4, 3.7, 24.9]); h.box('paint', '#f3e9cf', [9, 1.7, 0.2], [hx + 4, 9, 24.8]);
      h.box('wood', '#93704e', [7, 4.2, 6], [hx - 6, 2.1, -18]); h.box('wood', '#e6dcc2', [6, 3, 5], [hx - 6, 9.6, -18]); for (const a of [-1, 1]) for (const b of [-1, 1]) h.box('wood', '#6b4a35', [0.4, 5, 0.4], [hx - 6 + a * 2.6, 6, -18 + b * 2.1]); h.cyl('matte', '#4f6a7a', 0.2, 5, 2, [hx - 6, 12, -18], [0, PI / 4, 0], 4); for (const b of [-1, 1]) h.box('glow', '#ffe1a0', [5, 1.5, 0.1], [hx - 6, 9.9, -18 + b * 2.52]); h.box('glow', '#ffe1a0', [0.1, 1.5, 4], [hx - 9.03, 9.9, -18]);
      for (let i = 0; i < 5; i++) h.cyl('paint', ['#c8503c', '#3f7d9a', '#c8503c', '#d9a531', '#3f7d9a'][i], 0.6, 0.6, 1.7, [hx - 9 + (i % 3) * 1.4, 0.85, 14 + (i > 2 ? 1.4 : 0)]); h.box('wood', '#a5794f', [0.9, 0.2, 4], [hx - 14, 0.9, -8]); h.box('wood', '#a5794f', [0.15, 0.9, 4], [hx - 13.5, 1.3, -8]);
      h.rod('metal', '#e8e2d2', [-34, 0, -L / 4], [-34, 8, -L / 4], 0.14); h.rod('metal', '#e8e2d2', [hx - 6, 12, -18], [hx - 6, 19, -18], 0.1);
      h.box('metal', '#5f6e57', [2.4, 1.8, 4], [0, 0.9, -L / 2 - 52]); h.tor('metal', '#3c3f45', 0.8, 0.35, [0, 1.8, -L / 2 - 53.2], [0, 0, 0]); G.add(h.build());
      const sock = new Kit(); for (let i = 0; i < 5; i++) sock.cyl('cloth', i % 2 ? '#f6efdc' : '#d5583f', 0.72 - i * 0.1, 0.62 - i * 0.1, 1.05, [0.6 + i * 1.02, 0, 0], [0, 0, PI / 2], 10); const sk = sock.build(); sk.position.set(-34, 7.6, -L / 4); G.add(sk);
      const w = this.course.wind, wa = Math.atan2(-w[1], w[0]); this.anim.push((dt, t) => { sk.rotation.set(0, wa + s.ang * PI / 180 + Math.sin(t * 0.7) * 0.12, -0.35 + Math.sin(t * 2.3) * 0.07); });
      // 進入角を知らせる4つの灯り
      for (const e of [-1, 1]) { const ls = []; for (let i = 0; i < 4; i++) { const q = new THREE.Mesh(new THREE.SphereGeometry(0.75, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff })); q.position.set(e * -(30 + i * 4), 1.2, e * (L / 2 - 60)); G.add(q); ls.push(q); } this.papi.push({ x: s.x - s.dx * e * (L / 2 - 60), z: s.z - s.dz * e * (L / 2 - 60), y: s.h, dx: s.dx * e, dz: s.dz * e, ls }); }
      this.g.add(G); s.group = G;
    }
  }
  docks() {
    this.dk.forEach((d, i) => {
      const k = new Kit(), g = new THREE.Group(); for (let q = 0; q < 6; q++) { k.box('wood', q % 2 ? '#9a7a56' : '#8a6a4c', [3.6, 0.5, 4.2], [15, 0.7, -14 + q * 4.4]); k.cyl('rubber', '#3b3d42', 0.7, 0.7, 3.6, [15, 0.2, -14 + q * 4.4], [0, 0, PI / 2], 8); } k.box('wood', '#a8432f', [4.6, 3.4, 4.6], [21, 2.4, 6]); k.cyl('matte', '#4f6a7a', 0.1, 4.2, 1.8, [21, 5, 6], [0, PI / 4, 0], 4); k.box('glow', '#ffe1a0', [0.1, 1.2, 1.4], [18.66, 2.8, 6]); k.box('wood', '#8a6a4c', [8, 0.6, 8], [21, 0.5, 6]); k.rod('wood', '#6b4a35', [15, 1, -14], [15, 5, -14], 0.12); k.sph('glow', '#ffcf80', 0.4, [15, 5.2, -14], 1, 8);
      for (let q = 0; q < 8; q++) for (const e of [-1, 1]) { k.cyl('paint', q === 0 ? '#5f9a5a' : '#e08a3c', 0.7, 1, 1.5, [e * 26, 0.3, -90 - q * 95], [0, 0, 0], 8); k.sph('glow', '#ffd98c', 0.35, [e * 26, 1.4, -90 - q * 95], 1, 6); }
      g.add(k.build()); g.position.set(d.x, 0, d.z); g.rotation.y = -d.ang * PI / 180; this.g.add(g); this.anim.push((dt, t) => { g.position.y = Math.sin(t * 0.8 + i) * 0.12; });
    });
  }
  // 遊覧航路と風鈴
  route() {
    const T = this.T, c = this.course, N = 480, P = []; let cv = new THREE.CatmullRomCurve3(c.route.map((p) => new V3(p[0], 0, p[1])), true, 'centripetal');
    if (c.valley) cv = new THREE.CatmullRomCurve3(valleyPath(T, c.route), true, 'centripetal'); // 高い峰をさけ、谷ぞいに道をさがす
    this.routeLen = cv.getLength(); const ds = this.routeLen / N, agl = c.route.map((p) => p[2] + (c.valley ? 35 : 0)), wd = c.valley ? 125 : 70;
    for (let i = 0; i < N; i++) { const u = i / N, p = cv.getPointAt(u); let h = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) h = Math.max(h, T.heightAt(p.x + a * wd, p.z + b * wd)); const q = cv.getUtoTmapping(u) * agl.length, k = Math.floor(q); p.y = h + lerp(agl[k % agl.length], agl[(k + 1) % agl.length], q - k); P.push(p); }
    for (let k = 0; k < 3; k++) { for (let i = 0; i < N * 2; i++) { const a = P[i % N], b = P[(i + 1) % N]; b.y = Math.max(b.y, a.y - ds * (c.valley ? 0.07 : 0.055)); } for (let i = N * 2; i > 0; i--) { const a = P[i % N], b = P[(i - 1) % N]; b.y = Math.max(b.y, a.y - ds * (c.valley ? 0.07 : 0.055)); } }
    for (let k = 0; k < 6; k++) { const y = P.map((p, i) => (P[(i + N - 1) % N].y + p.y * 2 + P[(i + 1) % N].y) / 4); y.forEach((v, i) => { P[i].y = v; }); }
    this.path = P; this.bells = []; const step = Math.round(N / Math.round(this.routeLen / 720));
    const mk = () => { const k = new Kit(); k.tor('brass', '#d9b45a', 5.2, 0.28, [0, 0, 0], [PI / 2, 0, 0], 22); k.rod('metal', '#c9b27a', [0, 7, 0], [0, 11, 0], 0.12); k.rod('cloth', '#d5583f', [0, 5, 0], [0, -9, 0], 0.1, 4); k.sph('brass', '#d9b45a', 0.9, [0, -2, 0], 1, 8); return k; };
    const base = mk().build(false), glassG = new THREE.SphereGeometry(6.6, 18, 12, 0, PI * 2, 0, PI * 0.62), pap = new THREE.PlaneGeometry(4.2, 12), H = [0xe9a0a8, 0x8fc4dc, 0xf0c873, 0xa8cf9a, 0xc4a8dc];
    for (let i = 0, j = 0; i < N; i += step, j++) {
      const p = P[i], g = new THREE.Group(); g.position.copy(p).setY(p.y + 8); base.children.forEach((m) => g.add(new THREE.Mesh(m.geometry, m.material))); const gl = new THREE.Mesh(glassG, new THREE.MeshStandardMaterial({ color: H[j % 5], transparent: true, opacity: 0.42, roughness: 0.05, emissive: H[j % 5], emissiveIntensity: 0.55, side: THREE.DoubleSide, depthWrite: false })); g.add(gl);
      const pp = new THREE.Group(), pm = new THREE.Mesh(pap, new THREE.MeshStandardMaterial({ color: 0xf8f0da, side: THREE.DoubleSide, emissive: 0xf8e6c0, emissiveIntensity: 0.3 })); pm.position.y = -6; pp.add(pm); pp.position.y = -8; g.add(pp);
      const nx = P[(i + 3) % N]; g.rotation.y = Math.atan2(nx.x - p.x, nx.z - p.z); this.g.add(g); this.bells.push({ g, gl, pp, p: g.position, i: j, got: false, ring: 0, idx: i });
    }
  }
  resetBells() { for (const b of this.bells) { b.got = false; b.gl.material.emissiveIntensity = 0.55; b.gl.material.opacity = 0.42; } }
  birds() {
    const k = []; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.8, 0, 0, 0.9, 1.1, 0.12, 0.1, 1.1, 0.12, 0.1, 0, 0, 0.5, 2.7, 0, 0.7, 0, 0, -0.8, -1.1, 0.12, 0.1, 0, 0, 0.9, -1.1, 0.12, 0.1, -2.7, 0, 0.7, 0, 0, 0.5], 3)); g.computeVertexNormals();
    const m = mat({ lambert: true, color: this.course.id === 'satoyama' || this.course.id === 'kyokoku' ? '#4a4038' : '#e9edf0', vHead: 'uniform float uTime;', vert: 'float fl=sin(uTime*7.+instanceMatrix[3].x*.7+instanceMatrix[3].z*.3); transformed.y+=abs(position.x)*fl*.36;' });
    const n = 78; this.bird = new THREE.InstancedMesh(g, m, n); this.bird.frustumCulled = false; this.g.add(this.bird); const P = this.path, r = rng(4);
    this.flocks = [...Array(6)].map((_, i) => { const p = P[(i * 83 + 20) % P.length]; return { x: p.x + 90, y: p.y + 14, z: p.z, R: 80 + r() * 120, w: (0.07 + r() * 0.05) * (i % 2 ? 1 : -1), a: r() * 6 }; });
    const D = new THREE.Object3D(); D.rotation.order = 'YXZ'; this.anim.push((dt, t) => { for (let i = 0; i < n; i++) { const f = this.flocks[i % 6], j = Math.floor(i / 6), side = j % 2 ? 1 : -1, rk = Math.ceil(j / 2), a = f.a + t * f.w - Math.sign(f.w) * rk * 0.055, R = f.R + side * rk * 4.5; D.position.set(f.x + Math.cos(a) * R, f.y + Math.sin(t * 0.5 + i) * 1.6 + Math.sin(a * 2) * 8, f.z + Math.sin(a) * R); D.rotation.set(0, -a + (f.w > 0 ? PI : 0), 0); D.scale.setScalar(1.25); D.updateMatrix(); this.bird.setMatrixAt(i, D.matrix); } this.bird.instanceMatrix.needsUpdate = true; });
  }
  thermals() { // 上昇気流:光る綿毛が立ちのぼる所
    const c = this.course, T = this.T, r = rng(c.seed * 13), s = c.strips[0]; this.th = [];
    const add = (x, z, R, w) => { const h = T.surface(x, z); this.th.push({ x, z, r: R, w, h, top: h + 1100 }); const e = emitter({ n: 46, life: 26, size: 2.6, rise: 620, drift: [c.wind[0] * 9, c.wind[1] * 9], spread: R * 0.32, color: '#fff2cf', kind: 1, area: R * 0.5, seed: this.th.length }); e.position.set(x, h + 20, z); this.g.add(e); };
    add(s.x + s.dx * 900 + s.dz * 420, s.z + s.dz * 900 - s.dx * 420, 230, 4.6); add(s.x - s.dx * 300 - s.dz * 900, s.z - s.dz * 300 + s.dx * 900, 240, 4.2);
    for (let i = 0, q = 0; i < 300 && q < 13; i++) { const x = (r() - 0.5) * 13000, z = (r() - 0.5) * 13000; if (T.heightAt(x, z) < 8 || this.th.some((t) => Math.hypot(t.x - x, t.z - z) < 1500)) continue; add(x, z, 190 + r() * 130, 3.2 + r() * 2.4); q++; }
  }
  paddies() {
    const T = this.T, r = rng(8), k = new Kit(); const W = new THREE.MeshStandardMaterial({ color: 0x5f7a80, roughness: 0.08, metalness: 0.1, envMapIntensity: 1.7 }), g = [];
    for (const [cx, cz, R] of this.course.paddies) for (let a = -R; a < R; a += 46) for (let b = -R; b < R; b += 31) { if (Math.hypot(a, b) > R - 20 || this.nearStrip(cx + a, cz + b, 70)) continue; const y = T.heightAt(cx + a, cz + b); if (T.slopeAt(cx + a, cz + b, 20)[2] > 0.02 || this.spots.some((s) => Math.hypot(s.x - cx - a, s.z - cz - b) < 60)) continue; const f = r(); k.box('matte', '#8d8250', [46, 0.5, 31], [cx + a, y + 0.02, cz + b]); if (f < 0.55) g.push([cx + a, y + 0.42, cz + b]); else k.box('matte', ['#8fb056', '#a7bf5e', '#c4b45c'][(f * 90 | 0) % 3], [43, 1, 28], [cx + a, y + 0.35, cz + b]); if (f < 0.35) for (let q = 0; q < 6; q++) k.box('matte', '#7fae4f', [40, 0.5, 0.5], [cx + a, y + 0.6, cz + b - 11 + q * 4.4]); }
    this.g.add(k.build(false)); const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(43, 28).rotateX(-PI / 2), W, g.length), D = new THREE.Matrix4(); g.forEach((p, i) => m.setMatrixAt(i, D.makeTranslation(...p))); m.computeBoundingSphere(); this.g.add(m);
    for (let i = 0; i < 16; i++) { const [cx, cz, R] = this.course.paddies[i % 2], a = i * 0.8, x = cx + Math.cos(a) * (R + 45 + (i % 3) * 26), z = cz + Math.sin(a) * (R + 45); if (this.nearStrip(x, z, 90) || T.heightAt(x, z) < 4 || T.slopeAt(x, z)[2] > 0.3) continue; this.g.add(house(null, x, T.heightAt(x, z), z, a, 11, 5, 14, '#d9cbb0', i % 3 ? '#565b63' : '#8a7348')); }
  }
  train() {
    const T = this.T, st = this.spots.find((s) => s.id === 'station'), y0 = st.y; const pts = [[st.x, st.z + 12], [st.x - 700, st.z + 160], [-1700, 1050], [-2100, 300], [-1700, -500], [-1100, -1300], [-1000, -2400], [-200, -3300], [1200, -2550], [2250, -1500], [2650, -200], [2300, 1100], [1300, 1900], [st.x + 600, st.z + 60]];
    const cv = new THREE.CatmullRomCurve3(pts.map((p) => new V3(p[0], 0, p[1])), true, 'centripetal'), N = 420, P = [...Array(N)].map((_, i) => { const p = cv.getPointAt(i / N); p.y = Math.max(6, T.heightAt(p.x, p.z) + 1.6); return p; });
    for (let k = 0; k < 260; k++) { const y = P.map((p, i) => (P[(i + N - 1) % N].y + P[(i + 1) % N].y) / 2); y.forEach((v, i) => { P[i].y = Math.max(v, 5); }); }
    const V = [], C = [], k = new Kit(); for (let i = 0; i <= N; i++) { const p = P[i % N], q = P[(i + 1) % N], dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz), nx = -dz / l, nz = dx / l; for (const w of [-5, -2.4, 2.4, 5]) { V.push(p.x + nx * w, p.y - (Math.abs(w) > 3 ? 4 : 0), p.z + nz * w); } const h = T.heightAt(p.x, p.z); if (i < N && i % 3 === 0 && p.y - h > 6) k.box('matte', '#8b8276', [3, p.y - h + 8, 3], [p.x, (p.y + h) / 2 - 5, p.z], [0, Math.atan2(dx, dz), 0]); if (i < N) for (const w of [-0.9, 0.9]) k.box('metal', '#9a9490', [0.22, 0.25, l + 0.4], [(p.x + q.x) / 2 + nx * w, (p.y + q.y) / 2 + 0.25, (p.z + q.z) / 2 + nz * w], [-Math.atan2(q.y - p.y, l), Math.atan2(dx, dz), 0]); }
    const I = []; for (let i = 0; i < N; i++) for (let j = 0; j < 3; j++) { const a = i * 4 + j; I.push(a, a + 1, a + 4, a + 1, a + 5, a + 4); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setIndex(I); g.computeVertexNormals(); const b = new THREE.Mesh(g, mat({ lambert: true, color: '#8f8270', detail: [1, 0.4, 0.4, 0.4, 0.5, 0] })); b.receiveShadow = true; this.g.add(b, k.build(false));
    const cars = [0, 1, 2, 3].map((i) => { const q = new Kit(); if (!i) { q.cyl('metal', '#2f3136', 1.25, 1.25, 7, [0, 2.6, 1.6], [PI / 2, 0, 0], 12); q.box('metal', '#2f3136', [3, 3.6, 3.2], [0, 3.2, -3]); q.box('metal', '#26272b', [3.3, 0.3, 3.8], [0, 5.1, -3]); q.cyl('metal', '#2f3136', 0.5, 0.35, 1.7, [0, 4.5, 4]); q.sph('brass', '#c9a24a', 0.5, [0, 4, 2]); q.box('paint', '#a8432f', [2.7, 0.8, 0.4], [0, 1, 5.4]); q.sph('glow', '#ffe9b0', 0.35, [0, 3.6, 5.2], 1, 8); for (let j = 0; j < 4; j++) for (const s of [-1, 1]) q.cyl('metal', '#7a2f26', 0.8, 0.8, 0.3, [s * 1.2, 0.8, 3.6 - j * 2], [0, 0, PI / 2], 10); } else { q.box('paint', (x, y) => (y > 2.2 && y < 3.2 ? '#eadfc2' : '#7a3a30'), [3, 1.6, 10], [0, 1.6, 0]); q.box('paint', '#eadfc2', [3, 1.5, 10], [0, 3.1, 0]); q.box('matte', '#4a4f58', [3.4, 0.5, 10.4], [0, 4.1, 0]); for (let j = 0; j < 5; j++) for (const s of [-1, 1]) q.box('glow', '#ffd890', [0.08, 0.9, 1.2], [s * 1.52, 3.1, -4 + j * 2]); } const o = q.build(); this.g.add(o); return o; });
    const sm = emitter({ n: 46, life: 7, size: 9, rise: 26, drift: [0, -70], spread: 2.4, color: '#e6e2de' }); sm.position.set(0, 5.6, 4); cars[0].add(sm); this.trainPos = cars[0].position;
    let d = 0; const at = (u) => { const x = ((u % N) + N) % N, i = Math.floor(x), f = x - i; return P[i].clone().lerp(P[(i + 1) % N], f); }, ds = cv.getLength() / N; let wait = 0;
    this.anim.push((dt) => { const near = Math.min(d % N, N - d % N) * ds; if (wait > 0) wait -= dt; else { d += dt * Math.max(1.2, Math.min(17, near * 0.12)) / ds; if (d % N < 0.02 && d > 1) { d += 0.03; wait = 14; } } cars.forEach((c, i) => { const p = at(d - i * 11 / ds), q = at(d - i * 11 / ds + 0.3); c.position.copy(p); c.position.y += 0.3; c.lookAt(q.x, q.y + 0.3, q.z); }); });
  }
  icebergs() { const r = rng(12), T = this.T; for (let i = 0, n = 0; i < 400 && n < this.course.icebergs; i++) { const x = (r() - 0.5) * 11000, z = (r() - 0.5) * 11000; if (T.heightAt(x, z) > -10 || this.dk.some((d) => Math.hypot(d.x - x, d.z - z) < 800) || this.spots.some((d) => Math.hypot(d.x - x, d.z - z) < 260)) continue; n++; const k = new Kit(), s = 14 + r() * r() * 70; for (let j = 0; j < 4; j++) k.add('smooth', ['#dff0f8', '#c3e2f0', '#eef8fc', '#a5d2e6'][j], new THREE.DodecahedronGeometry(s * (0.5 + r() * 0.5), 0), [(r() - 0.5) * s * 1.7, s * (r() * 0.35 - 0.1), (r() - 0.5) * s * 1.7], [r() * 3, r() * 3, 0], [1.2, 0.7 + r() * 0.7, 1.1]); const g = k.build(false); g.position.set(x, 0, z); this.g.add(g); this.anim.push((dt, t) => { g.rotation.z = Math.sin(t * 0.3 + n) * 0.015; }); } }
  boats() { const r = rng(6), T = this.T; for (let i = 0, n = 0; i < 200 && n < 16; i++) { const x = (r() - 0.5) * 11000, z = (r() - 0.5) * 11000; if (T.heightAt(x, z) > -8) continue; n++; const k = new Kit(); if (n % 2) boat(k, ['#f4ead2', '#e8a27a', '#a8c8d6'][n % 3]); else fisher(k); const g = k.build(); g.position.set(x, 0, z); const a = r() * 6; g.rotation.y = a; this.g.add(g); this.anim.push((dt, t) => { g.rotation.z = Math.sin(t * 0.8 + n) * 0.06; }); } }
  update(dt, cam, craft) {
    this.t += dt; const p = cam.position;
    for (const c of this.cells) { const d = Math.max(0, Math.hypot(c.cx - p.x, c.cz - p.z) - 800); c.m.visible = d < (c.small ? 1500 : [3000, 4600, 6500][this.opt.quality]); const nr = d < [250, 700, 1200][this.opt.quality]; c.m.geometry = nr ? c.near : c.far; c.m.castShadow = nr && d < 400; }
    for (const f of this.anim) f(dt, this.t);
    for (const b of this.bells) { const d = b.p.distanceTo(p); b.g.visible = d < 4200; if (d > 4200) continue; b.ring = damp(b.ring, 0, 0.6, dt); const s = Math.sin(this.t * 1.6 + b.i) * 0.08 + Math.sin(this.t * 9) * b.ring * 0.5; b.g.rotation.z = s; b.pp.rotation.x = Math.sin(this.t * 1.9 + b.i) * 0.22 + b.ring * Math.sin(this.t * 11) * 0.8; b.g.scale.setScalar(1 + clamp(d / 4200) * 1.1); }
    for (const q of this.papi) { const dx = craft.x - q.x, dz = craft.z - q.z, al = -(dx * q.dx + dz * q.dz), an = Math.atan2(craft.y - q.y, Math.max(20, al)) * 57.3; q.ls.forEach((l, i) => { l.material.color.setRGB(...(an > [5.2, 4.4, 3.4, 2.6][3 - i] ? [2.6, 2.5, 2.2] : [2.6, 0.25, 0.12])); l.scale.setScalar(1 + clamp(Math.hypot(dx, dz) / 2500) * 2.6); }); }
  }
  // 地形のまわりの環境音の手がかり
  dispose() { this.scene.remove(this.g); this.g.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
}
