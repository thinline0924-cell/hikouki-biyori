// 機体:性能の数字と、外から見た模型。前は -Z、上は +Y、右は +X(単位 m)
import * as THREE from 'three';
import { Kit, mat, MAT, U } from './render.js';
import { balloonEnv } from './scenery.js';
const PI = Math.PI;

export const LIVERY = [
  { id: 'std', name: 'もとの色', need: 0 },
  { id: 'sora', name: '夏空', need: 6, c: ['#f4efe2', '#3f86ad', '#24405a'] },
  { id: 'kaki', name: '渋柿', need: 12, c: ['#e07a3c', '#f6e6c6', '#5a3326'] },
  { id: 'waka', name: '若草', need: 20, c: ['#9dbb62', '#f5efd6', '#3f5a35'] },
  { id: 'fuji', name: '藤棚', need: 30, c: ['#b9a3d6', '#f6f0ea', '#4d3f70'] },
  { id: 'kuro', name: '黒猫', need: 42, c: ['#34343c', '#e8b84a', '#1f1f25'] },
  { id: 'kin', name: '金平糖', need: 58, c: ['#f7c9d0', '#a8dbe4', '#7a5c86'] },
];
// 基本の飛行特性(機体ごとに上書き)
const base = { cl0: 0.28, cla: 4.9, as: 0.27, clf: 0.65, cdf: 0.05, A: 9, E: 0.3, Dq: 3.3, Ai: 3.7, Dp: 4.2, Lb: 2.7, Nb: 4.2, Dr: 1.7, Ru: 1.5, Ad: 0.22, rx: 1.5, ry: 2.1, rz: 1.6, climb: 4 };

export const CRAFTS = [
  { ...base, id: 'hibari', name: 'ひばり', kind: 'プロペラ機', col: ['#f3ead3', '#c8503c', '#3a3f5c'], len: '1950年代の4人のり高翼機', hard: 2,
    desc: 'はじめの一機。素直で、こわがりで、あたたかい。始動の手順もこれで覚えよう。',
    m: 1020, S: 16.4, span: 11, cd0: 0.031, k: 0.056, vs: 21, vref: 44, cruise: 48, a0: 0.045, sit: 1.42, eye: [0, 0.62, -0.35], trim0: 0.05, flapManual: true, climb: 4.2,
    eng: { n: 1, kw: 142, stat: 3300, idle: 720, max: 2700, mill: 26, cap: 82, gravity: true, carb: true, cyl: 4, blades: 2, pipe: 118, body: 640 },
    gear: [{ p: [-1.25, -1.4, 0.24], k: 'wheel', brake: 1 }, { p: [1.25, -1.4, 0.24], k: 'wheel', brake: 1 }, { p: [0, -1.4, -1.75], k: 'wheel', steer: 0.55 }], hull: [[0, -0.6, -3], [-5.4, 1, 0], [5.4, 1, 0], [0, 0.2, 5]] },
  { ...base, id: 'tonbo', name: 'とんぼ', kind: '複葉機', col: ['#e0a63a', '#a8432f', '#5a3a2a'], len: '1930年代の星型7気筒・布張り複葉機', hard: 4, defaults: { rad: 1 },
    desc: '屋根のない操縦席に、風と油のにおい。電気はなし。はずみ車を回して、火を入れる。',
    m: 920, S: 26, span: 9.2, cd0: 0.052, k: 0.075, vs: 17, vref: 36, cruise: 38, a0: 0.05, sit: 1.55, pitch0: 0.17, eye: [0, 0.78, 0.75], noElec: true, flapManual: true, climb: 4.5, Ai: 5.2, tq: 0.06, clf: 0, open: true,
    eng: { n: 1, kw: 165, stat: 3400, idle: 560, max: 2100, mill: 26, cap: 95, gravity: true, carb: true, inertia: true, radial: true, cyl: 7, blades: 2, pipe: 82, body: 470 },
    gear: [{ p: [-0.95, -1.62, -1.15], k: 'wheel', brake: 1 }, { p: [0.95, -1.62, -1.15], k: 'wheel', brake: 1 }, { p: [0, -0.62, 4.1], k: 'skid', steer: 0.6 }], hull: [[0, -0.8, -2.9], [-4.4, -0.55, -0.4], [4.4, -0.55, -0.4]] },
  { ...base, id: 'kamome', name: 'かもめ', kind: 'グライダー', col: ['#f6f3ea', '#d9694a', '#6fa6c2'], len: '木と布の、細長いつばさの滑空機', hard: 3,
    desc: 'エンジンはない。ウインチで空へ引かれ、あとは風だけ。上昇気流をさがして、くるくる回ろう。',
    m: 390, S: 15.2, span: 16, cd0: 0.0125, k: 0.0165, vs: 16, vref: 27, cruise: 25, a0: 0.055, sit: 0.72, eye: [0, 0.42, -1.05], glider: true, flapManual: true, climb: 2, cl0: 0.38, cla: 5.5, Ai: 3.1, Dp: 4.4, Ad: 0.5, Ru: 1.7, clf: 0, spL: 0.35, spD: 0.075, ry: 2.4, rz: 2.8,
    gear: [{ p: [0, -0.72, -0.15], k: 'wheel', brake: 1 }, { p: [0, -0.66, -1.5], k: 'skid' }, { p: [0, -0.35, 3.8], k: 'skid', steer: 0.4 }, { p: [-1.6, -0.62, 0], k: 'skid' }, { p: [1.6, -0.62, 0], k: 'skid' }], hull: [[0, -0.5, -2.4], [-7.8, 0.5, 0], [7.8, 0.5, 0]] },
  { ...base, id: 'umineko', name: 'うみねこ', kind: '水上飛行機', col: ['#f4d06a', '#2f6f8f', '#2b3a4a'], len: '星型9気筒の、頑丈なフロート機', hard: 4,
    desc: '湖でも海でも、水があれば飛行場。水かじ、プロペラピッチ、カウルの開き。仕事の多い働きもの。',
    m: 2150, S: 24.5, span: 14.6, cd0: 0.043, k: 0.055, vs: 23, vref: 46, cruise: 50, a0: 0.045, sit: 2.0, eye: [0, 0.72, -1.0], trim0: 0.05, climb: 4.5, Ai: 3.8, rx: 2.1, ry: 2.6, rz: 2.2, water: true, clf: 0.8,
    eng: { n: 1, kw: 380, stat: 8600, idle: 580, max: 2300, mill: 22, cap: 170, cs: true, radial: true, carb: true, cyl: 9, blades: 3, pipe: 74, body: 430 },
    gear: [{ p: [-1.45, -2.15, -2.5], k: 'float' }, { p: [1.45, -2.15, -2.5], k: 'float' }, { p: [-1.45, -2.05, 1.7], k: 'float', steer: 1 }, { p: [1.45, -2.05, 1.7], k: 'float', steer: 1 }], hull: [[0, -0.5, -4], [-7.2, 1.2, -0.6], [7.2, 1.2, -0.6], [0, 0.4, 5.6]] },
  { ...base, id: 'hakucho', name: 'はくちょう', kind: '双発旅客機', col: ['#e9ebea', '#a83f35', '#2d3a55'], len: '銀色の胴体、星型エンジン2つの小型旅客機', hard: 5,
    desc: 'レバー六本、引きこみ脚、二つの心臓。左右の回転をそろえると、うなりが消えて静かに歌いだす。',
    m: 3950, S: 32.5, span: 16.4, cd0: 0.025, k: 0.047, vs: 30, vref: 64, cruise: 72, a0: 0.03, sit: 1.9, eye: [0, 0.62, -2.75], trim0: 0.05, retract: true, climb: 5, A: 8, Ai: 2.7, Dp: 3.8, rx: 2.8, ry: 3.4, rz: 3.2, clf: 0.85, cdf: 0.07, engX: 2.6, pumpRun: true,
    eng: { n: 2, kw: 335, stat: 6900, idle: 600, max: 2300, mill: 17, cap: 300, cs: true, radial: true, carb: true, cyl: 9, blades: 3, pipe: 78, body: 460 },
    gear: [{ p: [-2.6, -1.95, 0.55], k: 'wheel', brake: 1 }, { p: [2.6, -1.95, 0.55], k: 'wheel', brake: 1 }, { p: [0, -1.95, -4], k: 'wheel', steer: 0.5 }], hull: [[0, -0.95, -4.5], [-8, 0.6, 0.6], [8, 0.6, 0.6], [0, -0.75, 1], [0, 0, 7]] },
  { ...base, id: 'tsubame', name: 'つばめ', kind: 'ジェット機', col: ['#dfe5e6', '#e08a3c', '#2f4a63'], len: '初期の双発ジェット練習機', hard: 4,
    desc: '高く澄んだタービンの音。レバーへの返事はゆっくり、でも一度走りだすと、景色が川のように流れる。',
    m: 3300, S: 19.5, span: 10.8, cd0: 0.02, k: 0.062, cl0: 0.1, vs: 37, vref: 88, cruise: 118, a0: 0.02, sit: 1.45, eye: [0, 0.62, -2.05], trim0: 0.02, retract: true, climb: 11, A: 10, Ai: 4.2, Dp: 3.2, Nb: 5, rx: 2.2, ry: 2.8, rz: 2.0, clf: 0.8, cdf: 0.08, spD: 0.09, canopy: true,
    eng: { n: 2, jet: true, stat: 7600, idle: 52, max: 100, cap: 420 }, engX: 0.7,
    gear: [{ p: [-1.7, -1.5, 0.75], k: 'wheel', brake: 1 }, { p: [1.7, -1.5, 0.75], k: 'wheel', brake: 1 }, { p: [0, -1.5, -3.2], k: 'wheel', steer: 0.5 }], hull: [[0, -0.6, -4.2], [-5.2, -0.2, 1], [5.2, -0.2, 1], [0, -0.55, 3]] },
  { ...base, id: 'tanpopo', name: 'たんぽぽ', kind: '熱気球', col: ['#e2a93c', '#f6ecd2', '#c8503c'], len: '籐かごと、二連バーナーの熱気球', hard: 3, defaults: { rad: 1 },
    desc: '行き先は、風まかせ。種火をつけ、栓をひらき、ゴウと一吹き。返事は、十秒おくれてやってくる。',
    m: 640, vol: 2300, vs: 1, vref: 10, cruise: 6, sit: 0.02, eye: [0, 1.62, 0.25], balloon: true, noElec: true, gear: [], hull: [] },
];

const W2 = (p, x) => ({ ...p, x });
// 動く部分(エルロンなど)を、ちょうつがいの位置に取りつける
function hinge(root, kit, x, y, z, ry = 0) { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; g.add(kit.build()); root.add(g); return g; }
const discMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U, uA: { value: 0 }, uS: { value: 0 } }, vertexShader: 'varying vec2 p; void main(){ p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 p; uniform float uA,uS; uniform vec3 uHor,uSunC; void main(){ float r=length(p); float a=atan(p.y,p.x); float b=.55+.45*pow(abs(cos(a*1.+uS)),6.); float tip=smoothstep(.93,.96,r)*smoothstep(1.,.985,r); vec3 c=(uHor*.35+uSunC*.12)*(.35+b*.5); c=mix(c,vec3(1.,.72,.2)*(uHor+uSunC*.4),tip); gl_FragColor=vec4(c,uA*(.2*b+tip*.3)*smoothstep(1.,.99,r)*smoothstep(.08,.2,r)); }' });
function propeller(R, blades, col, wood) {
  const g = new THREE.Group(), k = new Kit(); for (let i = 0; i < blades; i++) { const a = i / blades * PI * 2; const b = new THREE.BufferGeometry(), w = R * 0.085; const V = [], pr = [[0.08, 0.5, 0.5], [0.3, 1.1, 0.62], [0.62, 1.1, 0.4], [0.9, 0.8, 0.26], [1, 0.3, 0.2]]; const I = []; pr.forEach(([r, c, t], j) => { V.push(-w * c * Math.cos(t), r * R, w * c * Math.sin(t), w * c * Math.cos(t), r * R, -w * c * Math.sin(t)); if (j) { const q = (j - 1) * 2; I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }); b.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); b.setIndex(I); b.computeVertexNormals(); k.add(wood ? 'wood' : 'metal', (x, y, z) => (Math.hypot(x, y) > R * 0.86 ? '#e8b84a' : wood ? '#8a5a36' : '#3b3d44'), b, [0, 0, 0], [0, 0, a]); }
  const bl = k.build(); g.add(bl); k.lathe('gloss', col, [[0, -0.42], [0.1, -0.36], [0.19, -0.18], [0.23, 0.08]], [0, 0, 0], [PI / 2, 0, 0], 14); g.add(k.build());
  const d = new THREE.Mesh(new THREE.CircleGeometry(1, 40), discMat()); d.scale.setScalar(R); d.renderOrder = 6; const root = new THREE.Group(); root.add(g, d); return { root, bl, g, d };
}
const wheel = (k, x, y, z, R, w = 0.16) => { k.tor('rubber', '#2f2f33', R * 0.72, R * 0.29, [x, y, z], [0, PI / 2, 0], 16, 8); k.cyl('metal', '#c9ccd0', R * 0.55, R * 0.55, w, [x, y, z], [0, 0, PI / 2], 12); };
const radial = (k, n, R, z) => { for (let i = 0; i < n; i++) { const a = i / n * PI * 2 + 0.1, c = Math.cos(a), s = Math.sin(a); for (let j = 0; j < 5; j++) k.cyl('metal', '#5a5c62', 0.115, 0.115, 0.018, [c * (R * 0.55 + j * 0.045), s * (R * 0.55 + j * 0.045), z], [0, 0, a - PI / 2], 9); k.cyl('metal', '#8a8d92', 0.075, 0.095, R * 0.42, [c * R * 0.62, s * R * 0.62, z], [0, 0, a - PI / 2], 9); k.rod('metal', '#b9bcc0', [c * R * 0.3, s * R * 0.3, z - 0.12], [c * R * 0.84, s * R * 0.84, z - 0.09], 0.012, 4); } k.cyl('metal', '#6f7680', R * 0.36, R * 0.42, 0.34, [0, 0, z - 0.08], [PI / 2, 0, 0], 16); k.tor('brass', '#9c7a4a', R * 0.9, 0.035, [0, 0, z + 0.13], [0, 0, 0], 24, 5); };
const pilotFig = (k, x, y, z, hat = '#7a4a34') => { k.loft('leather', '#8a5a3a', [[-0.14, 0, 0.36, 0.5, 2.4], [0.16, 0, 0.4, 0.56, 2.4]], 10, [x, y - 0.42, z]); k.sph('smooth', '#e8b893', 0.125, [x, y, z], 1, 10); k.add('leather', hat, new THREE.SphereGeometry(0.14, 12, 8, 0, PI * 2, 0, PI * 0.56), [x, y + 0.015, z + 0.012]); k.tor('brass', '#c9a24a', 0.045, 0.014, [x - 0.05, y + 0.05, z - 0.125], [0, 0, 0], 10, 5); k.tor('brass', '#c9a24a', 0.045, 0.014, [x + 0.05, y + 0.05, z - 0.125], [0, 0, 0], 10, 5); k.tor('cloth', '#f0e6cc', 0.1, 0.045, [x, y - 0.15, z], [PI / 2, 0, 0], 12, 6); };

// 翼の左右をまとめて作る。戻り値は動翼
function wings(P, o) {
  const { y, z, c0, c1, sp, dh = 0, sw = 0, t = 0.2, col, tip, x0 = 0.5, noFlap, ail = [0.52, 0.94], cf = 0.24 } = o, r = { ail: [], flap: [] };
  for (const s of [-1, 1]) {
    const at = (u) => ({ x: x0 + (sp / 2 - x0) * u, y: y + dh * u, z: z + sw * u, c: c0 + (c1 - c0) * u }), a = at(0), b = at(1), k = P.wing; const cl = (x) => (tip && Math.abs(x) > sp / 2 * 0.86 ? tip : col);
    const seg = [[0, ail[0]], [ail[0], ail[1]], [ail[1], 1]]; seg.forEach(([u, v], i) => { const p = at(u), q = at(v), f = i === 2 ? 1 : 1 - cf; k.wing('paint', cl, s * p.x, s * q.x, p.z, q.z, p.c * f, q.c * f, p.y, q.y, t, false, 3); });
    k.wing('paint', tip || col, s * b.x, s * (b.x + 0.22), b.z, b.z + b.c * 0.22, b.c, b.c * 0.55, b.y, b.y + 0.02, t * 0.7);
    seg.slice(0, 2).forEach(([u, v], i) => { const p = at(u + 0.01), q = at(v - 0.01), kk = new Kit(), hz = p.z + p.c * (1 - cf), hz2 = q.z + q.c * (1 - cf); kk.wing('paint', cl, s * p.x, s * q.x, 0, hz2 - hz, p.c * cf, q.c * cf, 0, q.y - p.y, t * 0.62, true); const g = hinge(P.root, kk, 0, p.y, hz); P.wingParts.push(g); if (i === 0 && !noFlap) r.flap.push(g); else if (i === 1) r.ail.push(g); });
  }
  return r;
}
function tailUnit(P, o) { // 尾翼
  const { y, z, sp, c, h, hc, col, acc, fy = y + 0.1, tt } = o, k = P.tail; for (const s of [-1, 1]) k.wing('paint', col, 0, s * sp / 2, z, z + c * 0.25, c * 0.62, c * 0.42, tt ?? y, tt ?? y, 0.09);
  const e = new Kit(); for (const s of [-1, 1]) e.wing('paint', col, s * 0.12, s * sp / 2, 0, c * 0.05, c * 0.42, c * 0.32, 0, 0, 0.06, true); P.elev = hinge(P.root, e, 0, tt ?? y, z + c * 0.62);
  const fin = (kk, x0, x1, z0, z1, c0, c1, t, w) => { const q = new Kit(); q.wing('paint', acc, x0, x1, z0, z1, c0, c1, 0, 0, t, w); const g = q.build(); g.rotation.z = PI / 2; return g; };
  const f = fin(k, 0, h, 0, hc * 0.45, hc * 0.68, hc * 0.38, 0.1); f.position.set(0, fy, z - hc * 0.05); P.root.add(f); const g = new THREE.Group(), r = fin(k, 0, h * 0.98, 0, hc * 0.14, hc * 0.42, hc * 0.36, 0.07, true); g.add(r); g.position.set(0, fy, z + hc * 0.63); P.root.add(g); P.rud = g;
}
const mk = () => { const P = { root: new THREE.Group(), hull: new Kit(), nose: new Kit(), wing: new Kit(), tail: new Kit(), gearK: new Kit(), props: [], ail: [], flap: [], wingParts: [], legs: [], lights: [] }; return P; };
const lamp = (P, c, x, y, z, kind) => { const m = new THREE.Mesh(new THREE.SphereGeometry(kind === 'ldg' ? 0.1 : 0.055, 8, 6), new THREE.MeshBasicMaterial({ color: c })); m.position.set(x, y, z); P.root.add(m); const base = new THREE.Color(c); P.lights.push({ m, base, kind }); };
function finish(P, eyeHide) {
  P.hullG = P.hull.build(); P.noseG = P.nose.build(); P.root.add(P.hullG, P.noseG, P.wing.build(), P.tail.build(), P.gearG = P.gearK.build()); P.root.traverse((o) => { o.frustumCulled = o.isMesh ? o.frustumCulled : true; }); return P;
}

const MODELS = {
  hibari(c) {
    const P = mk(), [A, B, C] = c, strip = (x, y, z, v = 1) => (Math.abs(v) < 0.1 ? B : v < -0.7 ? C : A);
    P.hull.loft('paint', strip, [[-1.75, 0, 1.12, 1.12, 3.4], [-1.05, 0.06, 1.24, 1.3, 3.6], [-0.7, 0.2, 1.26, 1.62, 3.8], [0.9, 0.2, 1.2, 1.56, 3.6], [2, 0.18, 0.86, 1.02, 3], [4.2, 0.24, 0.42, 0.6, 2.6], [5.35, 0.28, 0.12, 0.44, 2.2]], 20);
    const gl = '#39505c'; for (const s of [-1, 1]) { P.hull.box('gloss', gl, [0.03, 0.44, 0.78], [s * 0.625, 0.66, -0.28]); P.hull.box('gloss', gl, [0.03, 0.4, 0.62], [s * 0.6, 0.64, 0.5]); P.hull.box('chrome', '#d8d4c8', [0.03, 0.03, 0.16], [s * 0.66, 0.2, 0.05]); } P.hull.add('gloss', gl, new THREE.PlaneGeometry(1.1, 0.74), [0, 0.7, -1.06], [-0.72, 0, 0]);
    P.nose.loft('paint', (x, y, z, v) => (z < -2.86 ? B : strip(x, y, z, v)), [[-3.0, -0.08, 0.74, 0.66, 2.6], [-2.8, -0.06, 0.98, 0.86, 3], [-1.75, 0, 1.12, 1.12, 3.4]], 20); for (const s of [-1, 1]) P.nose.cyl('rubber', '#26262a', 0.13, 0.13, 0.03, [s * 0.22, -0.02, -3.0], [PI / 2, 0, 0], 12); P.nose.cyl('metal', '#7a6a5c', 0.05, 0.05, 0.4, [0.3, -0.62, -2.3], [0.6, 0, 0]);
    const w = wings(P, { y: 1.06, z: -0.85, c0: 1.65, c1: 1.2, sp: 11, dh: 0.2, t: 0.24, col: A, tip: B, x0: 0 }); P.ail = w.ail; P.flap = w.flap;
    for (const s of [-1, 1]) { P.wing.rod('paint', A, [s * 0.6, -0.42, -0.25], [s * 2.9, 1.06, -0.3], 0.045, 8); P.wing.rod('metal', '#b9bcc0', [s * 1.8, 0.33, -0.28], [s * 1.9, 1.06, -0.3], 0.02, 5); }
    tailUnit(P, { y: 0.32, z: 4.1, sp: 3.5, c: 1.15, h: 1.35, hc: 1.25, col: A, acc: B });
    for (const s of [-1, 1]) { P.gearK.rod('metal', '#c9ccd0', [s * 0.45, -0.55, 0.3], [s * 1.25, -1.15, 0.35], 0.05, 6); wheel(P.gearK, s * 1.3, -1.16, 0.35, 0.26); P.gearK.loft('paint', B, [[-0.4, 0, 0.12, 0.2], [-0.1, 0.03, 0.24, 0.34], [0.5, 0, 0.04, 0.06]], 10, [s * 1.3, -1.05, 0.35]); } P.gearK.rod('metal', '#c9ccd0', [0, -0.5, -2.1], [0, -1.15, -1.8], 0.045, 6); wheel(P.gearK, 0, -1.18, -1.75, 0.23, 0.13);
    const p = propeller(0.98, 2, B); p.root.position.set(0, -0.06, -3.1); P.root.add(p.root); P.props.push(p);
    lamp(P, '#ff3020', -5.72, 1.27, -0.4, 'nav'); lamp(P, '#30ff70', 5.72, 1.27, -0.4, 'nav'); lamp(P, '#ff4028', 0, 1.85, 5.1, 'bcn'); lamp(P, '#fff2c8', 0, -0.35, -2.98, 'ldg'); return finish(P);
  },
  tonbo(c) {
    const P = mk(), [A, B, C] = c; P.hull.loft('paint', (x, y, z, v = 1) => (v < -0.6 ? C : B), [[-1.5, 0, 1.06, 1.06, 2.2], [-0.4, 0.02, 1.08, 1.12, 2.4], [0.35, 0.04, 1.0, 1.1, 2.6], [1.3, 0.05, 0.94, 1.1, 2.6], [2.4, 0.1, 0.62, 0.76, 2.2], [4.6, 0.2, 0.14, 0.3, 2]], 18);
    P.hull.tor('leather', '#5a3a28', 0.34, 0.05, [0, 0.56, 0.82], [PI / 2, 0, 0], 20); P.hull.cyl('matte', '#241f1e', 0.33, 0.33, 0.02, [0, 0.555, 0.82]); pilotFig(P.hull, 0, 0.84, 0.92); P.hull.loft('paint', B, [[1.1, 0.5, 0.3, 0.3], [2.2, 0.36, 0.08, 0.1]], 10);
    P.nose.loft('metal', '#8f7f6a', [[-1.72, 0, 0.9, 0.9], [-1.5, 0, 1.06, 1.06]], 18); radial(P.nose, 7, 0.68, -1.95); for (const s of [-1, 1]) P.nose.rod('metal', '#7a5a48', [s * 0.35, -0.5, -1.7], [s * 0.42, -0.62, 0], 0.05, 7);
    for (const [y, z, sp, dh] of [[1.45, -1.35, 9.2, 0.05], [-0.45, -0.85, 8.6, 0.2]]) { const w = wings(P, { y, z, c0: 1.42, c1: 1.36, sp, dh, t: 0.15, col: A, tip: B, x0: 0, noFlap: true, ail: [0.5, 0.95] }); if (y < 0) P.ail = w.ail; }
    for (const s of [-1, 1]) { for (const z of [-1.0, -0.15]) { P.wing.rod('wood', '#7a5236', [s * 3.2, -0.3, z + 0.25], [s * 3.3, 1.5, z - 0.1], 0.04, 6); P.wing.rod('wood', '#7a5236', [s * 0.45, 0.45, z], [s * 0.75, 1.46, z - 0.1], 0.032, 6); } for (const [a, b] of [[[0.6, -0.4, -0.6], [3.25, 1.46, -0.8]], [[0.75, 1.42, -0.8], [3.2, -0.3, -0.5]], [[0.6, -0.4, 0], [3.25, 1.46, -0.3]]]) P.wing.rod('metal', '#d5d8dc', [s * a[0], a[1], a[2]], [s * b[0], b[1], b[2]], 0.008, 4); }
    P.wing.loft('paint', A, [[-1.2, 1.55, 1.1, 0.2], [0, 1.55, 1.1, 0.14]], 10); tailUnit(P, { y: 0.24, z: 3.55, sp: 3, c: 1.15, h: 1.05, hc: 1.15, col: A, acc: B, fy: 0.22 });
    for (const s of [-1, 1]) { P.gearK.rod('metal', '#3b3d44', [s * 0.4, -0.45, -1.3], [s * 0.88, -1.3, -1.15], 0.04, 6); P.gearK.rod('metal', '#3b3d44', [s * 0.4, -0.45, -0.4], [s * 0.88, -1.3, -1.15], 0.035, 6); wheel(P.gearK, s * 0.97, -1.3, -1.15, 0.33, 0.13); } P.gearK.rod('metal', '#3b3d44', [-0.9, -1.3, -1.15], [0.9, -1.3, -1.15], 0.03, 6); P.gearK.rod('wood', '#7a5236', [0, -0.05, 3.7], [0, -0.6, 4.2], 0.04, 6);
    const p = propeller(1.25, 2, '#c9a24a', true); p.root.position.set(0, 0, -2.3); P.root.add(p.root); P.props.push(p); return finish(P);
  },
  kamome(c) {
    const P = mk(), [A, B] = c; P.hull.loft('gloss', (x, y, z, v = 1) => (Math.abs(v) < 0.1 && z < 1.5 ? B : A), [[-2.65, -0.12, 0.06, 0.06], [-2.45, -0.1, 0.32, 0.36], [-1.9, -0.05, 0.58, 0.7], [-1.0, 0, 0.66, 0.86], [-0.1, 0.02, 0.6, 0.9], [0.8, 0.08, 0.38, 0.56], [2.2, 0.16, 0.2, 0.28], [4.2, 0.22, 0.12, 0.2]], 16);
    P.hull.add('glass', '#fff', new THREE.SphereGeometry(1, 18, 9, 0, PI * 2, 0, PI / 2), [0, 0.26, -1.25], [0, 0, 0], [0.3, 0.42, 0.95]); pilotFig(P.hull, 0, 0.4, -0.95, '#e9dcc0');
    const w = wings(P, { y: 0.42, z: -0.4, c0: 1.12, c1: 0.5, sp: 16, dh: 0.42, sw: 0.2, t: 0.15, col: A, tip: B, x0: 0, noFlap: true, ail: [0.55, 0.97], cf: 0.22 }); P.ail = w.ail; P.wing.loft('gloss', A, [[-0.55, 0.32, 0.2, 0.2], [-0.1, 0.36, 0.44, 0.3], [0.9, 0.3, 0.1, 0.1]], 10);
    P.sp = [-1, 1].map((s) => { const k = new Kit(); k.box('metal', '#c8503c', [1.3, 0.2, 0.025], [0, 0.0, 0]); const g = k.build(); g.position.set(s * 2.4, 0.42, 0.1); P.root.add(g); return g; });
    tailUnit(P, { y: 0.26, z: 3.6, sp: 2.7, c: 0.72, h: 1.1, hc: 1.0, col: A, acc: A, fy: 0.24, tt: 1.3 }); wheel(P.gearK, 0, -0.5, -0.15, 0.22, 0.1); P.gearK.rod('wood', '#7a5236', [0, -0.55, -1.9], [0, -0.62, -0.5], 0.04, 6); P.gearK.rod('metal', '#666', [0, 0.05, 3.8], [0, -0.32, 3.9], 0.03, 5); return finish(P);
  },
  umineko(c) {
    const P = mk(), [A, B, C] = c, st = (x, y, z, v = 1) => (v < -0.5 ? B : v < -0.2 ? C : A);
    P.hull.loft('paint', st, [[-2.6, 0, 1.3, 1.36, 3], [-1.7, 0.12, 1.36, 1.64, 4], [1.3, 0.16, 1.34, 1.7, 4.4], [2.8, 0.2, 0.9, 1.16, 3], [5.6, 0.3, 0.2, 0.5, 2.4]], 20); const gl = '#39505c'; for (const s of [-1, 1]) { for (const [z, w] of [[-1.05, 0.8], [0.05, 0.6], [0.85, 0.5]]) P.hull.box('gloss', gl, [0.03, 0.46, w], [s * 0.685, 0.64, z]); } P.hull.add('gloss', gl, new THREE.PlaneGeometry(1.2, 0.7), [0, 0.72, -1.78], [-0.6, 0, 0]);
    P.nose.loft('paint', (x, y, z, v) => (z < -3.45 ? C : st(x, y, z, v)), [[-3.55, 0, 1.16, 1.16], [-3.3, 0, 1.34, 1.34], [-2.6, 0, 1.3, 1.36, 2.6]], 22); radial(P.nose, 9, 0.56, -3.5); P.cowl = P.nose; P.nose.rod('metal', '#7a5a48', [0.45, -0.6, -2.9], [0.55, -0.78, -1.9], 0.06, 7);
    const w = wings(P, { y: 1.16, z: -1.35, c0: 1.75, c1: 1.6, sp: 14.6, dh: 0.18, t: 0.25, col: A, tip: B, x0: 0 }); P.ail = w.ail; P.flap = w.flap; for (const s of [-1, 1]) P.wing.rod('paint', A, [s * 0.66, -0.4, -0.7], [s * 3.6, 1.18, -0.7], 0.06, 8);
    tailUnit(P, { y: 0.4, z: 4.4, sp: 4.6, c: 1.35, h: 1.55, hc: 1.5, col: A, acc: B });
    for (const s of [-1, 1]) { P.gearK.loft('metal', (x, y) => (y < -0.12 ? C : '#d9dcdd'), [[-3.6, 0.22, 0.1, 0.12, 2.4], [-3.1, 0.08, 0.5, 0.5, 2.6], [-1.6, 0, 0.72, 0.7, 3], [0.2, 0, 0.72, 0.68, 3], [0.25, 0.06, 0.7, 0.54, 3], [2.4, 0.2, 0.3, 0.22, 2.4]], 12, [s * 1.45, -1.78, 0]); for (const z of [-1.6, 0]) { P.gearK.rod('metal', '#9aa0a6', [s * 0.55, -0.55, z], [s * 1.4, -1.5, z], 0.05, 6); P.gearK.rod('metal', '#9aa0a6', [s * 0.55, -0.55, z === 0 ? -1.4 : 0], [s * 1.4, -1.5, z], 0.03, 5); } } for (const z of [-1.6, 0]) P.gearK.rod('metal', '#9aa0a6', [-1.4, -1.55, z], [1.4, -1.55, z], 0.045, 6);
    P.wr = [-1, 1].map((s) => { const k = new Kit(); k.box('metal', '#8b9096', [0.03, 0.5, 0.26], [0, -0.25, 0.13]); const g = k.build(); g.position.set(s * 1.45, -1.6, 2.4); P.root.add(g); return g; });
    const p = propeller(1.3, 3, C); p.root.position.set(0, 0, -3.8); P.root.add(p.root); P.props.push(p); lamp(P, '#ff3020', -7.5, 1.35, -0.7, 'nav'); lamp(P, '#30ff70', 7.5, 1.35, -0.7, 'nav'); lamp(P, '#ff4028', 0, 2.1, 5.6, 'bcn'); lamp(P, '#fff2c8', -3.8, 1.16, -1.4, 'ldg'); return finish(P);
  },
  hakucho(c) {
    const P = mk(), [A, B, C] = c, st = (x, y, z, v = 0.5) => (Math.abs(v) < 0.1 ? B : v > 0.5 ? '#f4f1e8' : A);
    P.hull.loft('metal', st, [[-3.3, 0, 1.5, 1.72, 2.6], [-2.2, 0.02, 1.62, 1.9, 2.8], [2.2, 0.02, 1.62, 1.9, 2.8], [4.6, 0.18, 1.02, 1.2, 2.4], [7.2, 0.36, 0.2, 0.36, 2]], 22); const gl = '#39505c'; for (const s of [-1, 1]) for (let i = 0; i < 6; i++) P.hull.cyl('gloss', gl, 0.2, 0.2, 0.05, [s * 0.795, 0.38, -1.3 + i * 0.78], [0, 0, PI / 2], 12); P.hull.add('gloss', gl, new THREE.SphereGeometry(1, 16, 8, 0, PI * 2, 0, PI / 2), [0, 0.42, -2.6], [0, 0, 0], [0.66, 0.52, 1.0]);
    P.nose.loft('metal', (x, y, z, v) => (v > 0.2 && z > -4.3 ? '#3a3f45' : st(x, y, z, v)), [[-5.0, -0.22, 0.1, 0.1], [-4.8, -0.2, 0.6, 0.6], [-4.2, -0.12, 1.12, 1.16, 2.4], [-3.3, 0, 1.5, 1.72, 2.6]], 22);
    const w = wings(P, { y: -0.42, z: -0.9, c0: 2.6, c1: 1.15, sp: 16.4, dh: 0.75, sw: 0.7, t: 0.34, col: A, tip: B, x0: 0.5 }); P.ail = w.ail; P.flap = w.flap;
    for (const s of [-1, 1]) { P.wing.loft('metal', (x, y, z) => (z < -2.35 ? B : A), [[-2.45, 0, 1.0, 1.0], [-2.2, 0, 1.16, 1.16], [-1.2, 0, 1.14, 1.16], [0.8, -0.04, 0.8, 0.8], [2.1, 0, 0.1, 0.16]], 18, [s * 2.6, -0.2, 0]); const n = new Kit(); radial(n, 9, 0.48, 0); const g = n.build(); g.position.set(s * 2.6, -0.2, -2.42); P.root.add(g); const p = propeller(1.22, 3, C); p.root.position.set(s * 2.6, -0.2, -2.75); P.root.add(p.root); P.props.push(p); }
    P.tail.rod('metal', A, [0, 0.4, 6], [0, 0.4, 6.2], 0.1); tailUnit(P, { y: 0.45, z: 5.9, sp: 5.4, c: 1.6, h: 0.4, hc: 1.1, col: A, acc: A }); for (const s of [-1, 1]) { const q = new Kit(); q.wing('paint', B, -0.75, 1.25, 0.1, 0.4, 1.5, 0.95, 0, 0, 0.1); const g = q.build(); g.rotation.z = PI / 2; g.position.set(s * 2.6, 0.5, 6); P.root.add(g); }
    const leg = (x, z, R, y0) => { const k = new Kit(); k.rod('metal', '#c9ccd0', [0, 0, 0], [0, -1.05 - (R < 0.35 ? 0.1 : 0), 0], 0.07, 8); k.rod('metal', '#888', [0, -0.2, 0.5], [0, -0.8, 0], 0.035, 5); wheel(k, 0, -(1.95 + y0 - R), 0, R, 0.24); const g = hinge(P.root, k, x, y0, z); P.legs.push({ g, d: x ? -1 : 1 }); }; leg(-2.6, 0.55, 0.42, -0.4); leg(2.6, 0.55, 0.42, -0.4); leg(0, -4, 0.3, -0.5);
    lamp(P, '#ff3020', -8.4, 0.35, 0.1, 'nav'); lamp(P, '#30ff70', 8.4, 0.35, 0.1, 'nav'); lamp(P, '#ff4028', 0, 1.05, 1, 'bcn'); lamp(P, '#fff2c8', -4.4, -0.2, -0.85, 'ldg'); return finish(P);
  },
  tsubame(c) {
    const P = mk(), [A, B, C] = c, st = (x, y, z, v = 1) => (Math.abs(v) < 0.1 ? B : A);
    P.hull.loft('gloss', st, [[-3.0, 0, 0.92, 1.0, 2.4], [-1.6, 0.05, 1.12, 1.24, 2.6], [1.6, 0.08, 1.1, 1.2, 2.6], [3.6, 0.18, 0.76, 0.84, 2.2], [5.4, 0.28, 0.24, 0.4, 2]], 20); P.hull.add('glass', '#fff', new THREE.SphereGeometry(1, 20, 10, 0, PI * 2, 0, PI / 2), [0, 0.5, -1.75], [0, 0, 0], [0.44, 0.6, 1.45]); pilotFig(P.hull, 0, 0.62, -1.95, '#f3ead3'); P.hull.loft('gloss', A, [[-0.8, 0.6, 0.5, 0.6], [0.8, 0.6, 0.4, 0.3], [2.2, 0.5, 0.1, 0.1]], 12);
    P.nose.loft('gloss', (x, y, z, v) => (z < -4.35 ? B : v > 0.5 ? C : st(x, y, z, v)), [[-4.85, -0.12, 0.05, 0.05], [-4.6, -0.1, 0.4, 0.4], [-4.0, -0.05, 0.72, 0.74], [-3.0, 0, 0.92, 1.0, 2.4]], 20);
    const w = wings(P, { y: -0.2, z: -0.7, c0: 2.35, c1: 1.15, sp: 10.8, dh: 0.35, sw: 0.75, t: 0.24, col: A, tip: B, x0: 0.4, ail: [0.55, 0.95] }); P.ail = w.ail; P.flap = w.flap;
    for (const s of [-1, 1]) { P.wing.loft('gloss', A, [[-1.5, 0, 0.64, 0.7, 2.4], [-1.2, 0, 0.78, 0.84, 2.6], [1.2, 0, 0.76, 0.8, 2.4], [2.5, 0.02, 0.44, 0.46]], 16, [s * 0.86, 0.02, 0]); P.wing.cyl('matte', '#1f2126', 0.27, 0.27, 0.03, [s * 0.86, 0.02, -1.51], [PI / 2, 0, 0], 16); for (let i = 0; i < 12; i++) P.wing.box('metal', '#8b9096', [0.02, 0.24, 0.02], [s * 0.86 + Math.cos(i / 12 * 6.28) * 0.13, 0.02 + Math.sin(i / 12 * 6.28) * 0.13, -1.53], [0, 0, i / 12 * 6.28 - PI / 2]); P.wing.cyl('metal', '#6b5a50', 0.2, 0.22, 0.3, [s * 0.86, 0.04, 2.6], [PI / 2, 0, 0], 14); P.wing.loft('gloss', B, [[-1.6, 0, 0.05, 0.05], [-1.0, 0, 0.34, 0.34], [1, 0, 0.34, 0.34], [2, 0, 0.05, 0.05]], 12, [s * 5.4, 0.15, 0.5]); }
    tailUnit(P, { y: 0.4, z: 4.2, sp: 3.9, c: 1.2, h: 1.5, hc: 1.5, col: A, acc: B, tt: 0.75 }); P.sp = [-1, 1].map((s) => { const k = new Kit(); k.box('metal', B, [1.1, 0.3, 0.03], [0, 0.14, 0]); const g = k.build(); g.position.set(s * 2, -0.12, 0.35); P.root.add(g); return g; });
    const leg = (x, z, R, y0) => { const k = new Kit(); k.rod('metal', '#c9ccd0', [0, 0, 0], [0, -0.95, 0], 0.05, 8); wheel(k, 0, -(1.5 + y0 - R), 0, R, 0.15); const g = hinge(P.root, k, x, y0, z); P.legs.push({ g, d: 1 }); }; leg(-1.7, 0.75, 0.28, -0.25); leg(1.7, 0.75, 0.28, -0.25); leg(0, -3.2, 0.22, -0.35);
    lamp(P, '#ff3020', -5.4, 0.15, -1.15, 'nav'); lamp(P, '#30ff70', 5.4, 0.15, -1.15, 'nav'); lamp(P, '#ff4028', 0, 0.98, 0.4, 'bcn'); lamp(P, '#fff2c8', 0, -0.3, -4.55, 'ldg'); return finish(P);
  },
  tanpopo(c) {
    const P = mk(), e = balloonEnv(c, 1, false); P.root.add(e); P.envG = e; const k = P.gearK; for (const a of [-1, 1]) for (const b of [-1, 1]) { k.rod('metal', '#4a4a4e', [a * 0.8, 1.1, b * 0.8], [a * 0.62, 2.55, b * 0.62], 0.022, 6); k.rod('metal', '#777', [a * 0.62, 2.55, b * 0.62], [a * 0.95, 4.5, b * 0.95], 0.006, 4); }
    const wv = (x, y, z) => ((Math.floor(y * 13) + Math.floor((x + z) * 9 + 60)) % 2 ? '#b98a56' : '#9a6f42'); for (const s of [-1, 1]) { P.hull.box('wood', wv, [1.7, 1.12, 0.07], [0, 0.56, s * 0.83]); P.hull.box('wood', wv, [0.07, 1.12, 1.7], [s * 0.83, 0.56, 0]); } P.hull.box('wood', '#8a6440', [1.7, 0.06, 1.7], [0, 0.03, 0]); P.hull.tor('leather', '#6b4030', 0.03, 0.03, [0, 0, 0]); for (const s of [-1, 1]) { P.hull.box('leather', '#6b4030', [1.8, 0.09, 0.13], [0, 1.14, s * 0.83]); P.hull.box('leather', '#6b4030', [0.13, 0.09, 1.8], [s * 0.83, 1.14, 0]); } pilotFig(P.hull, 0, 1.6, 0.2, '#e9dcc0');
    for (const s of [-1, 1]) { P.nose.cyl('metal', '#c9ccd0', 0.14, 0.17, 0.22, [s * 0.2, 2.55, 0], [0, 0, 0], 16); for (let i = 0; i < 4; i++) P.nose.tor('brass', '#b98a4a', 0.13, 0.012, [s * 0.2, 2.68 + i * 0.03, 0], [PI / 2, 0, 0], 18, 5); } P.nose.box('metal', '#5a5c62', [1.24, 0.04, 0.05], [0, 2.5, 0]); P.nose.box('metal', '#5a5c62', [0.05, 0.04, 1.24], [0, 2.5, 0]);
    P.flame = [-1, 1].map((s) => { const m = new THREE.Mesh(new THREE.ConeGeometry(0.17, 2.4, 14, 5, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...U, uB: { value: 0 } }, vertexShader: 'varying vec3 vP; uniform float uTime,uB; void main(){ vP=position; vec3 p=position; float h=(p.y+1.2)/2.4; p.x+=sin(uTime*31.+h*9.)*.05*h; p.z+=cos(uTime*27.+h*7.)*.05*h; p.y=(h*(.25+.75*uB))*2.4; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }', fragmentShader: 'varying vec3 vP; uniform float uB; void main(){ float h=(vP.y+1.2)/2.4; vec3 c=mix(vec3(.25,.5,2.2),vec3(3.6,1.5,.35),smoothstep(.05,.4,h)); gl_FragColor=vec4(c,uB*(1.-h)*.6); }' })); m.position.set(s * 0.2, 2.78, 0); P.root.add(m); return m; }); P.glow = new THREE.PointLight(0xffa04a, 0, 26, 1.4); P.glow.position.set(0, 7, 0); P.root.add(P.glow); return finish(P);
  },
};
export class Craft {
  constructor(spec, livery) { this.spec = spec; const l = LIVERY.find((q) => q.id === livery); this.col = l?.c ? (spec.balloon ? [l.c[0], l.c[1], l.c[2]] : l.c) : spec.col; this.P = MODELS[spec.id](this.col); this.root = this.P.root; this.t = 0; }
  setInside(v) { this.P.hullG.visible = !v; if (this.spec.id === 'hakucho') this.P.noseG.visible = !v; }
  update(S, dt) {
    const P = this.P, s = S.st; this.t += dt; const sp = this.spec;
    P.ail.forEach((g, i) => { g.rotation.x = (i ? 1 : -1) * s.ai * -0.38; }); if (P.elev) P.elev.rotation.x = s.el * -0.4 - S.sw.trim * 0.05; if (P.rud) P.rud.rotation.y = s.ru * 0.42; P.flap.forEach((g) => { g.rotation.x = S.flap * 0.68; });
    P.sp?.forEach((g) => { g.scale.y = 0.02 + S.spoil; g.visible = S.spoil > 0.02; }); P.legs.forEach((l) => { l.g.rotation.x = (1 - S.gear) * 1.62 * l.d; l.g.visible = S.gear > 0.02; }); P.wr?.forEach((g) => { g.rotation.x = (1 - S.wrud) * 1.7; g.rotation.y = s.ru * 0.5 * S.wrud; });
    P.props.forEach((p, i) => { const e = S.en[i] || S.en[0]; p.g.rotation.z = -e.ang; const k = Math.min(1, Math.max(0, (e.rpm - 260) / 420)); p.bl.visible = k < 0.95; p.d.visible = k > 0.02; p.d.material.uniforms.uA.value = k; p.d.material.uniforms.uS.value = this.t * 2.2; });
    const pw = S.bus > 0, W = S.sw; for (const l of P.lights) { const on = pw && (l.kind === 'nav' ? W.nav : l.kind === 'ldg' ? W.ldg : W.bcn && (this.t % 1.15) < 0.14); l.m.material.color.copy(l.base).multiplyScalar(on ? (l.kind === 'ldg' ? 14 : 5) : 0.22); }
    if (P.flame) { const b = S.burn / 2, f = 0.82 + Math.random() * 0.18; P.flame.forEach((m, i) => { const v = (i ? S.sw.b2 : S.sw.b1) && S.pilotLit ? 1 : 0; const u = m.material.uniforms.uB; u.value += (Math.max(v * f, S.pilotLit * 0.06) - u.value) * Math.min(1, dt * 20); }); P.glow.intensity = b * 260 * f; const h = Math.min(1, Math.max(0, (S.envT - 20) / 70)); P.envG.scale.set(0.35 + 0.65 * h, 0.55 + 0.45 * h, 0.35 + 0.65 * h); }
  }
}
