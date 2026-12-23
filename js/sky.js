// 空:時間帯ごとの色、太陽・月・星・オーロラ、入道雲
import * as THREE from 'three';
import { U, ATMO, mat, setU } from './render.js';
import { hex, rng, DEG, clamp, damp } from './util.js';

// 時間帯。el:太陽の高さ az:向き zen:天頂 hor:地平線 glow:夕やけ色 sun:日ざしの強さ hemi:空と地面からの光
export const TIMES = {
  asa: { name: '朝', el: 13, zen: '#3c73b0', hor: '#f0d3bd', glow: [1.0, 0.52, 0.26], sun: [3.5, 2.75, 2.0], hemi: ['#a9c4e4', '#7c6a58', 0.95], night: 0, haze: 1.5, expo: 1.0 },
  hiru: { name: '昼', el: 47, zen: '#2a69b4', hor: '#c3dfea', glow: [0.42, 0.36, 0.24], sun: [3.9, 3.6, 3.1], hemi: ['#a8cdf0', '#8a7a5c', 1.05], night: 0, haze: 0.85, expo: 0.92 },
  yuu: { name: '夕', el: 7, zen: '#3d4c8c', hor: '#eda883', glow: [1.7, 0.62, 0.2], sun: [4.2, 2.1, 0.95], hemi: ['#8f8fc4', '#8a5a4a', 0.95], night: 0.25, haze: 1.4, expo: 1.02 },
  yoru: { name: '夜', el: 34, zen: '#070d24', hor: '#1f3158', glow: [0.05, 0.08, 0.14], sun: [0.42, 0.56, 0.86], hemi: ['#33497c', '#1c2236', 0.55], night: 1, haze: 0.8, expo: 1.45 },
};

export class Sky {
  constructor(scene, renderer) {
    this.scene = scene; this.renderer = renderer;
    this.uAur = { value: 0 }; this.uCir = { value: 0.5 };
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), this.domeMat()); this.dome.scale.setScalar(38000); this.dome.frustumCulled = false; this.dome.renderOrder = -10;
    scene.add(this.dome);
    const s = this.sun = new THREE.DirectionalLight(0xffffff, 1); s.castShadow = true; s.shadow.mapSize.set(2048, 2048);
    s.shadow.camera.near = 10; s.shadow.camera.far = 2600; s.shadow.bias = -0.00008; s.shadow.normalBias = 0.1;
    scene.add(s, s.target);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1); scene.add(this.hemi);
    this.pm = new THREE.PMREMGenerator(renderer);
    this.clouds = new THREE.Group(); scene.add(this.clouds);
    this.cloudGeos = [1, 2, 3].map(cloudGeo);
    this.cloudMat = mat({
      lambert: true, color: 0xffffff, flat: false,
      frag: `float cd=length(vFv); float cn=texture2D(uNoise,vLp.xy*1.1+vLp.zx*.7).r-.5; float dz=texture2D(uNoise,gl_FragCoord.xy/256.).g; if(smoothstep(40.,330.,cd)<dz) discard; float ed=abs(dot(normalize(vFv),normalize(vNormal))); if(smoothstep(.02,.42,ed+cn*.5)<dz) discard;
        diffuseColor.rgb*=mix(vec3(.74,.78,.88),vec3(1.05),smoothstep(-.35,.45,vLp.y+cn*.3))*1.1;`,
      fragEnd: `vec3 cw=normalize(mat3(uCamW)*vFv); float bk=pow(max(dot(cw,uSun),0.),5.);
        gl_FragColor.rgb+=uSunC*bk*.16*(1.-.6*smoothstep(-.2,.5,-vLp.y)); gl_FragColor.rgb+=mix(uHor,uZen,.35)*.42+uSunC*.05;`,
    });
  }
  domeMat() {
    const m = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: { ...U, uAur: this.uAur, uCir: this.uCir },
      vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
      fragmentShader: `varying vec3 vD; uniform float uAur,uCir; ${ATMO}
      float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
      void main(){
        vec3 d=normalize(vD); vec3 c=skyBase(d); float s=max(dot(d,uSun),0.);
        if(d.y<0.) c=mix(c,uHor*.8,min(1.,-d.y*4.));
        // 太陽・月
        float disc=smoothstep(uNight>.6?.99985:.99978,uNight>.6?.9999:.99990,s);
        if(uNight>.6){ float cr=texture2D(uNoise,d.xy*30.).r; c+=vec3(1.7,1.8,2.)*disc*(.7+.6*cr)+vec3(.12,.17,.28)*pow(s,300.); }
        else c+=uSunC*(disc*9.+pow(s,1200.)*1.2);
        // 星
        if(uNight>.4){ vec3 g=d*190.; vec3 id=floor(g); float r=h31(id); if(r>.985){ vec3 o=fract(g)-.5; float b=(r-.985)*66.; c+=vec3(.9,.95,1.1)*smoothstep(.22,.0,length(o))*b*1.6*(.7+.3*sin(uTime*3.+r*900.))*smoothstep(.02,.25,d.y); }
          float mw=exp(-pow(dot(d,normalize(vec3(.5,.35,.75)))*3.2,2.)); c+=vec3(.05,.06,.1)*mw*texture2D(uNoise,d.xz*1.6).r*1.5; }
        // うすい高い雲
        if(d.y>.01){ vec2 p=d.xz/(d.y+.16); float a=texture2D(uNoise,p*vec2(.05,.13)+uTime*.0004).r, b=texture2D(uNoise,p*vec2(.21,.5)+a*.3).r;
          float k=smoothstep(.5,.86,a*.68+b*.4)*smoothstep(.0,.28,d.y)*uCir; c=mix(c,(uHor*.75+uSunC*(.10+.28*pow(s,5.)))*(1.-uNight*.5)+.03,k*.75); }
        // オーロラ
        if(uAur>0. && d.y>.03){ vec3 a=vec3(0.); float j=h31(vec3(gl_FragCoord.xy,1.));
          for(int i=0;i<18;i++){ float hh=.55+(float(i)+j)*.055; vec2 p=d.xz/d.y*hh; float w=texture2D(uNoise,p*.045+vec2(uTime*.0011,0.)).r; float l=abs(texture2D(uNoise,p*.021+w*.13+uTime*.0004).r-.5);
            float ray=.45+.9*texture2D(uNoise,vec2(p.x*.5+p.y*.3+w*2.,uTime*.004)).r; float q=float(i)/18.;
            a+=mix(vec3(.12,1.,.5),vec3(.6,.2,.9),q*q*1.1)*smoothstep(.055,.0,l)*ray*exp(-q*2.6); }
          c+=a*.13*uAur*smoothstep(.03,.3,d.y); }
        gl_FragColor=vec4(c,1.); }`,
    });
    return m;
  }
  // 時間帯とコースの色あいを反映
  set(time, course) {
    const t = this.t = { ...TIMES[time], ...(course.tint?.[time] || {}) }; this.time = time;
    const el = t.el * DEG, az = (course.sunAz ?? 250) * DEG;
    U.uSun.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
    U.uSunC.value.setRGB(...t.sun).multiplyScalar(0.55); U.uZen.value.setRGB(...hex(t.zen)); U.uHor.value.setRGB(...hex(t.hor)); U.uGlow.value.setRGB(...t.glow);
    U.uNight.value = t.night; const f = course.fog || [0.00007, 0.0035, 0.000012];
    U.uFog.value.set(f[0] * t.haze, f[1], f[2]);
    this.sun.color.setRGB(...t.sun); this.sun.intensity = 1;
    this.hemi.color.setRGB(...hex(t.hemi[0])); this.hemi.groundColor.setRGB(...hex(t.hemi[1])); this.hemi.intensity = t.hemi[2] * 1.5;
    this.uAur.value = time === 'yoru' ? course.aurora ?? 0 : 0; this.uCir.value = course.cirrus ?? 0.7;
    // まわりの映りこみ(金属・ガラス用)
    const s = new THREE.Scene(), d = new THREE.Mesh(this.dome.geometry, this.dome.material); d.scale.setScalar(50); d.frustumCulled = false; s.add(d);
    const g = new THREE.Mesh(new THREE.CircleGeometry(40, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(...hex(t.hemi[1])).multiplyScalar(0.35 * t.hemi[2]) })); g.rotation.x = -Math.PI / 2; g.position.y = -3; s.add(g);
    U.uCamW.value.identity(); this.env?.dispose(); this.env = this.pm.fromScene(s, 0, 0.1, 100);
    this.scene.environment = this.env.texture; this.scene.environmentIntensity = 0.55;
    this.makeClouds(course);
  }
  makeClouds(course) {
    this.clouds.clear();
    const [lo, hi, n, sz] = course.clouds || [900, 1700, 70, 1], r = rng(course.seed + 5), D = new THREE.Object3D();
    this.cloudR = 13000; this.cloudList = [];
    const per = [[], [], []];
    for (let i = 0; i < n; i++) per[i % 3].push([(r() - 0.5) * 26000, lo + r() * (hi - lo), (r() - 0.5) * 26000, (260 + r() * r() * 620) * sz, r() * 6.3, 0.42 + r() * 0.3]);
    per.forEach((l, k) => {
      const m = new THREE.InstancedMesh(this.cloudGeos[k], this.cloudMat, l.length); m.frustumCulled = false;
      l.forEach((c, i) => { D.position.set(c[0], c[1], c[2]); D.rotation.y = c[4]; D.scale.set(c[3], c[3] * c[5], c[3] * 0.8); D.updateMatrix(); m.setMatrixAt(i, D.matrix); this.cloudList.push(c); });
      this.clouds.add(m);
    });
  }
  // カメラが雲の中にいる度合い 0〜1
  inCloud(p) {
    let w = 0;
    for (const c of this.cloudList) { const dx = (p.x - c[0] - this.clouds.position.x) / c[3], dy = (p.y - c[1]) / (c[3] * c[5]), dz = (p.z - c[2] - this.clouds.position.z) / (c[3] * 0.8); const d = dx * dx + dz * dz + dy * dy; if (d < 0.8) w = Math.max(w, clamp((0.8 - d) * 2.2)); }
    return w;
  }
  update(cam, focus, dt, alt) {
    U.uTime.value += dt; this.dome.position.copy(cam.position);
    // 影は自機のまわりだけ、くっきり
    const R = this._r = damp(this._r || 160, this.near ? 24 : clamp(42 + alt * 0.95, 46, 520), 1.5, dt), c = this.sun.shadow.camera;
    if (Math.abs(c.right - R) > R * 0.06) { c.left = c.bottom = -R; c.right = c.top = R; c.updateProjectionMatrix(); this.sun.shadow.normalBias = R / 700; }
    const s = U.uSun.value; this.sun.target.position.copy(focus); this.sun.position.copy(focus).addScaledVector(s, 1300);
  }
}
function cloudGeo(seed) {
  const r = rng(seed * 77), P = [], B = [], NN = [];
  const n = 9 + seed * 2;
  for (let i = 0; i < n; i++) { const a = r() * 6.28, q = Math.sqrt(r()) * 0.75, s = 0.44 - q * 0.26 + r() * 0.12; B.push([Math.cos(a) * q, (r() * 0.45 - 0.1) * (1 - q), Math.sin(a) * q * 0.75, s]); }
  B.push([0, 0.18, 0, 0.5], [0.3, 0.05, 0.1, 0.42], [-0.32, 0.02, -0.08, 0.4]);
  for (const b of B) {
    const g = new THREE.IcosahedronGeometry(b[3], 3), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const k = 1 + 0.11 * Math.sin(x * 17 + seed + b[0] * 9) * Math.sin(y * 15 + b[2] * 7) + 0.07 * Math.sin(z * 23 + x * 9);
      x = x * k + b[0]; y = y * k + b[1]; z = z * k + b[2]; if (y < -0.12) y = -0.12 + (y + 0.12) * 0.22; P.push(x, y, z); const nx = x - b[0], ny = y - b[1] + 0.06, nz = z - b[2], nl = Math.hypot(nx, ny, nz) || 1; NN.push(nx / nl, ny / nl, nz / nl);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(NN, 3));
  return g;
}
