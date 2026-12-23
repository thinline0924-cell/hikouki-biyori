// 描画の土台:空気の色(もや)・質感つき素材・仕上げ(にじみ、光芒、フィルム調)
import * as THREE from 'three';
import { Noise, clamp } from './util.js';

// ---------- 質感に使うノイズ画像(R:むら G:こまかい粒 B:すじ A:ひび) ----------
function makeNoiseTex() {
  const S = 256, d = new Uint8Array(S * S * 4), n = new Noise(7), T = Math.PI * 2;
  const til = (x, y, f, nn) => { // つなぎ目のないノイズ
    const a = x / S, b = y / S, g = (u, v) => nn.n(u * f, v * f), sx = a * a * (3 - 2 * a), sy = b * b * (3 - 2 * b);
    return (g(a, b) * (1 - sx) + g(a - 1, b) * sx) * (1 - sy) + (g(a, b - 1) * (1 - sx) + g(a - 1, b - 1) * sx) * sy;
  };
  const cells = [...Array(90)].map((_, i) => [(Math.sin(i * 127.1) * 43758.5 % 1 + 1) % 1 * S, (Math.sin(i * 311.7) * 24634.6 % 1 + 1) % 1 * S]);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = (y * S + x) * 4;
    const r = til(x, y, 4, n) + til(x, y, 9, n) * 0.5 + til(x, y, 21, n) * 0.28 + til(x, y, 47, n) * 0.15;
    const st = Math.sin((x + 9 * til(x, y, 3, n)) / S * T * 19) * 0.4 + til(x, y * 0 + (x * 7) % S, 40, n) * 0.8 + til(x, y, 6, n) * 0.4;
    let a = 1e9, b = 1e9;
    for (const c of cells) { let dx = Math.abs(c[0] - x), dy = Math.abs(c[1] - y); if (dx > S / 2) dx = S - dx; if (dy > S / 2) dy = S - dy; const q = dx * dx + dy * dy; if (q < a) { b = a; a = q; } else if (q < b) b = q; }
    d[i] = clamp(0.5 + r * 0.42) * 255; d[i + 1] = Math.random() * 255; d[i + 2] = clamp(0.5 + st * 0.35) * 255;
    d[i + 3] = clamp((Math.sqrt(b) - Math.sqrt(a)) / 7) * 255;
  }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
export const noiseTex = makeNoiseTex();

// ---------- みんなで共有する値(空の色など) ----------
export const U = {
  uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunC: { value: new THREE.Color(1, 1, 1) },
  uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() },
  uFog: { value: new THREE.Vector3(0.00008, 0.004, 0.00001) }, uCamW: { value: new THREE.Matrix4() },
  uTime: { value: 0 }, uNoise: { value: noiseTex }, uNight: { value: 0 },
};
export const ATMO = `
uniform vec3 uSun,uSunC,uZen,uHor,uGlow,uFog; uniform mat4 uCamW; uniform float uTime,uNight; uniform sampler2D uNoise;
vec3 skyBase(vec3 d){
  float h=max(d.y,0.); float s=max(dot(d,uSun),0.);
  vec3 c=mix(uHor,uZen,1.-exp(-h*3.6));
  float az=max(dot(normalize(d.xz+1e-4),normalize(uSun.xz+1e-4)),0.);
  c+=uGlow*(pow(az,3.)*exp(-h*7.)*.55+pow(s,9.)*.35+pow(s,90.)*.6);
  return c;
}
vec3 atmo(vec3 c, vec3 v){
  vec3 w=mat3(uCamW)*v; float dist=length(w); vec3 d=w/max(dist,1e-3);
  float k=d.y*dist*uFog.y; k=clamp(k,-30.,60.);
  float f=uFog.x*exp(-max(uCamW[3].y,0.)*uFog.y)*dist*(abs(k)>1e-3?(1.-exp(-k))/k:1.)+uFog.z*dist;
  float a=1.-exp(-f);
  vec3 fd=normalize(vec3(d.x,max(d.y,0.)*.45+.015,d.z));
  return mix(c,skyBase(fd),a);
}`;
export const setU = (sh, extra) => { for (const k in U) sh.uniforms[k] = U[k]; if (extra) for (const k in extra) sh.uniforms[k] = extra[k]; };

// ---------- 質感つき素材 ----------
// detail: [ch, sx, sy, sz, 色むら, ざらつき] … 部品の表面にノイズをうっすら重ねる
// air: もやを付けるか(操縦席の中は付けない)
export function mat(o = {}) {
  const T = o.basic ? THREE.MeshBasicMaterial : o.lambert ? THREE.MeshLambertMaterial : o.physical ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
  const p = { color: o.color ?? 0xffffff, side: o.side ?? THREE.DoubleSide, vertexColors: o.vc ?? false, transparent: !!o.transparent, opacity: o.opacity ?? 1, fog: false };
  if (o.map) p.map = o.map;
  if (o.depthWrite !== undefined) p.depthWrite = o.depthWrite;
  if (o.alphaTest) p.alphaTest = o.alphaTest;
  if (o.blending) p.blending = o.blending;
  if (!o.basic) { p.flatShading = o.flat ?? true; if (o.emissive !== undefined) { p.emissive = o.emissive; p.emissiveIntensity = o.ei ?? 1; } if (o.emissiveMap) p.emissiveMap = o.emissiveMap; }
  if (!o.basic && !o.lambert) { p.roughness = o.rough ?? 0.6; p.metalness = o.metal ?? 0; if (o.env !== undefined) p.envMapIntensity = o.env; if (o.physical) { p.clearcoat = o.coat ?? 0; p.clearcoatRoughness = 0.25; } }
  const m = new T(p), air = o.air ?? true, dt = o.detail;
  m.onBeforeCompile = (sh) => {
    setU(sh, o.uniforms);
    sh.vertexShader = 'varying vec3 vFv; varying vec3 vLp;\n' + (o.vHead || '') + '\n' + sh.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (o.vert || ''))
      .replace('#include <project_vertex>', '#include <project_vertex>\nvFv=mvPosition.xyz; vLp=position;' + (o.vert2 || ''));
    let f = 'varying vec3 vFv; varying vec3 vLp;\n' + ATMO + (o.fHead || '') + '\n' + sh.fragmentShader;
    if (dt) {
      const c = ['r', 'g', 'b', 'a'][dt[0]];
      f = f.replace('#include <color_fragment>', `#include <color_fragment>
        vec3 dn=abs(cross(dFdx(vLp),dFdy(vLp))); vec3 dq=vLp*vec3(${dt.slice(1, 4).map((x) => x.toFixed(3)).join(',')});
        vec2 duv=dn.x>dn.y&&dn.x>dn.z?dq.zy:dn.y>dn.z?dq.xz:dq.xy;
        vec4 dtx=texture2D(uNoise,duv); float dv=dtx.${c}-.5; float dv2=texture2D(uNoise,duv*.23+.3).r-.5;
        diffuseColor.rgb*=max(0.,1.+dv*${dt[4].toFixed(3)}+dv2*${(dt[4] * 0.8).toFixed(3)});`);
      f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+dv*${dt[5].toFixed(3)}+dv2*${dt[5].toFixed(3)},.05,1.);`);
    }
    if (o.frag) f = f.replace('#include <color_fragment>', '#include <color_fragment>\n' + o.frag);
    if (o.nrm) f = f.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=bump(normal,pnh);');
    if (o.fragLight) f = f.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + o.fragLight);
    f = f.replace('#include <fog_fragment>', (o.fragEnd || '') + (air ? 'gl_FragColor.rgb=atmo(gl_FragColor.rgb,vFv);' : ''));
    sh.fragmentShader = f;
  };
  const key = JSON.stringify([air, dt, o.vHead, o.vert, o.vert2, o.fHead, o.frag, o.fragLight, o.fragEnd, o.nrm]);
  m.customProgramCacheKey = () => key;
  return m;
}
// 機体の外板:板のつなぎ目・びょう(リベット)・すじ汚れ。羽布張りは、骨のふくらみと布のたるみ
const SKH = `float pnh=0.; vec2 pnq; float pfx; float hsh(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
vec3 bump(vec3 N,float h){ vec3 sx=dFdx(vFv),sy=dFdy(vFv); vec3 a=cross(sy,N),b=cross(N,sx); float d=dot(sx,a); vec3 g=sign(d)*(dFdx(h)*a+dFdy(h)*b); return normalize(abs(d)*N-g); }`;
const SKQ = `vec3 pn=abs(cross(dFdx(vLp),dFdy(vLp))); pnq=pn.x>pn.y&&pn.x>pn.z?vLp.zy:pn.y>pn.z?vLp.zx:vec2(1e3,0.); pfx=length(fwidth(vLp)); float sd=pn.z>pn.x&&pn.z>pn.y?0.:1.;`;
const plate = (a, b, vary, riv) => ({ fHead: SKH, frag: `${SKQ}
  { vec2 P=vec2(${a.toFixed(2)},${b.toFixed(2)}); vec2 g=pnq/P; vec2 d=abs(fract(g+.5)-.5)*P; float w=max(.0028,pfx*.55),fd=sd*smoothstep(.05,.008,pfx);
    float ln=max(1.-smoothstep(w*.5,w*1.5,d.x),1.-smoothstep(w*.5,w*1.5,d.y))*fd; diffuseColor.rgb*=1.-ln*.3;
    diffuseColor.rgb*=1.+(hsh(floor(g+.5*vec2(1.,1.)))-.5)*${(vary * 2).toFixed(3)}*sd;
    vec2 r1=vec2(abs(d.x-.03),abs(fract(pnq.y/.055)-.5)*.055),r2=vec2(abs(fract(pnq.x/.055)-.5)*.055,abs(d.y-.03)); float rv=(1.-smoothstep(.004,.0075,min(length(r1),length(r2))))*sd*smoothstep(.007,.003,pfx)*${riv.toFixed(1)}; diffuseColor.rgb*=1.-rv*.22;
    float st=texture2D(uNoise,vec2(pnq.x*.09,pnq.y*1.7)).r-.5; diffuseColor.rgb*=1.+st*.2*sd; pnh=-ln*.0016*smoothstep(.02,.006,pfx)+rv*.0008; }`, nrm: 1 });
const cloth = { fHead: SKH, frag: `${SKQ}
  { bool tp=pn.y>pn.x; float pr=tp?.34:.2,f=abs(fract(pnq.y/pr)-.5)*2.; float rb=smoothstep(.72,1.,f),fd=sd*smoothstep(.09,.02,pfx); pnh=(rb*.012-(1.-f)*(1.-f)*.006)*fd; diffuseColor.rgb*=1.+(rb*.1-.03)*fd;
    float tape=(1.-smoothstep(.0,.012+pfx,abs(f-.88)))*fd; diffuseColor.rgb*=1.-tape*.14; float st=texture2D(uNoise,vec2(pnq.x*.1,pnq.y*1.2)).r-.5; diffuseColor.rgb*=1.+st*.26*sd; }`, nrm: 1 };
// 籐(とう)あみ:よこの籐が、たての芯を ひと目ずつ まえ・うしろにくぐる
const wick = { fHead: SKH, frag: `${SKQ}
  { vec2 g=vec2((pn.x>pn.z?vLp.z:vLp.x)/.115,vLp.y/.042); float r=floor(g.y),y=fract(g.y),sg=cos(3.1416*(g.x+r)),h=sin(3.1416*y)*(.55+.45*sg),fd=smoothstep(.03,.006,pfx); diffuseColor.rgb*=mix(.8,(.42+.62*h)*(1.+(hsh(vec2(r,3.))-.5)*.22),fd); pnh=h*.007*fd; }`, nrm: 1 };
// 操縦席の内ばり。目の前で見るので、しぼ(革のでこぼこ)・縫い目・織り目まで作る
const INQ = `vec3 pn=abs(cross(dFdx(vLp),dFdy(vLp))); pnq=pn.x>pn.y&&pn.x>pn.z?vLp.zy:pn.y>pn.z?vLp.xz:vLp.xy; pfx=length(fwidth(vLp)); float nr=smoothstep(.0042,.0009,pfx);`;
const GRAIN = `{ float g=min(texture2D(uNoise,pnq*43.).a*1.7,1.),n=texture2D(uNoise,pnq*1.3).r-.5,h=texture2D(uNoise,pnq*5.).r-.5; pnh+=(g*.00016+h*.0005)*nr; diffuseColor.rgb*=(1.+n*.36+h*.14)*mix(1.,.9+.12*g,nr); }`;
const hide = { fHead: SKH, frag: INQ + GRAIN, nrm: 1 };
const quilt = { fHead: SKH, frag: `${INQ} { float u=pnq.x/.068,f=fract(u),b=pow(max(sin(3.1416*f),0.),.55),fd=smoothstep(.02,.004,pfx); pnh+=b*.0065*fd; float e=min(f,1.-f)*.068; diffuseColor.rgb*=mix(1.,.62+.38*b,fd);
  float st=(1.-smoothstep(.0009,.0018+pfx*.5,abs(e-.0055)))*step(.32,fract(pnq.y/.0088))*nr; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.5,.33),st*.5); } ${GRAIN}`, nrm: 1 };
const liner = { fHead: SKH, frag: `${INQ} { vec2 w=pnq/.0028; float v=sin(w.x*3.1416)*sin(w.y*3.1416); pnh+=v*.00022*nr; diffuseColor.rgb*=1.+v*.1*nr+(texture2D(uNoise,pnq*.9).r-.5)*.22;
  float s=abs(fract(vLp.z/.36+.5)-.5)*.36,fd=smoothstep(.02,.004,pfx)*step(pn.z,max(pn.x,pn.y)); pnh-=.004*smoothstep(.035,.0,s)*fd; diffuseColor.rgb*=1.-.4*smoothstep(.004,.001,s)*fd; float st=(1.-smoothstep(.0008,.0018,abs(s-.009)))*step(.35,fract((pn.x>pn.y?vLp.y:vLp.x)/.01))*nr*step(pn.z,max(pn.x,pn.y)); diffuseColor.rgb*=1.-st*.35; }`, nrm: 1 };
const carpet = { fHead: SKH, frag: `${INQ} { float g=texture2D(uNoise,pnq*3.1).g,r=texture2D(uNoise,pnq*7.).r; pnh+=(g+r*1.4)*.0012*nr; diffuseColor.rgb*=.62+.5*g*.8+.45*r; }`, nrm: 1 };
const hammer = { fHead: SKH, frag: `${INQ} { float r=texture2D(uNoise,pnq*11.).r-.5,a=texture2D(uNoise,pnq*13.).a,n=texture2D(uNoise,pnq*.8).r-.5; pnh+=(r*.0007+a*.0002)*nr; diffuseColor.rgb*=(1.+n*.34)*(1.+r*.3*nr); }`, nrm: 1 };
const tin = { fHead: SKH, frag: `${INQ} { vec2 P=vec2(.36,.27),d=abs(fract(pnq/P+.5)-.5)*P; float fd=smoothstep(.012,.003,pfx),ln=max(1.-smoothstep(.0012,.0028,d.x),1.-smoothstep(.0012,.0028,d.y))*fd; pnh-=ln*.0012; diffuseColor.rgb*=1.-ln*.45; vec2 q=vec2(abs(d.x-.012),abs(fract(pnq.y/.03)-.5)*.03),p=vec2(abs(fract(pnq.x/.03)-.5)*.03,abs(d.y-.012)); float rv=(1.-smoothstep(.0018,.0036,min(length(q),length(p))))*fd; pnh+=rv*.0007; diffuseColor.rgb*=1.+rv*.12+(texture2D(uNoise,pnq*vec2(.5,2.3)).r-.5)*.36; }`, nrm: 1 };
// 家の壁と屋根。面の向きから「よこ・たて」を決めるので、どちらを向いた家でも もようがそろう
const TOWN = `vec3 pn=normalize(cross(dFdx(vLp),dFdy(vLp))); float hl=length(pn.xz); vec2 dr=hl>.05?pn.xz/hl:vec2(0.,1.); vec2 pt=hl>.05?vec2(dot(vLp.xz,vec2(-dr.y,dr.x))*sign(dr.x+dr.y*.37),vLp.y/hl):vLp.xz; pfx=length(fwidth(vLp)); float tn=texture2D(uNoise,pt*.11).r-.5,tm=texture2D(uNoise,vLp.xz*.021+.4).r-.5;`;
const tile = { fHead: SKH, frag: `${TOWN} { vec2 g=pt/vec2(.42,.5); float r=floor(g.y),x=fract(g.x),y=fract(g.y),fd=smoothstep(.26,.06,pfx),b=sin(3.1416*x); pnh=(b*.05+(1.-y)*.05)*fd; diffuseColor.rgb*=1.+(hsh(floor(g))-.5)*.3*fd; diffuseColor.rgb*=mix(1.,(.6+.46*b)*mix(1.12,.72,smoothstep(.72,1.,y)),fd); diffuseColor.rgb*=1.+tn*.5+tm*.3; }`, nrm: 1 };
const board = { fHead: SKH, frag: `${TOWN} { float g=vLp.y/.27,y=fract(g),r=floor(g),fd=smoothstep(.2,.04,pfx); pnh=y*-.03*fd; diffuseColor.rgb*=1.-smoothstep(.86,.98,y)*.5*fd; diffuseColor.rgb*=1.+(hsh(vec2(r,floor(pt.x/2.3+r*.37)))-.5)*.2*fd; diffuseColor.rgb*=1.+(texture2D(uNoise,vec2(pt.x*.13,vLp.y*1.9)).r-.5)*.34+tn*.3; }`, nrm: 1 };
const plaster = { fHead: SKH, frag: `${TOWN} diffuseColor.rgb*=1.+tn*.26+(texture2D(uNoise,vec2(pt.x*.9,vLp.y*.13)).r-.5)*.3;` };
const stone = { fHead: SKH, frag: `${TOWN} { vec2 g=vec2(pt.x/.72,vLp.y/.38); g.x+=floor(g.y)*.5; vec2 d=abs(fract(g)-.5); float fd=smoothstep(.25,.05,pfx),e=smoothstep(.38,.49,max(d.x,d.y)); pnh=-e*.04*fd; diffuseColor.rgb*=(1.+(hsh(floor(g))-.5)*.36*fd)*(1.-e*.42*fd)*(1.+tn*.4); }`, nrm: 1 };
// 稲:うえた列のすじと、育ちのむら
const crop = { fHead: SKH, frag: `${TOWN} { float x=vLp.z/1.15,fd=smoothstep(.6,.12,pfx),b=.5+.5*cos(x*6.2832),n=texture2D(uNoise,vLp.xz*.31).r; diffuseColor.rgb*=mix(.92,mix(.5,1.14,smoothstep(.15,.7,b+(n-.5)*.7)),fd)*(.8+.4*texture2D(uNoise,vLp.xz*.027).r); }` };
const thatch = { fHead: SKH, frag: `${TOWN} { float a=texture2D(uNoise,vec2(pt.x*.9,pt.y*.09)).r-.5,y=fract(pt.y/1.1); diffuseColor.rgb*=(1.+a*.7+tn*.4)*mix(1.,.76,smoothstep(.8,1.,y)*smoothstep(.4,.1,pfx)); }` };
// 部品に使う素材の一覧。外と操縦席(もや無し)で2組ある
function matSet(air) {
  const b = (o) => mat({ vc: true, air, ...o }), d = (c, x, y, z, a, r, k) => (air ? [c, x, y, z, a, r] : [c, x * k, y * k, z * k, a * (k > 2 ? 0.75 : 1), r]); // 操縦席は目の前なので、もようを細かくする
  return {
    paint: b({ physical: true, coat: 0.55, rough: 0.5, metal: 0.05, detail: [0, 1.1, 1.1, 1.1, 0.16, 0.35] }),
    gloss: b({ physical: true, coat: 0.7, rough: 0.42, metal: 0.05, flat: false, detail: [0, 1.1, 1.1, 1.1, 0.14, 0.35] }),
    metal: b({ rough: 0.38, metal: 0.85, detail: d(2, 6, 1.2, 6, 0.3, 0.5, 4) }),
    chrome: b({ rough: 0.18, metal: 1, flat: false, detail: [1, 20, 20, 20, 0.05, 0.12] }),
    brass: b({ rough: 0.34, metal: 0.95, flat: false, detail: [0, 9, 9, 9, 0.5, 0.5] }),
    matte: b({ rough: 0.92, detail: [0, 0.6, 0.6, 0.6, 0.22, 0] }),
    crackle: b({ rough: 0.6, metal: 0.2, detail: [0, 5, 5, 5, 0.2, 0.4], ...hammer }), // ちぢみ塗装(昔の計器盤)
    wood: b({ rough: 0.55, detail: d(2, 0.55, 6, 6, 0.75, 0.3, 1.7) }),
    leather: air ? b({ rough: 0.66, flat: false, detail: d(3, 6, 6, 6, 0.55, 0.45, 5) }) : b({ rough: 0.7, flat: false, ...hide }),
    quilt: b({ rough: 0.72, flat: false, ...quilt }), liner: b({ rough: 0.96, flat: false, ...liner }), carpet: b({ rough: 1, flat: false, ...carpet }), tin: b({ rough: 0.58, metal: 0.3, flat: false, ...tin }),
    rubber: b({ rough: 0.95, detail: [1, 9, 9, 9, 0.2, 0] }),
    cloth: b({ rough: 1, detail: [1, 30, 30, 30, 0.35, 0] }),
    smooth: b({ rough: 0.55, flat: false }),
    skin: b({ physical: true, coat: 0.6, rough: 0.46, metal: 0.04, flat: false, detail: [0, 1.1, 1.1, 1.1, 0.12, 0.4], ...plate(0.92, 0.62, 0.03, 1) }),
    alu: b({ rough: 0.34, metal: 0.82, flat: false, env: 1.15, detail: [0, 1.6, 1.6, 1.6, 0.1, 0.3], ...plate(0.62, 0.46, 0.16, 1) }),
    fabric: b({ rough: 0.62, flat: false, detail: [1, 14, 14, 14, 0.1, 0.12], ...cloth }),
    wicker: b({ rough: 0.7, flat: false, detail: [1, 9, 2, 9, 0.2, 0.1], ...wick }),
    tire: b({ rough: 0.9, flat: false, detail: [0, 5, 5, 5, 0.35, 0] }),
    hub: b({ rough: 0.36, metal: 0.75, flat: false, detail: [0, 4, 4, 4, 0.25, 0.4] }),
    steel: b({ rough: 0.4, metal: 0.7, flat: false, detail: [0, 3, 3, 3, 0.25, 0.4] }),
    win: b({ physical: true, coat: 1, rough: 0.12, metal: 0.1, flat: false, env: 1.7 }),
    tile: b({ rough: 0.62, ...tile }), board: b({ rough: 0.85, ...board }), plaster: b({ rough: 0.95, ...plaster }), stone: b({ rough: 0.95, ...stone }), thatch: b({ rough: 1, ...thatch }),
    crop: b({ rough: 1, ...crop }),
    glow: mat({ basic: true, vc: true, air }),
    glass: mat({ color: 0xbfd8de, vc: false, air, rough: 0.06, metal: 0, transparent: true, opacity: 0.2, depthWrite: false, env: 1.6, flat: false }),
  };
}
export const MAT = { out: matSet(true), in: matSet(false) };

// ---------- 部品の組み立て:形をためておき、素材ごとに1つにまとめる ----------
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _n3 = new THREE.Matrix3(), _c = new THREE.Color();
export class Kit {
  constructor(set = 'out') { this.set = set; this.b = {}; }
  // m:素材名 col:色(16進 か (x,y,z)=>16進) geo:形 p:位置 r:回転 s:拡大
  add(m, col, geo, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) {
    if (typeof s === 'number') s = [s, s, s];
    const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position, N = g.attributes.normal;
    _m.compose(_p.set(...p), _q.setFromEuler(_e.set(...r)), _s.set(...s)); _n3.getNormalMatrix(_m);
    const o = (this.b[m] ||= { p: [], n: [], c: [] });
    const v = new THREE.Vector3(), t = [];
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(_m); t.push(v.x, v.y, v.z); if (N) { v.fromBufferAttribute(N, i).applyMatrix3(_n3).normalize(); o.n.push(v.x, v.y, v.z); } else o.n.push(0, 1, 0); }
    for (let i = 0; i < P.count; i += 3) {
      const j = i * 3; let c = col;
      const Q = geo.userData.loft, qi = i / 6 | 0; // 胴体は四角ごとに色をきめる(線がギザギザにならない)。v:-1 まっ下 〜 1 まっ上
      if (typeof col === 'function' && Q && qi < Q.n) { const o6 = qi * 18, m3 = (k) => { let s0 = 0; for (let q = 0; q < 6; q++) s0 += t[o6 + q * 3 + k]; return s0 / 6; }; c = col(m3(0), m3(1), m3(2), Math.sin((qi % Q.w + 1) / Q.w * Math.PI * 2)); }
      else if (typeof col === 'function') c = col((t[j] + t[j + 3] + t[j + 6]) / 3, (t[j + 1] + t[j + 4] + t[j + 7]) / 3, (t[j + 2] + t[j + 5] + t[j + 8]) / 3);
      _c.set(c); for (let k = 0; k < 3; k++) o.c.push(_c.r, _c.g, _c.b);
    }
    for (const x of t) o.p.push(x);
    return this;
  }
  raw(m, col, p, n) { const o = (this.b[m] ||= { p: [], n: [], c: [] }); _c.set(col); for (let i = 0; i < p.length; i += 3) { o.p.push(p[i], p[i + 1], p[i + 2]); o.n.push(n[i], n[i + 1], n[i + 2]); o.c.push(_c.r, _c.g, _c.b); } return this; }
  box(m, c, s, p, r) { return this.add(m, c, new THREE.BoxGeometry(...s), p, r); }
  cyl(m, c, r1, r2, h, p, r, n = 12) { return this.add(m, c, new THREE.CylinderGeometry(r1, r2, h, n), p, r); }
  sph(m, c, R, p, s, n = 10) { return this.add(m, c, new THREE.SphereGeometry(R, n, Math.max(5, n * 0.7 | 0)), p, [0, 0, 0], s); }
  tor(m, c, R, t, p, r, n = 20, k = 6, arc) { return this.add(m, c, new THREE.TorusGeometry(R, t, k, n, arc), p, r); }
  lathe(m, c, pts, p, r, n = 14) { return this.add(m, c, new THREE.LatheGeometry(pts.map((q) => new THREE.Vector2(q[0], q[1])), n), p, r); }
  // 2点をむすぶ棒
  rod(m, c, a, b, R = 0.03, n = 6) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length(); const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), e = new THREE.Euler().setFromQuaternion(q); return this.cyl(m, c, R, R, L, A.add(B).multiplyScalar(0.5).toArray(), [e.x, e.y, e.z], n); }
  // 断面をつないで胴体を作る secs:[z, 中心y, 幅, 高さ, 角ばり]
  loft(m, c, secs, n = 14, p, r) {
    const V = [], I = [];
    secs.forEach(([z, y, w, h, e = 2]) => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + Math.PI / n, C = Math.cos(a), S = Math.sin(a); V.push(Math.sign(C) * Math.pow(Math.abs(C), 2 / e) * w / 2, y + Math.sign(S) * Math.pow(Math.abs(S), 2 / e) * h / 2, z); } });
    for (let k = 0; k < secs.length - 1; k++) for (let i = 0; i < n; i++) { const a = k * n + i, b = k * n + (i + 1) % n; I.push(a, b, a + n, b, b + n, a + n); }
    const cap = (k) => { const s = secs[k], q = V.length / 3; V.push(0, s[1], s[0]); for (let i = 0; i < n; i++) I.push(q, k * n + i, k * n + (i + 1) % n); };
    cap(0); cap(secs.length - 1);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setIndex(I); g.computeVertexNormals(); g.userData.loft = { n: (secs.length - 1) * n, w: n };
    return this.add(m, c, g, p, r);
  }
  // つばさ x0→x1, 前縁z, 翼弦c, 高さy, 厚みt。wedge=true は動翼(後ろがとがる)
  wing(m, c, x0, x1, z0, z1, c0, c1, y0, y1, t = 0.12, wedge = false, seg = 1) {
    const pr = wedge ? [[0, 0.45], [0, -0.35], [1, -0.03], [1, 0.03]] : [[0, 0], [0.06, 0.42], [0.35, 0.62], [1, 0.4], [1, -0.3], [0.35, -0.36], [0.06, -0.26]];
    const V = [], I = [], n = pr.length;
    for (let k = 0; k <= seg; k++) { const u = k / seg; for (const [a, b] of pr) { const C = c0 + (c1 - c0) * u; V.push(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u + b * t * (wedge ? 1 : 1) * (0.4 + 0.6 * C / c0) , z0 + (z1 - z0) * u + a * C); } }
    for (let k = 0; k < seg; k++) for (let i = 0; i < n; i++) { const a = k * n + i, b = k * n + (i + 1) % n; I.push(a, b, a + n, b, b + n, a + n); }
    for (const k of [0, seg]) for (let i = 1; i < n - 1; i++) I.push(k * n, k * n + i, k * n + i + 1);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setIndex(I); g.computeVertexNormals();
    return this.add(m, c, g);
  }
  build(shadow = true) {
    const G = new THREE.Group();
    for (const m in this.b) {
      const o = this.b[m], g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(o.c, 3));
      const q = new THREE.Mesh(g, MAT[this.set][m]); q.castShadow = shadow && m !== 'glass' && m !== 'glow'; q.receiveShadow = m !== 'glow' && m !== 'glass'; G.add(q);
    }
    this.b = {};
    return G;
  }
  // 1つの形(頂点色つき)だけを取り出す(たくさん並べる木など)
  geo() {
    const g = new THREE.BufferGeometry(), a = { p: [], n: [], c: [] };
    for (const m in this.b) for (const k in a) for (const x of this.b[m][k]) a[k].push(x);
    g.setAttribute('position', new THREE.Float32BufferAttribute(a.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(a.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(a.c, 3));
    return g;
  }
}

// ---------- 描画と仕上げ ----------
const FSV = 'varying vec2 vUv; void main(){vUv=uv; gl_Position=vec4(position.xy,0.,1.);}';
export class Renderer {
  constructor(host) {
    const r = this.r = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.autoClear = false; r.info.autoReset = false;
    r.toneMapping = THREE.NoToneMapping;
    host.appendChild(r.domElement);
    this.cam2 = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false;
    this.qs = new THREE.Scene(); this.qs.add(this.quad);
    const fs = (u, f) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: FSV, fragmentShader: f, depthTest: false, depthWrite: false });
    this.mBright = fs({ t: { value: null }, px: { value: new THREE.Vector2() } }, `varying vec2 vUv; uniform sampler2D t; uniform vec2 px;
      void main(){ vec3 c=vec3(0.); for(int i=-1;i<=1;i+=2)for(int j=-1;j<=1;j+=2) c+=min(texture2D(t,vUv+px*vec2(i,j)).rgb,vec3(14.)); c*=.25;
      float l=dot(c,vec3(.3,.6,.1)); gl_FragColor=vec4(c*smoothstep(.75,1.9,l),1.); }`);
    this.mBlur = fs({ t: { value: null }, d: { value: new THREE.Vector2() } }, `varying vec2 vUv; uniform sampler2D t; uniform vec2 d;
      void main(){ vec3 c=texture2D(t,vUv).rgb*.227; c+=(texture2D(t,vUv+d*1.385).rgb+texture2D(t,vUv-d*1.385).rgb)*.316; c+=(texture2D(t,vUv+d*3.231).rgb+texture2D(t,vUv-d*3.231).rgb)*.0703; gl_FragColor=vec4(c,1.);}`);
    this.mOut = fs({ t: { value: null }, b1: { value: null }, b2: { value: null }, b3: { value: null }, sun: { value: new THREE.Vector3() }, time: U.uTime, noise: U.uNoise, asp: { value: 1 }, white: { value: 0 }, expo: { value: 1 }, warm: { value: 1 }, res: { value: new THREE.Vector2() } }, `
      varying vec2 vUv; uniform sampler2D t,b1,b2,b3,noise; uniform vec3 sun; uniform float time,asp,white,expo,warm; uniform vec2 res;
      vec3 tm(vec3 x){ return clamp((x*(2.35*x+.08))/(x*(2.25*x+.62)+.16),0.,1.); }
      void main(){
        vec2 q=vUv-.5; float r2=dot(q*vec2(asp,1.),q*vec2(asp,1.));
        vec3 c=texture2D(t,vUv).rgb;
        vec3 bl=texture2D(b1,vUv).rgb*.34+texture2D(b2,vUv).rgb*.36+texture2D(b3,vUv).rgb*vec3(.5,.42,.36);
        c+=bl*.42;
        if(sun.z>.01){ vec2 dl=(sun.xy-vUv)/12.; vec2 p=vUv; vec3 g=vec3(0.); float w=1.;
          float j=texture2D(noise,gl_FragCoord.xy/256.).g; p+=dl*j;
          for(int i=0;i<12;i++){ g+=texture2D(b1,p).rgb*w; w*=.885; p+=dl; } c+=g*.0355*sun.z; }
        c*=expo; c=tm(c); c=pow(c,vec3(1./2.2));
        // 古い写真のような色:影はほんのり紺、明るい所はクリーム色
        float l=dot(c,vec3(.3,.59,.11));
        c=mix(c,vec3(l),.07);
        c=mix(vec3(.052,.06,.092),vec3(1.,.985,.94),c);
        c+=vec3(.022,.006,-.022)*warm*smoothstep(.25,.85,l);
        c*=1.-.26*smoothstep(.3,1.25,r2*1.2);
        float g=texture2D(noise,gl_FragCoord.xy/256.+vec2(fract(time*7.13),fract(time*3.77))).g-.5;
        float pap=texture2D(noise,gl_FragCoord.xy/700.).r-.5;
        c+=g*.034*(1.-l*.6)+pap*.018;
        c=mix(c,vec3(.965,.955,.93),white);
        gl_FragColor=vec4(c,1.); }`);
    this.sc = 1; this.setQuality(1);
  }
  setQuality(q) { this.q = q; this.resize(); }
  resize() {
    const w = innerWidth, h = innerHeight, q = this.q, pr = Math.min(devicePixelRatio || 1, [0.8, 1.25, 2][q]);
    this.r.setPixelRatio(pr); this.r.setSize(w, h);
    const W = Math.max(2, Math.floor(w * pr)), H = Math.max(2, Math.floor(h * pr));
    for (const k of ['a1', 'b1', 'a2', 'b2', 'a3', 'b3']) this[k]?.dispose();
    const mk = (d, o) => new THREE.WebGLRenderTarget(Math.max(2, W / d | 0), Math.max(2, H / d | 0), { type: THREE.HalfFloatType, depthBuffer: false, ...o });
    this.scale(this.sc);
    [this.a1, this.b1] = [mk(4), mk(4)]; [this.a2, this.b2] = [mk(10), mk(10)]; [this.a3, this.b3] = [mk(26), mk(26)];
    this.mOut.uniforms.asp.value = w / h; this.mOut.uniforms.res.value.set(W, H);
  }
  // 風景をえがく細かさだけを変える(画面そのものの大きさは変えないので、ちらつかない)
  scale(s) {
    this.sc = s; this.rt?.dispose(); const c = this.r.domElement; this.rt = new THREE.WebGLRenderTarget(Math.max(2, c.width * s | 0), Math.max(2, c.height * s | 0), { type: THREE.HalfFloatType, depthBuffer: true, samples: [0, 2, 4][this.q] });
  }
  pass(m, target) { this.quad.material = m; this.r.setRenderTarget(target); this.r.render(this.qs, this.cam2); }
  // layers:[{scene,camera}] を順に重ねて描く(2枚目は操縦席。奥行きを消してから描く)
  frame(layers, opt = {}) {
    const r = this.r; r.info.reset();
    r.setRenderTarget(this.rt); r.setClearColor(0x000000, 1); r.clear();
    layers.forEach((l, i) => { if (i) { r.setRenderTarget(this.rt); r.clearDepth(); } U.uCamW.value.copy(l.camera.matrixWorld); r.setRenderTarget(this.rt); r.render(l.scene, l.camera); });
    this.mBright.uniforms.t.value = this.rt.texture; this.mBright.uniforms.px.value.set(1 / this.rt.width, 1 / this.rt.height); this.pass(this.mBright, this.a1);
    const bl = (src, a, b) => { const u = this.mBlur.uniforms; u.t.value = src.texture; u.d.value.set(1 / a.width, 0); this.pass(this.mBlur, b); u.t.value = b.texture; u.d.value.set(0, 1 / a.height); this.pass(this.mBlur, a); };
    bl(this.a1, this.a1, this.b1); bl(this.a1, this.a2, this.b2); bl(this.a2, this.a3, this.b3); bl(this.a3, this.a3, this.b3);
    const o = this.mOut.uniforms; o.t.value = this.rt.texture; o.b1.value = this.a1.texture; o.b2.value = this.a2.texture; o.b3.value = this.a3.texture;
    const c = layers[0].camera, v = U.uSun.value.clone().multiplyScalar(1000).applyMatrix4(c.matrixWorldInverse);
    if (v.z < 0) { v.applyMatrix4(c.projectionMatrix); o.sun.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5, clamp(1.5 - Math.hypot(v.x, v.y) * 0.8)); } else o.sun.value.set(0, 0, 0);
    if (opt.noRays) o.sun.value.z = 0;
    o.white.value = opt.white || 0; o.expo.value = opt.expo || 1; o.warm.value = opt.warm ?? 1;
    this.pass(this.mOut, null);
  }
}
