// 煙・ほこり・火花・水しぶき・破片。粒の動きは GPU が計算するので、数が多くても軽い
import * as THREE from 'three';
import { U, ATMO } from './render.js';
import { ptH } from './scenery.js';
const V3 = THREE.Vector3, W = 18, R = Math.random, _v = new V3(), _p = new V3(), _q = new THREE.Quaternion(), _c = new THREE.Color();
// kind 0:煙やほこり(空の色にそまる) 1:火花 2:火

export class Fx {
  constructor(scene, n = 1500) {
    this.n = n; this.i = 0; this.t = 0; this.scene = scene; this.bits = []; this.d = new Float32Array(n * W); const g = new THREE.BufferGeometry(), b = this.b = new THREE.InterleavedBuffer(this.d, W); b.setUsage(THREE.DynamicDrawUsage);
    [['position', 3, 0], ['aV', 3, 3], ['aT', 4, 6], ['aC', 4, 10], ['aK', 4, 14]].forEach(([k, s, o]) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(b, s, o)));
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, uH: ptH, uT: { value: 0 }, uWd: { value: new V3() } },
      vertexShader: `attribute vec3 aV; attribute vec4 aT,aC,aK; uniform float uT,uH; uniform vec3 uWd; varying vec4 vC; varying vec3 vL,vH; varying float vK,vR,vA; ${ATMO}
        void main(){ float t=uT-aT.x,k=t/max(aT.y,.001); if(k<0.||k>=1.||aT.y<=0.){ gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=0.; vC=vec4(0.); vL=vH=vec3(0.); vK=vR=vA=0.; return; }
          float e=(1.-exp(-aK.y*t))/aK.y,r=aK.w*6.283; vec3 q=position+aV*e+uWd*(t-e)*step(aK.x,.5)+vec3(0.,aK.z*t*t*.5,0.);
          if(aK.x<.5) q+=vec3(sin(r+t*1.1),.6*sin(r*3.+t*.9),cos(r*2.+t*1.3))*aT.w*.13*k;
          vec4 v=modelViewMatrix*vec4(q,1.); gl_Position=projectionMatrix*v; float s=mix(aT.z,aT.w,pow(k,.55)); gl_PointSize=min(s*uH*projectionMatrix[1][1]*.5/max(.3,-v.z),260.);
          vA=smoothstep(0.,.04,t)*pow(1.-k,1.3); if(aK.x<.5) vA*=smoothstep(aT.w*.35+.5,aT.w*1.3+2.5,-v.z); vC=aC; vK=aK.x; vR=aK.w*37.;
          vec3 fs=atmo(vec3(0.),v.xyz),fm=atmo(vec3(1.),v.xyz)-fs; vL=aC.rgb*(uHor*.42+uZen*.34)*fm+fs; vH=aC.rgb*uSunC*clamp(uSun.y*1.5+.3,0.,1.)*.46*fm; }`, // 光と霧は粒ごとに1回だけ計算する(画素ごとだと重い)
      fragmentShader: `varying vec4 vC; varying vec3 vL,vH; varying float vK,vR,vA; uniform sampler2D uNoise;
        void main(){ vec2 p=gl_PointCoord-.5; float d=length(p)*2.; if(d>1.4) discard; float n=texture2D(uNoise,p*.33+vR).r; vec3 c; float a;
          if(vK>.5){ a=vA*vC.a*smoothstep(1.,vK>1.5?.1:.4,d+(n-.5)*(vK>1.5?.9:.0)); c=vC.rgb*(vK>1.5?2.6:5.); }
          else { a=vA*vC.a*smoothstep(1.,.2,d+(n-.5)*1.1); c=vL+vH*(1.05-p.y*.9+(n-.5)*.5); }
          if(a<.004) discard; gl_FragColor=vec4(c,a); }` });
    this.pt = new THREE.Points(g, this.m); this.pt.frustumCulled = false; this.pt.renderOrder = 7; scene.add(this.pt);
  }
  put(p, v, o) {
    const d = this.d, i = this.i * W, c = _c.set(o.c ?? '#ffffff'); this.i = (this.i + 1) % this.n; this.dirty = (this.dirty || 0) + 1;
    d.set([p.x, p.y, p.z, v.x, v.y, v.z, this.t - (o.age || 0), o.life ?? 3, o.s0 ?? 0.4, o.s1 ?? 3, c.r, c.g, c.b, o.a ?? 0.5, o.kind || 0, o.drag ?? 1.5, o.g ?? 0, R()], i);
  }
  // まわりへ、ぱっと広がる
  burst(p, n, o = {}) { const s = o.sp ?? 3, up = o.up ?? 1; for (let i = 0; i < n; i++) { const a = R() * 6.283, r = Math.sqrt(R()) * s; _v.set(Math.cos(a) * r, up * (0.3 + R() * 0.9), Math.sin(a) * r); if (o.v) _v.addScaledVector(o.v, 0.5 + R() * 0.5); _p.copy(p); if (o.area) _p.add(_q0((R() - 0.5) * o.area, (R() - 0.5) * o.area * 0.4, (R() - 0.5) * o.area)); const k = 0.7 + R() * 0.6; this.put(_p, _v, { ...o, life: (o.life ?? 3) * k, s1: (o.s1 ?? 3) * k }); } }
  sparks(p, v, n = 6) { this.burst(p, n, { kind: 1, c: '#ffb45a', a: 1, s0: 0.09, s1: 0.03, life: 0.6, sp: 4, up: 3.2, v, drag: 0.6, g: -9 }); }
  dust(p, v, n = 4, c = '#b9a688', k = 1) { this.burst(p, n, { c, a: 0.34, s0: 0.7 * k, s1: 4.5 * k, life: 2.6, sp: 2.4 * k, up: 1.6 * k, v, drag: 1.7 }); }
  water(p, v, n = 8, k = 1) { this.burst(p, n, { c: '#ffffff', a: 0.55, s0: 0.35 * k, s1: 1.9 * k, life: 1.3, sp: 3.4 * k, up: 6 * k, v, drag: 0.9, g: -8 }); }
  // 折れた部品を、くるくる飛ばす。obj は世界の位置に置いておく
  fling(obj, v, spin = 4, life = 26) { this.scene.add(obj); this.bits.push({ o: obj, v: v.clone(), w: new V3(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(spin * 2), t: life, r: obj.userData.r || 0.2 }); if (this.bits.length > 26) this.drop(this.bits.shift()); }
  chips(p, v, n, col, geo = chipGeo) { for (let i = 0; i < n; i++) { const m = new THREE.Mesh(geo, chipMat(Array.isArray(col) ? col[i % col.length] : col)); m.scale.set(0.08 + R() * 0.3, 0.02, 0.06 + R() * 0.2); m.position.copy(p); m.rotation.set(R() * 6, R() * 6, R() * 6); m.castShadow = true; m.userData.r = 0.05; m.userData.keep = 1; this.fling(m, _v.copy(v).multiplyScalar(0.4 + R() * 0.5).add(_q0((R() - 0.5) * 9, 2 + R() * 6, (R() - 0.5) * 9)), 12, 9 + R() * 5); } }
  drop(b) { this.scene.remove(b.o); if (!b.o.userData.keep) b.o.traverse((m) => m.geometry?.dispose()); }
  update(dt, T, wind) {
    this.t += dt; this.m.uniforms.uT.value = this.t; if (wind) this.m.uniforms.uWd.value.copy(wind);
    if (this.dirty) { const n = Math.min(this.dirty, this.n), b = this.b, s = (this.i - n + this.n) % this.n; if (b.updateRanges.length > 40) { b.clearUpdateRanges(); b.addUpdateRange(0, this.n * W); } else if (s + n <= this.n) b.addUpdateRange(s * W, n * W); else { b.addUpdateRange(s * W, (this.n - s) * W); b.addUpdateRange(0, (s + n - this.n) * W); } // 印は、GPU へ送りおわると three.js が消す
      b.needsUpdate = true; this.dirty = 0; }
    for (let i = this.bits.length - 1; i >= 0; i--) {
      const b = this.bits[i], o = b.o; b.t -= dt; if (b.t < 0) { this.drop(b); this.bits.splice(i, 1); continue; } if (b.rest) { if (b.wet) o.position.y += (b.t < 6 ? -0.25 : 0) * dt; if (b.t < 1) o.scale.multiplyScalar(1 - dt * 3); continue; }
      b.v.y -= 9.8 * dt; b.v.multiplyScalar(1 - 0.22 * dt); o.position.addScaledVector(b.v, dt); const w = b.w.length(); if (w > 0.01) o.quaternion.premultiply(_q.setFromAxisAngle(_v.copy(b.w).divideScalar(w), w * dt));
      const h = T ? T.surface(o.position.x, o.position.z) : 0, wet = T && T.heightAt(o.position.x, o.position.z) < 0; if (o.position.y < h + b.r) { o.position.y = h + b.r * (wet ? 0.3 : 1); const f = b.v.length(); if (wet) { if (f > 4) this.water(o.position, _v.set(0, 0, 0), 5, 0.7); b.rest = b.wet = 1; } else { if (f > 5) this.dust(o.position, _v.copy(b.v).multiplyScalar(0.2), 2, this.soil, 0.6); b.v.y = Math.abs(b.v.y) * 0.3; b.v.x *= 0.72; b.v.z *= 0.72; b.w.multiplyScalar(0.7); if (b.v.length() < 0.8) b.rest = 1; } }
    }
  }
  clear() { for (const b of this.bits) this.drop(b); this.bits = []; for (let i = 0; i < this.n; i++) this.d[i * W + 7] = 0; this.b.clearUpdateRanges(); this.b.needsUpdate = true; this.dirty = 0; }
  dispose() { this.clear(); this.scene.remove(this.pt); this.pt.geometry.dispose(); this.m.dispose(); }
}
const _z = new V3(), _q0 = (x, y, z) => _z.set(x, y, z), chipGeo = new THREE.BoxGeometry(1, 1, 1), chipM = {};
const chipMat = (c) => (chipM[c] ||= new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 }));

// ---------- 排気の煙 ----------
// 機体の排気管(spec.eng.pipes)から、エンジンの調子に合わせた煙を出す。lvl:設定の「煙」(0〜2)
const e0 = new V3(), e1 = new V3(), e2 = new V3();
export function exhaust(fx, S, dt, lvl = 1, vel = S.vel) {
  const E = S.spec.eng; if (!E) return; const jet = E.jet, V = vel.length(), back = e1.set(0, 0, 1).applyQuaternion(S.q);
  E.pipes.forEach((p, j) => {
    const e = S.en[E.n > 1 ? j : 0], hurt = S.dmg?.eng[E.n > 1 ? j : 0] || 0, np = E.n > 1 ? 1 : E.pipes.length, K = [0.55, 1, 2.2][lvl], den = [0.7, 1, 1.9][lvl]; let r = 0, c = '#eee9de', a = 0, s = 1, life = 4.2;
    if (e.run) { const cold = Math.max(0, 1 - e.oilT / 55); if (jet) { r = (6 + V / 5) * den; a = (0.04 + e.pf * 0.06) * K; c = '#8f8a86'; life = 1.3; s = 0.7; } else { r = Math.max(8 + 8 * e.pf, V / 1.4) / Math.sqrt(np) * den; a = (0.17 + 0.13 * e.pf + cold * 0.08 + (E.radial ? 0.03 : 0)) * K; s = (0.4 + e.pf * 0.12 + (E.radial ? 0.08 : 0)) * (0.7 + K * 0.3); life = (1.1 + e.pf * 0.5) * (0.6 + K * 0.4); } }
    if (hurt > 0.3 && (e.run || S.t - (S.hitT ?? -99) < 40)) { r = Math.max(r, 12 + V / 1.6); a = 0.55 + 0.35 * hurt; c = hurt > 0.7 ? '#2b2826' : '#5d5752'; s = 1.2; life = 3.2; }
    if (!r) return; e['sm' + j] = (e['sm' + j] || 0) + r * dt; const n = Math.min(16, Math.floor(e['sm' + j])); e['sm' + j] -= Math.floor(e['sm' + j]); if (!n) return; const at = e0.set(p[0], p[1], p[2]).applyQuaternion(S.q).add(S.pos), wash = jet ? 26 * e.pf + 4 : 3 + e.pf * 9;
    for (let i = 0; i < n; i++) { const u = (i + R()) / n; e2.copy(vel).multiplyScalar(0.12).addScaledVector(back, wash * (V > 12 ? 0.35 : 1)); e2.x += (R() - 0.5) * 1.1; e2.y += (R() - 0.3) * 1.0; e2.z += (R() - 0.5) * 1.1; _p.copy(at).addScaledVector(vel, -u * dt); fx.put(_p, e2, { c, a: a * (0.75 + R() * 0.5), s0: 0.3 * s, s1: (2.5 + R() * 1.5) * s, life: life * (0.75 + R() * 0.5), drag: 1.5, age: u * dt }); }
  });
}
// 始動の「ばふん」
export function puff(fx, S, i, k = 1) { const E = S.spec.eng; if (!E || E.jet) return; const back = e1.set(0, 0, 1).applyQuaternion(S.q); E.pipes.forEach((p, j) => { if (E.n > 1 && j !== i) return; e0.set(p[0], p[1], p[2]).applyQuaternion(S.q).add(S.pos); e2.copy(back).multiplyScalar(4 * k); fx.burst(e0, Math.round(9 * k), { c: E.radial ? '#dfe3ea' : '#e9e4da', a: 0.4, s0: 0.3, s1: 2.6 * k, life: 2.8, sp: 1.6, up: 1, v: e2, drag: 1.3, area: 0.3 }); }); }
