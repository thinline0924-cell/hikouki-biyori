// 格納庫まえの広場:メニューで機体をながめる場面
import * as THREE from 'three';
import { Kit, mat } from './render.js';
import { Sky } from './sky.js';
import { treeModel } from './scenery.js';
import { Craft, CRAFTS } from './aircraft.js';
import { Sim } from './sim.js';
import { Fx, exhaust, puff } from './fx.js';
import { Noise, clamp, damp, rng, smooth, mixc, hex } from './util.js';

const FLAT = { heightAt: () => 0, surface: () => 0, slopeAt: () => [0, 0, 0] };
// 機体の大きさに合わせたカメラの距離と、見る高さ
const VIEW = { hibari: [13, 0.1], tonbo: [12.5, 0.1], kamome: [15, 0], umineko: [17.5, 0.2], hakucho: [20, 0.3], tsubame: [15.5, 0.1], tanpopo: [38, 11] };
const LANDS = { satoyama: ['#86a04c', '#a7b559', '#4f7440', 'broad'], kazan: ['#8fa857', '#c9b877', '#5f7d45', 'palm'], kyokoku: ['#b98d56', '#c98a5a', '#a5573c', 'pine'], setsurei: ['#7d9a58', '#9aa862', '#8f9aa2', 'fir'], aurora: ['#dfe8f0', '#eef3f7', '#a9bccd', 'snowfir'] };

export class Hangar {
  constructor(renderer) {
    this.scene = new THREE.Scene(); this.sky = new Sky(this.scene, renderer.r); this.sky.near = true; this.cam = new THREE.PerspectiveCamera(36, 1, 0.5, 42000);
    this.yaw = 2.6; this.pitch = 0.05; this.spin = 0; this.zoom = 1; this.dist = 16; this.look = 0; this.lands = {}; this.fx = new Fx(this.scene, 500); this.vol = 0; this.enT = 99; this.hands = 0;
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.965, 1, 72), new THREE.MeshBasicMaterial({ color: 0xfff3d0, transparent: true, opacity: 0, depthWrite: false })); this.ring.rotation.x = -Math.PI / 2; this.ring.position.y = 0.04; this.ring.renderOrder = 3; this.scene.add(this.ring);
  }
  land(id) { // コースごとの色で、まわりの丘と木を作る
    if (this.lands[id]) return this.lands[id];
    const [c1, c2, c3, tree] = LANDS[id].map((c, i) => (i < 3 ? hex(c) : c)), g = new THREE.Group(), n = new Noise(id.length * 7 + 3), R = 74, A = 120, P = [], C = [], I = [];
    const H = (x, z) => { const d = Math.hypot(x, z); return smooth(120, 900, d) * (n.fbm(x / 420, z / 420, 4) * 90 + 16) + smooth(900, 4200, d) * n.ridge(x / 1900, z / 1900, 4) * 760 - smooth(200, 700, d) * 14; };
    for (let i = 0; i <= R; i++) for (let j = 0; j <= A; j++) { const r = i ? 5200 * Math.pow(i / R, 2.6) + i * 1.4 : 0, a = j / A * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r; P.push(x, H(x, z), z); const q = n.fbm(x / 30, z / 30, 3), w = n.fbm(x / 300, z / 300, 3); let c = mixc(c1, c2, clamp(0.5 + q * 0.9 + w)); c = mixc(c, c3, smooth(500, 2600, r) * 0.8); if (Math.hypot(x / 1.25, z) < 13) c = mixc(hex('#b7aa8c'), hex('#a4977b'), clamp(0.5 + q * 2)); C.push(...c); if (i < R && j < A) { const o = i * (A + 1) + j; I.push(o, o + 1, o + A + 1, o + 1, o + A + 2, o + A + 1); } }
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); b.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); b.setIndex(I); b.computeVertexNormals();
    const m = new THREE.Mesh(b, mat({ vc: true, rough: 0.97, flat: false, detail: [0, 0.35, 0.35, 0.35, 0.4, 0] })); m.receiveShadow = true; g.add(m);
    const r = rng(9), tg = treeModel(tree).build(false), D = new THREE.Object3D(), sp = []; for (let i = 0; i < 260; i++) { const a = r() * 6.28, d = 95 + r() * r() * 700; const x = Math.cos(a) * d, z = Math.sin(a) * d; if (Math.hypot(x + 32, z + 74) < 40) continue; sp.push([x, H(x, z), z, 0.5 + r() * 0.45, r() * 6]); }
    tg.children.forEach((t) => { const q = new THREE.InstancedMesh(t.geometry, t.material, sp.length); sp.forEach((s, i) => { D.position.set(s[0], s[1], s[2]); D.rotation.y = s[4]; D.scale.setScalar(s[3]); D.updateMatrix(); q.setMatrixAt(i, D.matrix); }); q.castShadow = q.receiveShadow = true; q.frustumCulled = false; g.add(q); });
    // 格納庫と、使いこんだ道具たち
    const k = new Kit(), wall = (x, y, z) => (Math.floor(y * 1.8) % 2 ? '#a9533f' : '#9c4a39'), hx = -15, hz = -25; k.box('matte', wall, [24, 7, 14], [hx, 3.5, hz]); for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI, a2 = (i + 1) / 14 * Math.PI, x1 = Math.cos(a) * 12.4, x2 = Math.cos(a2) * 12.4, y1 = 6.8 + Math.sin(a) * 4, y2 = 6.8 + Math.sin(a2) * 4; k.box('metal', i % 2 ? '#8d939a' : '#7f868e', [Math.hypot(x2 - x1, y2 - y1) + 0.1, 0.18, 14.8], [hx + (x1 + x2) / 2, (y1 + y2) / 2, hz], [0, 0, Math.atan2(y2 - y1, x2 - x1)]); if (Math.abs(x1) < 11.8) k.box('matte', wall, [1.4, y1 - 6.6, 0.4], [hx + x1, (y1 + 6.6) / 2, hz + 7]); } k.box('matte', '#2b2624', [15, 6.2, 0.3], [hx, 3.1, hz + 7.02]); for (const s of [-1, 1]) for (let q = 0; q < 2; q++) k.box('wood', q ? '#d8c9a0' : '#cdbd92', [2.6, 6.3, 0.22], [hx + s * (6.2 + q * 2.3), 3.15, hz + 7.2 + q * 0.16]); k.box('paint', '#f3ead3', [7.4, 1.2, 0.2], [hx, 8.4, hz + 7.35]);
    k.rod('metal', '#8b9096', [9, 0, -14], [9, 7.5, -14], 0.07); for (let i = 0; i < 5; i++) k.cyl('cloth', i % 2 ? '#f3ead3' : '#d5583f', 0.42 - i * 0.05, 0.47 - i * 0.05, 0.55, [9.4 + i * 0.52, 7.2 - i * 0.08, -14], [0, 0, Math.PI / 2 - 0.1], 12);
    for (const [x, z, c] of [[-6.5, -11, '#3f6f8f'], [-7.6, -11.5, '#b8523c'], [-6.9, -12.2, '#d9a531']]) { k.cyl('metal', c, 0.32, 0.32, 0.95, [x, 0.48, z], [0, 0, 0], 16); k.tor('metal', c, 0.325, 0.02, [x, 0.65, z], [Math.PI / 2, 0, 0], 18); } k.box('wood', '#a5794f', [1.2, 0.8, 0.9], [-4.6, 0.4, -11.6], [0, 0.3, 0]); k.box('wood', '#b98a5a', [0.9, 0.6, 0.7], [-4.7, 1.1, -11.6], [0, -0.2, 0]); k.box('wood', '#8a6440', [2, 0.08, 0.5], [-9.6, 0.5, -11.8]); for (const s of [-0.8, 0.8]) k.box('wood', '#8a6440', [0.08, 0.5, 0.45], [-9.6 + s, 0.25, -11.8]);
    const yard = k.build(); yard.position.set(-12, 0, -44); yard.rotation.y = 0.25; yard.scale.setScalar(1.15); g.add(yard); return (this.lands[id] = g);
  }
  setCourse(course, time) { this.sky.set(time, course); if (this.cur) this.scene.remove(this.cur); this.cur = this.land(course.id); this.scene.add(this.cur); }
  // enter:true のとき、機体が広場へ走りこんで、エンジンをひと吹かしする
  setCraft(id, livery, enter = false) {
    if (this.craft) { this.scene.remove(this.craft.root); this.craft.root.traverse((m) => m.geometry?.dispose()); } const sp = CRAFTS.find((c) => c.id === id); this.spec = sp; this.craft = new Craft(sp, livery); this.scene.add(this.craft.root); this.craft.setInside(false);
    const S = this.S = new Sim(sp, FLAT, { id: 'menu', wind: [0, 0] }, null); S.place(0, 0, 180, false); // 機首を、見ている人のほうへ 
    if (sp.balloon) { S.envT = 96; S.pilotLit = 1; } S.bus = 13; S.sw.nav = 1; S.sw.bcn = 1; S.spoil = 0; this.craft.root.position.copy(S.pos); this.craft.root.quaternion.copy(S.q); this.base = sp.balloon ? S.pos.y : -Math.min(...sp.gear.slice(0, 3).map((g) => new THREE.Vector3(...g.p).applyQuaternion(S.q).y));
    if (enter) { this.enT = 0; this.puffed = 0; this.fx.clear(); this.yaw = this.yaw % 6.283; } else this.enT = this.enT < 9 ? this.enT : 99; this.hop = enter ? 0 : 1;
  }
  rev() { this.enT = Math.min(this.enT, 99) < 8 ? this.enT : 1.2; if (this.enT === 1.2) this.puffed = 0; }
  update(dt, w, h, box) { // box: 左右下の、画面のかくれている幅
    this.t = (this.t || 0) + dt; const S = this.S, sp = this.spec, [D, ly] = VIEW[sp.id], sc = Math.max(1, (sp.balloon ? 0.64 : 0.74) * h / 0.65 / box.w, (sp.balloon ? 0.6 : 0.3) * h / 0.65 / box.h), e = (this.enT += dt), q = clamp(e / 1.15), run = 1 - Math.pow(1 - q, 3), R = this.craft.root; this.hands = Math.max(0, this.hands - dt);
    if (!this.drag && !this.hands) { this.yaw += dt * 0.07; if (e < 1.6) { let d = (2.45 - this.yaw) % 6.283; if (d > 3.1416) d -= 6.283; if (d < -3.1416) d += 6.283; this.yaw += d * (1 - Math.exp(-dt * 4.5)); } } this.dist = damp(this.dist, D * this.zoom * sc * (1 + 0.16 * (1 - run)), 5, dt); this.look = damp(this.look, ly, 4, dt); this.hop = damp(this.hop || 0, 0, 5, dt);
    // 登場:格納庫のほうから、こちらへ走ってきて、前のめりに止まる。気球は空から降りる
    const back = (1 - run) * (sp.balloon ? 0 : 15), dip = sp.balloon ? 0 : Math.sin(clamp((e - 0.75) / 0.8) * Math.PI) * 0.035; R.position.set(0, this.base + (sp.balloon ? (1 - run) * 7 : 0) + this.hop * 0.4, -back); R.quaternion.copy(S.q).multiply(_dq.setFromAxisAngle(_dx, -dip)); S.pos.copy(R.position);
    if (e < 1.2 && !sp.balloon) { this.du = (this.du || 0) + dt; if (this.du > 0.05) { this.du = 0; for (const g of sp.gear.slice(0, 3)) this.fx.dust(_p.set(-g.p[0], 0.15, -g.p[2] - back), _d.set(0, 0.3, -3 * (1 - q)), 2, '#d8c8a4', 0.55 * (1.3 - q)); } }
    // エンジン:かかって → ひと吹かし → 静かに回って → とまる
    const eng = sp.eng, on = e < 9; this.vol = 0; for (const [i, n] of S.en.entries()) { const t = e - 0.12 - i * 0.35; n.run = on && t > 0.35 ? 1 : 0; n.crank = on && t > 0 && t < 0.35 ? 1 : 0; const rev = Math.exp(-(((t - 1.7) / 0.6) ** 2)); if (eng.jet) { n.n1 = damp(n.n1, on ? 0.5 + rev * 0.35 : 0, on ? 1.8 : 0.7, dt); n.rpm = n.n1 * 100; n.pf = clamp((n.n1 - 0.45) / 0.55); n.ang += n.n1 * 200 * dt; } else { n.rpm = damp(n.rpm, n.run ? eng.idle * 1.05 + rev * eng.max * 0.42 : n.crank ? 230 : 0, n.run ? 5 : 1.6, dt); n.pf = n.run * (0.08 + rev * 0.5); n.ang += n.rpm / 60 * 6.283 * dt; if (n.run && !(this.puffed & 1 << i)) { this.puffed |= 1 << i; puff(this.fx, S, i, 0.9); } } n.oilT = 40; }
    if (S.en.length) this.vol = e > 12 ? 0 : 0.42 * clamp(1 - (e - 2.2) / 7, 0.15) * clamp((12 - e) / 3); exhaust(this.fx, S, dt, 1, _v.set(0, 0, 0)); this.fx.update(dt, null, WIND);
    if (sp.balloon) S.sw.b1 = (e > 0.4 && e < 2) || this.t % 7 < 0.9 ? 1 : 0, S.burn = S.sw.b1; this.craft.update(S, dt); const k = clamp(e / 0.9), W = (sp.span || 13) * 0.62; this.ring.scale.setScalar(W * (0.3 + 0.7 * (1 - Math.pow(1 - k, 3)))); this.ring.material.opacity = e > 90 ? 0 : 0.75 * k * clamp((5 - e) / 3, 0.0);
    const c = this.cam, y = sp.sit * 0.7 + this.look, cp = Math.cos(this.pitch); c.position.set(Math.sin(this.yaw) * cp * this.dist, Math.max(0.5, y + Math.sin(this.pitch) * this.dist), -Math.cos(this.yaw) * cp * this.dist); c.lookAt(0, y, 0); c.aspect = w / h; c.setViewOffset(w, h, -box.dx, box.dy, w, h); c.updateProjectionMatrix(); c.updateMatrixWorld();
    this.sky.update(c, new THREE.Vector3(0, 2, 0), dt, 0);
  }
}
const _dq = new THREE.Quaternion(), _dx = new THREE.Vector3(1, 0, 0), _p = new THREE.Vector3(), _d = new THREE.Vector3(), _v = new THREE.Vector3(), WIND = new THREE.Vector3(1.1, 0, 0.7);
