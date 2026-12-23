// 地形:高さを計算 → 雨水でけずる(浸食)→ 滑走路をならす → 日かげを焼きこむ → 網目にする。水面もここ
import * as THREE from 'three';
import { Noise, clamp, smooth, lerp, rng } from './util.js';
import { mat, U, ATMO } from './render.js';

export const HALF = 8000, N = 512, CELL = (HALF * 2) / N; // 16km四方を31mの網目で
const ON = 96, OH = 30000, OC = (OH * 2) / ON;          // その外がわ(遠くの山なみ)は粗く
const CH = 32;                                            // 1区画の網目の数

export class Terrain {
  constructor(course) { this.course = course; this.noise = new Noise(course.seed); }
  async generate(tick = async () => {}) {
    const c = this.course, n = this.noise, W = N + 1, h = this.h = new Float32Array(W * W);
    for (let j = 0; j < W; j++) { for (let i = 0; i < W; i++) h[j * W + i] = c.height(-HALF + i * CELL, -HALF + j * CELL, n); if (j % 128 === 0) await tick('山をもりあげています'); }
    await tick('雨と川が、谷をけずっています');
    if (c.erode) erode(h, W, c.erode, c.seed);
    const o = this.o = new Float32Array((ON + 1) * (ON + 1));
    for (let j = 0; j <= ON; j++) for (let i = 0; i <= ON; i++) o[j * (ON + 1) + i] = c.height(-OH + i * OC, -OH + j * OC, n);
    this.flatten();
    await tick('日かげと、しめった土の色をぬっています');
    this.normals();
  }
  flatten() {
    const h = this.h, W = N + 1, c = this.course;
    for (const s of c.strips) {
      s.dx = Math.sin(s.ang * Math.PI / 180); s.dz = -Math.cos(s.ang * Math.PI / 180);
      if (s.h === undefined) { let a = 0; for (let k = -5; k <= 5; k++) a += this.heightAt(s.x + s.dx * k * s.len / 10, s.z + s.dz * k * s.len / 10); s.h = Math.max(s.min ?? 9, a / 11); }
      const L = s.len / 2 + 70;
      for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
        const x = -HALF + i * CELL - s.x, z = -HALF + j * CELL - s.z, al = Math.abs(x * s.dx + z * s.dz), ac = Math.abs(x * s.dz - z * s.dx), k = j * W + i;
        // 進入する方向の高い山はけずる
        const out = Math.max(0, al - L); if (ac < 750 && out < 3600) { const cap = s.h + 2 + out * 0.045 + Math.max(0, ac - 130) * 0.32; if (h[k] > cap) h[k] = cap + (h[k] - cap) * smooth(2600, 3600, out); }
        const t = smooth(230, 52, Math.max(ac - 26, 0) + 0) * smooth(230, 0, out); if (t > 0) h[k] = lerp(h[k], s.h, t);
      }
    }
    for (const f of c.flats || []) for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const d = Math.hypot(-HALF + i * CELL - f[0], -HALF + j * CELL - f[1]); if (d < f[2] * 1.7) h[j * W + i] = lerp(h[j * W + i], f[3], smooth(f[2] * 1.7, f[2], d));
    }
  }
  heightAt(x, z) { // 網目とまったく同じ高さを返す
    let g = this.h, n = N, half = HALF, cell = CELL;
    if (Math.abs(x) >= HALF || Math.abs(z) >= HALF) { g = this.o; n = ON; half = OH; cell = OC; x = clamp(x, -OH, OH - 1); z = clamp(z, -OH, OH - 1); }
    const fx = (x + half) / cell, fz = (z + half) / cell, i = Math.min(fx | 0, n - 1), j = Math.min(fz | 0, n - 1), u = fx - i, v = fz - j, W = n + 1, k = j * W + i;
    const a = g[k], b = g[k + 1], c = g[k + W], d = g[k + W + 1];
    return u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
  }
  surface(x, z) { return Math.max(0, this.heightAt(x, z)); } // 水面もふくむ
  slopeAt(x, z, e = 25) { const a = (this.heightAt(x + e, z) - this.heightAt(x - e, z)) / (2 * e), b = (this.heightAt(x, z + e) - this.heightAt(x, z - e)) / (2 * e); return [a, b, Math.hypot(a, b)]; }
  shadeAt(x, z) { const i = clamp(Math.round((x + HALF) / CELL), 0, N), j = clamp(Math.round((z + HALF) / CELL), 0, N); return this.shade ? this.shade[j * (N + 1) + i] : 1; }
  normals() {
    const W = N + 1, h = this.h, sl = this.sl = new Float32Array(W * W), ao = this.ao = new Float32Array(W * W);
    const B = blur(h, W, 5), B2 = blur(B, W, 14);
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i, a = h[k + (i < N ? 1 : 0)] - h[k - (i > 0 ? 1 : 0)], b = h[k + (j < N ? W : 0)] - h[k - (j > 0 ? W : 0)];
      sl[k] = Math.hypot(a, b) / (2 * CELL); ao[k] = (h[k] - B[k]) / 60 + (B[k] - B2[k]) / 220;
    }
  }
  bakeShade() { // 太陽から見て山のかげになる所を調べる
    const W = N + 1, h = this.h, s = U.uSun.value, sh = this.shade = new Float32Array(W * W), hz = Math.hypot(s.x, s.z) || 1e-3, dx = s.x / hz, dz = s.z / hz, tn = s.y / hz;
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const y = h[j * W + i]; let m = 1;
      for (let q = 1.2, st = 1; q < 170; st *= 1.09, q += st) {
        const x = i + dx * q, z = j + dz * q; if (x < 0 || z < 0 || x >= N || z >= N) break;
        const d = q * CELL, need = y + d * tn; if (need > 2600) break;
        const k = (z | 0) * W + (x | 0), fu = x - (x | 0), fv = z - (z | 0), hh = (h[k] * (1 - fu) + h[k + 1] * fu) * (1 - fv) + (h[k + W] * (1 - fu) + h[k + W + 1] * fu) * fv;
        m = Math.min(m, 1 - (hh - need) / (d * 0.05 + 6)); if (m <= 0) { m = 0; break; }
      }
      sh[j * W + i] = clamp(m);
    }
  }
  build(scene) {
    this.bakeShade();
    const c = this.course, W = N + 1, h = this.h, C = new Uint8Array(W * W * 4), n = this.noise, tex = new Uint16Array(W * W * 4), T = this.sky = U.uSunC.value, hf = THREE.DataUtils.toHalfFloat;
    const s = U.uSun.value, L = [T.r * 1.7, T.g * 1.7, T.b * 1.7], A = U.uZen.value, H = U.uHor.value;
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i, x = -HALF + i * CELL, z = -HALF + j * CELL, a = clamp(0.92 + this.ao[k] * 0.85, 0.5, 1.22);
      const col = c.paint({ x, z, h: h[k], s: this.sl[k], n: n.fbm(x / 420, z / 420, 3), m: n.n(x / 70, z / 70), c: this.ao[k] });
      const nx = -(h[k + (i < N ? 1 : 0)] - h[k - (i ? 1 : 0)]) / (2 * CELL), nz = -(h[k + (j < N ? W : 0)] - h[k - (j ? W : 0)]) / (2 * CELL), il = 1 / Math.sqrt(nx * nx + nz * nz + 1), dl = Math.max(0, (nx * s.x + s.y + nz * s.z) * il) * this.shade[k];
      for (let q = 0; q < 3; q++) { const v = clamp(col[q] * a, 0, 1); C[k * 4 + q] = Math.sqrt(v) * 255; tex[k * 4 + q] = hf(v * (L[q] * dl / Math.PI * 1.9 + (A.getComponent?.(q) ?? [A.r, A.g, A.b][q]) * 0.45 + [H.r, H.g, H.b][q] * 0.25)); }
      C[k * 4 + 3] = this.shade[k] * 255; tex[k * 4 + 3] = hf(h[k]);
    }
    this.colors = C;
    const t = this.tex = new THREE.DataTexture(tex, W, W, THREE.RGBAFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
    this.group = new THREE.Group(); scene.add(this.group);
    this.mat = this.makeMat();
    // 近い所ほど細かい網目(3段階)。索引は全部の区画で共通
    const V = CH + 1, idx = [1, 2, 4, 8].map((st) => {
      const I = [], id = (a, b) => b * V + a;
      for (let b = 0; b < CH; b += st) for (let a = 0; a < CH; a += st) { const p = id(a, b), q = id(a + st, b), r = id(a, b + st), w = id(a + st, b + st); I.push(p, r, q, q, r, w); }
      const S = V * V; // すき間かくしのスカート
      const edge = (f, g) => { for (let a = 0; a < CH; a += st) { const p = f(a), q = f(a + st), P2 = g(a), Q2 = g(a + st); I.push(p, q, P2, q, Q2, P2); } };
      edge((a) => id(a, 0), (a) => S + a); edge((a) => id(a, CH), (a) => S + V + a); edge((a) => id(0, a), (a) => S + V * 2 + a); edge((a) => id(CH, a), (a) => S + V * 3 + a);
      return new THREE.BufferAttribute(new Uint16Array(I), 1);
    });
    this.chunks = [];
    for (let cj = 0; cj < N / CH; cj++) for (let ci = 0; ci < N / CH; ci++) {
      const cnt = V * V + V * 4, P = new Float32Array(cnt * 3), K = new Uint8Array(cnt * 4); let mn = 1e9, mx = -1e9;
      const put = (o, a, b, dn) => { const i = ci * CH + a, j = cj * CH + b, k = j * W + i; P[o * 3] = -HALF + i * CELL; P[o * 3 + 1] = h[k] - dn; P[o * 3 + 2] = -HALF + j * CELL; for (let q = 0; q < 4; q++) K[o * 4 + q] = C[k * 4 + q]; if (!dn) { mn = Math.min(mn, h[k]); mx = Math.max(mx, h[k]); } };
      for (let b = 0; b < V; b++) for (let a = 0; a < V; a++) put(b * V + a, a, b, 0);
      for (let a = 0; a < V; a++) { put(V * V + a, a, 0, 45); put(V * V + V + a, a, CH, 45); put(V * V + V * 2 + a, 0, a, 45); put(V * V + V * 3 + a, CH, a, 45); }
      if (mx < -25) continue; // 深い海の底は描かない
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aC', new THREE.BufferAttribute(K, 4, true)); g.setIndex(idx[2]);
      const cx = -HALF + (ci + 0.5) * CH * CELL, cz = -HALF + (cj + 0.5) * CH * CELL; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, (mn + mx) / 2, cz), Math.hypot(CH * CELL * 0.71, (mx - mn) / 2 + 45));
      const m = new THREE.Mesh(g, this.mat); m.receiveShadow = true; m.matrixAutoUpdate = false; this.group.add(m); this.chunks.push({ m, cx, cz, y: (mn + mx) / 2, l: 2 });
    }
    this.idx = idx;
    this.outer(c, n); this.water(scene);
  }
  outer(c, n) {
    const W = ON + 1, P = [], K = [], I = [], o = this.o, lim = HALF / OC;
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const x = -OH + i * OC, z = -OH + j * OC, k = j * W + i, inn = Math.abs(x) < HALF + 10 && Math.abs(z) < HALF + 10, y = o[k];
      const sl = Math.hypot(o[Math.min(k + 1, W * W - 1)] - o[Math.max(0, k - 1)], o[Math.min(k + W, W * W - 1)] - o[Math.max(0, k - W)]) / (2 * OC);
      const col = c.paint({ x, z, h: y, s: sl * 1.5, n: n.fbm(x / 420, z / 420, 2), m: 0, c: 0 });
      P.push(x, inn ? y - 160 : y, z); K.push(...col.map((v) => Math.sqrt(clamp(v)) * 255), 255);
      const mid = ON / 2; if (i < ON && j < ON && !(i >= mid - lim + 1 && i < mid + lim - 1 && j >= mid - lim + 1 && j < mid + lim - 1)) I.push(k, k + W, k + 1, k + 1, k + W, k + W + 1);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aC', new THREE.BufferAttribute(new Uint8Array(K), 4, true)); g.setIndex(I);
    const m = new THREE.Mesh(g, this.mat); m.frustumCulled = false; this.group.add(m);
  }
  makeMat() {
    const u = { uCS: { value: this.course.cloudShade ?? 0.5 }, uGr: { value: this.course.grain ?? 1 } };
    return mat({
      lambert: true, uniforms: u,
      vHead: 'attribute vec4 aC; flat varying vec3 vCf; varying vec4 vCs;', vert: 'vCf=aC.rgb; vCs=aC;',
      fHead: 'flat varying vec3 vCf; varying vec4 vCs; uniform float uCS,uGr; float gCl;',
      frag: `vec3 tb=mix(vCs.rgb,vCf,.6*smoothstep(1.5,9.,vLp.y)); tb*=tb;
        vec3 gn=normalize(cross(dFdx(vLp),dFdy(vLp))); float st=smoothstep(.55,.85,1.-abs(gn.y)+.25);
        vec2 q=vLp.xz; float dd=length(vFv);
        float a1=texture2D(uNoise,q/61.).r,a2=texture2D(uNoise,q/9.).r,a3=texture2D(uNoise,q/370.).r,a4=texture2D(uNoise,q/2.3).g;
        vec2 cq=vec2(q.x+q.y,vLp.y*2.4)/90.; float s1=texture2D(uNoise,cq.yx*vec2(1.,.35)).b, s2=texture2D(uNoise,cq*3.).r;
        float g1=(a1-.5)*.5+(a2-.5)*.55*smoothstep(1500.,100.,dd)+(a4-.5)*.22*smoothstep(160.,10.,dd)+(a3-.5)*.42;
        float g2=(s1-.5)*.55+(s2-.5)*.6;
        tb*=max(.2,1.+mix(g1,g2,st)*uGr);
        // 草地のむら:かれ草の黄み、しめった所の濃い緑、ところどころの土。水ぎわは、ぬれた砂から かわいた砂へ
        float gr=clamp((tb.g-max(tb.r*.82,tb.b))*9.,0.,1.)*(1.-st); float dr=smoothstep(.5,.72,a3*.55+a1*.45),wt=smoothstep(.5,.3,a1*.6+a3*.4),so=smoothstep(.67,.8,a2*.45+a1*.55)*smoothstep(2600.,500.,dd);
        tb=mix(tb,tb*vec3(1.42,1.06,.62),dr*gr*.6); tb=mix(tb,tb*vec3(.6,.82,.7),wt*gr*.7); tb=mix(tb,vec3(.29,.2,.11),so*gr*.42);
        float sh=smoothstep(5.5,1.2,vLp.y+(a2-.5)*3.+(a1-.5)*4.)*step(-.5,vLp.y)*(1.-st); tb=mix(tb,mix(vec3(.52,.42,.27),tb,.35)*(.82+.4*a4),sh*.75); tb*=mix(.6,1.,smoothstep(.1,1.5,vLp.y+(a2-.5)));
        gCl=1.-uCS*smoothstep(.5,.68,texture2D(uNoise,q/8800.+uTime*vec2(.0009,.0004)).r);
        diffuseColor.rgb=tb;`,
      fragLight: 'reflectedLight.directDiffuse*=vCs.a*gCl;',
    });
  }
  water(scene) {
    const c = this.course, w = c.water || {};
    const m = this.waterMat = new THREE.ShaderMaterial({
      uniforms: { ...U, uMap: { value: this.tex }, uHalf: { value: HALF + CELL / 2 }, uDeep: { value: new THREE.Color(w.deep || '#0d4a63') }, uShal: { value: new THREE.Color(w.shallow || '#5fc0b4') }, uWave: { value: w.wave ?? 1 }, uDepth: { value: w.clear ?? 14 }, uIce: { value: w.ice ?? 0 } },
      vertexShader: 'varying vec3 vW,vFv; void main(){ vec4 p=modelMatrix*vec4(position,1.); vW=p.xyz; vec4 v=viewMatrix*p; vFv=v.xyz; gl_Position=projectionMatrix*v; }',
      fragmentShader: `varying vec3 vW,vFv; uniform sampler2D uMap; uniform vec3 uDeep,uShal; uniform float uHalf,uWave,uDepth,uIce; ${ATMO}
      vec2 uvOf(vec2 p){ return p/(2.*uHalf)+.5; }
      float wv(vec2 p){ return texture2D(uNoise,p/83.+uTime*vec2(.010,.006)).r+.55*texture2D(uNoise,p/31.-uTime*vec2(.014,.019)).r+.2*texture2D(uNoise,p/9.+uTime*vec2(.05,.03)).r; }
      void main(){
        float dist=length(vFv); vec3 V=normalize(cameraPosition-vW); vec2 p=vW.xz; vec2 uv=uvOf(p);
        bool inn=max(abs(uv.x-.5),abs(uv.y-.5))<.498; float gh=inn?texture2D(uMap,uv).a:-60.; float dep=max(0.,-gh);
        float e=max(1.2,dist*.004); float w0=wv(p); vec2 g=vec2(wv(p+vec2(e,0.))-w0,wv(p+vec2(0.,e))-w0)/e;
        g+=(texture2D(uNoise,p/640.+uTime*.001).rg-.5)*.03;
        vec3 N=normalize(vec3(-g.x*2.1*uWave,1.,-g.y*2.1*uWave));
        float fr=.02+.98*pow(1.-max(dot(N,V),0.),5.); fr=min(fr,.86);
        vec3 R=reflect(-V,N); R.y=abs(R.y)+.012; R=normalize(R);
        vec3 rc=skyBase(R);
        // 山の映りこみ:反射した光の道すじが山にぶつかるか調べる
        vec3 Rm=normalize(mix(R,vec3(reflect(-V,vec3(0.,1.,0.))),.55)); float t=45.; float hit=0.; vec3 hc=vec3(0.);
        for(int i=0;i<15;i++){ vec3 q=vW+Rm*t; vec2 u2=uvOf(q.xz); if(max(abs(u2.x-.5),abs(u2.y-.5))>.497) break; vec4 m=texture2D(uMap,u2); if(m.a>q.y){ hit=smoothstep(0.,30.,m.a-q.y+6.); float hz=1.-exp(-t*uFog.x*1.0-t*uFog.z); hc=mix(m.rgb,rc,hz); break; } t*=1.42; }
        rc=mix(rc,hc,hit*.85);
        float sunV=1.-hit; vec3 H=normalize(V+uSun); 
        float gl=pow(max(dot(N,H),0.),420.)*2.6+pow(max(dot(N,H),0.),70.)*.10;
        float lit=clamp(uSun.y*2.2+.25,0.,1.); vec3 amb=(uHor*.4+uZen*.6)+uSunC*lit*.42;
        vec3 body=mix(uShal,uDeep,1.-exp(-dep/uDepth))*amb;
        float sss=pow(max(dot(-V,uSun),0.),3.)*max(w0-.85,0.)*.5; body+=uShal*uSunC*sss*.5;
        // 波打ちぎわの泡
        float fo=0.; if(inn){ float k=texture2D(uNoise,p/17.+uTime*.02).r; float b=sin(dep*2.1-uTime*1.1+k*6.)*.5+.5; fo=smoothstep(3.4,0.,dep)*smoothstep(.42,.75,b*.55+k*.55); }
        float cap=smoothstep(1.17,1.36,w0)*.22*uWave*smoothstep(3200.,300.,dist);
        vec3 col=mix(body,rc,fr)+uSunC*gl*sunV; col=mix(col,amb*.95,clamp(fo*.8+cap,0.,1.));
        if(uIce>0.){ float ic=texture2D(uNoise,p/900.).r*.6+texture2D(uNoise,p/140.).r*.4; float cr=texture2D(uNoise,p/260.).a; float k=smoothstep(.47,.5,ic)*smoothstep(.10,.16,cr)*uIce; float sn=.8+.3*texture2D(uNoise,p/40.).r; col=mix(col,vec3(.78,.86,.95)*amb*sn*1.15+uSunC*pow(max(dot(N,H),0.),40.)*.05,k); }
        gl_FragColor=vec4(atmo(col,vFv),1.); }`,
    });
    // 自機のまわりは細かく、遠くは粗い円盤
    const g = new THREE.RingGeometry(0.1, 38000, 48, 14); g.rotateX(-Math.PI / 2);
    const s = this.sea = new THREE.Mesh(g, m); s.frustumCulled = false; scene.add(s);
  }
  update(cam) {
    const p = cam.position; this.sea.position.set(p.x, 0, p.z);
    for (const c of this.chunks) { const d = Math.max(0, Math.hypot(c.cx - p.x, c.cz - p.z, c.y - p.y) - 350), l = d < 900 ? 0 : d < 2600 ? 1 : d < 6500 ? 2 : 3; if (l !== c.l) { c.l = l; c.m.geometry.setIndex(this.idx[l]); } }
  }
  dispose(scene) { scene.remove(this.group, this.sea); this.group.traverse((o) => o.geometry?.dispose()); this.mat.dispose(); this.waterMat.dispose(); this.tex.dispose(); }
}
function blur(h, W, r) {
  const t = new Float32Array(h.length), o = new Float32Array(h.length);
  const go = (src, dst, a, b) => { for (let j = 0; j < W; j++) { let s = 0, n = 0; for (let i = -r; i < W; i++) { if (i + r < W) { s += src[j * a + (i + r) * b]; n++; } if (i - r - 1 >= 0) { s -= src[j * a + (i - r - 1) * b]; n--; } if (i >= 0) dst[j * a + i * b] = s / n; } } };
  go(h, t, W, 1); go(t, o, 1, W); return o;
}
// 雨つぶをたくさん落として、流れた道をけずる
function erode(h, W, { drops = 90000, power = 1 }, seed) {
  const r = rng(seed * 3 + 1), BR = []; let bs = 0;
  for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) { const w = 2.6 - Math.hypot(x, y); if (w > 0) { BR.push([y * W + x, w]); bs += w; } }
  for (const b of BR) b[1] /= bs;
  for (let q = 0; q < drops; q++) {
    let x = 3 + r() * (W - 7), y = 3 + r() * (W - 7), dx = 0, dy = 0, v = 1, wa = 1, sed = 0;
    for (let k = 0; k < 42; k++) {
      const i = x | 0, j = y | 0, u = x - i, w = y - j, o = j * W + i, a = h[o], b = h[o + 1], c = h[o + W], d = h[o + W + 1];
      const gx = (b - a) * (1 - w) + (d - c) * w, gy = (c - a) * (1 - u) + (d - b) * u, H = (a * (1 - u) + b * u) * (1 - w) + (c * (1 - u) + d * u) * w;
      if (H < -6) break;
      dx = dx * 0.12 - gx * 0.88; dy = dy * 0.12 - gy * 0.88; const l = Math.hypot(dx, dy); if (l < 1e-4) break; dx /= l; dy /= l;
      x += dx; y += dy; if (x < 3 || y < 3 || x > W - 4 || y > W - 4) break;
      const i2 = x | 0, j2 = y | 0, u2 = x - i2, w2 = y - j2, o2 = j2 * W + i2, H2 = (h[o2] * (1 - u2) + h[o2 + 1] * u2) * (1 - w2) + (h[o2 + W] * (1 - u2) + h[o2 + W + 1] * u2) * w2, dh = H2 - H;
      const cap = Math.max(-dh, 0.4) * v * wa * 0.55 * power;
      if (sed > cap || dh > 0) { const dep = dh > 0 ? Math.min(dh, sed) : (sed - cap) * 0.25; sed -= dep; h[o] += dep * (1 - u) * (1 - w); h[o + 1] += dep * u * (1 - w); h[o + W] += dep * (1 - u) * w; h[o + W + 1] += dep * u * w; }
      else { const er = Math.min((cap - sed) * 0.3, -dh); for (const [b2, bw] of BR) h[o + b2] -= er * bw; sed += er; }
      v = Math.sqrt(Math.max(0.1, v * v * 0.9 - dh * 0.05)); v = Math.min(v, 4); wa *= 0.965;
    }
  }
}
