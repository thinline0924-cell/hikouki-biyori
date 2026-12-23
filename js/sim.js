// 機体のシミュレーション:エンジン・電気・燃料などの「機械」と、空気の力・車輪・フロートの「物理」
import * as THREE from 'three';
import { clamp, lerp, damp, smooth, wrapPi, DEG, Noise } from './util.js';

const V3 = THREE.Vector3, G = 9.81, RHO = 1.225;
const _a = new V3(), _b = new V3(), _c = new V3(), _r = new V3(), _q = new THREE.Quaternion(), gust = new Noise(99);

export class Sim {
  constructor(spec, T, course, scenery) {
    this.spec = spec; this.T = T; this.course = course; this.sc = scenery;
    this.pos = new V3(); this.vel = new V3(); this.q = new THREE.Quaternion(); this.w = new V3(); // w: 回転の速さ(機体の向きで)
    this.in = { el: 0, ai: 0, ru: 0, brake: 0 };  // 操縦桿とペダル
    this.st = { el: 0, ai: 0, ru: 0 };            // 実際のかじの動き(少しおくれる)
    this.ev = []; this.t = 0; this.easy = false; this.copilot = false; this.airT = 0; this.hours = 0; this.dist = 0; this.maxG = 1;
    this.env = { temp: 15, dens: 1, wind: new V3() };
    this.reset();
  }
  reset() {
    const s = this.spec, d = s.defaults || {}; this.wheelOn = false;
    this.sw = { bat: 0, alt: 0, fuel: 0, pump: 0, mix: 0, thr: 0, prop: 1, mag: 0, cheat: 0, cowl: 1, flap: 0, gear: 1, trim: 0, brake: 1, pitot: 0, nav: 0, bcn: 0, ldg: 0, plight: 0.5, rad: 0, freq: 0.22, vol: 0.6, baro: 0.5, ap: 0, spoil: 0, hook: 0, wrud: 1, pilot: 0, vent: 0, iner: 0, eng: 0, start: 0, ...d };
    for (const e of ['1', '2']) if ((s.eng?.n || 0) > 1) for (const k of ['mix', 'thr', 'prop', 'mag', 'start', 'cut', 'cowl']) this.sw[k + e] = this.sw[k] ?? 0;
    this.en = [...Array(s.eng?.n || 0)].map(() => ({ rpm: 0, run: 0, pf: 0, prim: 0, fire: 0, fp: 0, oilT: 18, oilP: 0, cht: 18, egt: 18, map: 29.9, ice: 0, fly: 0, crank: 0, n1: 0, lit: 0, thrust: 0, rough: 0, flow: 0, ang: Math.random() * 6 }));
    this.repair(); this.fuel = [0.86, 0.82]; this.batt = 0.9; this.volts = 0; this.bus = 0; this.amps = 0; this.vac = 0; this.gyro = 0; this.flap = 0; this.gear = 1; this.spoil = 0; this.wrud = 1;
    this.gps = 0; this.crash = null; this.onG = true; this.onW = false; this.hold = 0; this.stall = 0; this.ias = 0; this.vs = 0; this.vsi = 0; this.nz = 1; this.beta = 0; this.alpha = 0; this.winch = 0; this.envT = 16; this.tank = [0.95, 0.95]; this.burn = 0; this.pilotLit = 0; this.touchVs = 0; this.airT = 0; this.stopT = 0; this.apH = 0; this.apA = 0; this.lean = [0, 0];
    this.vel.set(0, 0, 0); this.w.set(0, 0, 0); this.drift = 0; this.st.el = this.st.ai = this.st.ru = 0;
  }
  // 多発機は thr1, thr2 のように番号つき
  g(k, i) { const v = this.sw[k + (i + 1)]; return v === undefined ? this.sw[k] : v; }
  // こわれぐあい。どれも 0:無傷 〜 1:だめ
  repair() { const s = this.spec, n = s.eng?.n || 0; this.dmg = { wing: [0, 0], prop: Array(n).fill(0), eng: Array(n).fill(0), gear: (s.gear || []).map(() => 0), nose: 0, belly: 0, tail: 0 }; this.hurt = 0; this.scrape = 0; this.hullOn = 0; this.ditch = 0; this.hc = {}; for (const e of this.en || []) e.broken = 0; }
  place(x, z, headingDeg, onWater, air) {
    const s = this.spec, h = onWater ? 0 : this.T.heightAt(x, z);
    _q.setFromAxisAngle(new V3(0, 1, 0), -headingDeg * DEG); this.q.copy(_q);
    if (s.pitch0 && !air) this.q.multiply(new THREE.Quaternion().setFromAxisAngle(new V3(1, 0, 0), s.pitch0));
    this.pos.set(x, h + (s.sit ?? 1.4), z); this.w.set(0, 0, 0); this.vel.set(0, 0, 0); this.onG = !air; this.airT = 0; this.crash = null; this.launch = { x, z, hd: headingDeg };
    if (air) { this.pos.y = this.T.surface(x, z) + air; const f = this.fwd(); this.vel.copy(f).multiplyScalar(s.cruise); this.airT = 10; this.gyro = 1; }
  }
  // エンジンがあたたまって、すぐ飛べる状態に
  ready(air) {
    const s = this.spec, W = this.sw; Object.assign(W, { bat: 1, alt: 1, fuel: s.eng?.jet ? 1 : 3, mix: 1, mag: 3, bcn: 1, nav: 1, brake: air ? 0 : 1, cowl: 0.6, trim: s.trim0 ?? 0, prop: 1, thr: air ? (s.eng?.jet ? 0.5   : 0.6) : 0, cut: 1, pump: s.pumpRun ? 1 : 0, rad: 1, gear: air ? 0 : 1, wrud: air ? 0 : 1, hook: s.glider ? 1 : 0, canopy: 0, pilot: 1, tk: 1 });
    this.en.forEach((e, i) => { for (const k of ['mix', 'thr', 'prop', 'mag', 'cut', 'cowl']) if (W[k + (i + 1)] !== undefined) W[k + (i + 1)] = W[k]; Object.assign(e, { rpm: s.eng.idle, run: 1, lit: 1, n1: 0.54, oilT: 72, cht: 130, fp: 1, oilP: 4 }); if (air) { e.rpm = s.eng.max * 0.8; e.n1 = 0.85; } });
    this.gyro = 1; this.bus = 13; this.volts = 13; this.pilotLit = 1; if (s.balloon) this.envT = air ? 101 : 88; if (air) { this.gear = s.retract ? 0 : 1; W.gear = s.retract ? 0 : 1; this.wrud = 0; W.hook = 0; }
  }
  fwd(o = new V3()) { return o.set(0, 0, -1).applyQuaternion(this.q); }
  get heading() { const f = this.fwd(_a); return (Math.atan2(f.x, -f.z) / DEG + 360) % 360; }
  get pitch() { return Math.asin(clamp(this.fwd(_a).y, -1, 1)); }
  get bank() { _a.set(1, 0, 0).applyQuaternion(this.q); _b.set(0, 1, 0).applyQuaternion(this.q); return Math.atan2(-_a.y, _b.y); }
  get agl() { return this.pos.y - this.T.surface(this.pos.x, this.pos.z) - (this.spec.sit ?? 1.4); }
  emit(type, d) { this.ev.push({ type, ...d }); }

  // ---------- 風と上昇気流 ----------
  windAt(p, o) {
    const w = this.course.wind, h = Math.max(0, p.y - this.T.surface(p.x, p.z)), k = 0.45 + 0.55 * smooth(0, 400, h);
    if (this.spec.balloon) { // 気球は高さで風向きが変わる
      const a = Math.atan2(w[1], w[0]) + smooth(80, 900, p.y - this.y0) * 2.6 - smooth(900, 1700, p.y - this.y0) * 1.7 + Math.sin(this.t * 0.01) * 0.2, v = 2.6 + 4.2 * smooth(30, 700, h); o.set(Math.cos(a) * v, 0, Math.sin(a) * v);
    } else o.set(w[0] * k, 0, w[1] * k);
    const s = this.T.slopeAt(p.x, p.z, 60); let up = (o.x * s[0] + o.z * s[1]) * Math.exp(-h / 260) * 1.25; // 斜面にあたった風は上へ
    up = clamp(up, -2.2, 5);
    for (const t of this.sc?.th || []) { const d = Math.hypot(p.x - t.x - w[0] * h * 0.03, p.z - t.z - w[1] * h * 0.03) / t.r; if (d < 1.7) { const f = smooth(0, 90, p.y - t.h) * smooth(t.top, t.top - 260, p.y); up += t.w * f * (Math.exp(-d * d * 1.6) - 0.16 * smooth(1, 1.4, d)); this.inTh = d < 1; } }
    if (!this.spec.balloon) { const tu = 0.35 + clamp(up) * 0.7, q = this.t * 0.6; up += gust.n(p.x / 90 + q, p.z / 90) * tu; o.x += gust.n(q, p.z / 80) * tu * 0.6; o.z += gust.n(p.x / 80, q) * tu * 0.6; }
    o.y = up; this.lift = up; return o;
  }

  // ---------- 機械 ----------
  systems(dt) {
    const s = this.spec, W = this.sw, E = s.eng; this.t += dt;
    const alt = this.pos.y; this.env.dens = Math.exp(-alt / 9200); this.env.temp = (this.course.id === 'aurora' ? -14 : this.course.id === 'setsurei' ? 4 : 19) - alt * 0.0065;
    // 電気
    let load = 0; if (!s.noElec) {
      const on = W.bat; load = on * (1.5 + W.nav * 2 + W.bcn * 2 + W.ldg * 8 + W.pitot * 7 + W.pump * 4 + W.rad * 1.5 + W.plight * 1.2 + (Math.abs(this.flap - W.flap) > 0.01 ? 9 : 0) + (s.retract && Math.abs(this.gear - W.gear) > 0.01 ? 14 : 0) + (W.ap ? 3 : 0));
      let gen = 0; for (const e of this.en) if (W.alt && (E.jet ? e.n1 > 0.45 : e.rpm > 850)) gen += 40;
      for (const e of this.en) if (e.crank && !E.inertia) load += 90 / this.en.length;
      this.amps = damp(this.amps, on ? (gen ? Math.min(gen, load + (1 - this.batt) * 60) - load : -load) : 0, 4, dt); this.batt = clamp(this.batt + this.amps * dt / 9000);
      const v = (gen ? 14.1 : 11.4 + this.batt * 1.4) - (load > 60 ? 2.2 : load * 0.012); this.volts = damp(this.volts, on ? v : 0, 9, dt); this.bus = this.volts > 9 ? this.volts : 0;
    } else { this.bus = 0; this.volts = 0; }
    const pw = this.bus > 0;
    // 動く部分
    if (s.flapManual || pw) { const d = W.flap - this.flap; this.flap += clamp(d, -dt * (s.flapManual ? 0.9 : 0.16), dt * (s.flapManual ? 0.9 : 0.16)); this.flapMov = !s.flapManual && Math.abs(d) > 0.004; } else this.flapMov = false;
    if (s.retract) { const d = W.gear - this.gear; let ok = pw || (E.jet ? this.en.some((e) => e.n1 > 0.4) : 0); if (this.hullOn) ok = 0; this.gearMov = ok && Math.abs(d) > 0.001; if (ok) this.gear = clamp(this.gear + clamp(d, -dt / 4.2, dt / 4.2)); if (this.onG && !this.hurt && this.agl < 1 && !W.gear && this.vel.length() < 25) { W.gear = 1; this.emit('gearlock'); } }
    this.spoil = damp(this.spoil, W.spoil, 6, dt); this.wrud = damp(this.wrud, W.wrud, 3, dt); if (W.spoil && s.eng?.jet && !this.onG && W.thr > 0.9) W.spoil = 0;
    this.en.forEach((e, i) => (E.jet ? this.jet(e, i, dt, pw) : this.piston(e, i, dt, pw)));
    // ジャイロ(姿勢儀などの、こま)
    const src = E?.jet || s.glider ? (pw ? 1 : 0) : clamp(Math.max(0, ...this.en.map((e) => e.rpm)) / (E?.idle * 1.15 || 1)); this.vac = damp(this.vac, src, 2, dt); this.gyro += clamp(this.vac * 1.0 - this.gyro, -dt * 0.012, dt * 0.07);
    // 昇降計は少しおくれて動く
    this.vsi = damp(this.vsi, this.vs, s.glider ? 2.2 : 0.9, dt);
    if (W.start && !(this.en.some((e) => e.crank))) W._ = 0;
  }
  piston(e, i, dt, pw) {
    const s = this.spec, E = s.eng, W = this.sw, mix = this.g('mix', i), thr = this.g('thr', i), mag = this.g('mag', i), dens = this.env.dens, V = this.ias;
    const sel = W.fuel, src = sel === 1 ? [0] : sel === 2 ? [1] : sel === 3 ? [0, 1] : [], has = src.some((k) => this.fuel[k] > 0.004);
    e.fp = damp(e.fp, has && (E.gravity || (W.pump && pw) || e.rpm > 420) ? 1 : 0, has ? 2.5 : 0.35, dt);
    // 始動機
    let crank = 0;
    if (E.inertia) { // はずみ車を回して、つなぐ
      if (W.iner) e.fly = clamp(e.fly + dt / 3); else if (!W.eng) e.fly = clamp(e.fly - dt * 0.03);
      if (W.eng && e.fly > 0.05) { crank = e.fly > 0.1 ? 60 + 190 * e.fly : 0; e.fly = clamp(e.fly - dt * 0.15); }
    } else if ((mag === 4 || this.g('start', i)) && pw && this.volts > 8.6) crank = 200 * (this.volts / 12.4);
    if (crank && !e.crank) this.emit('crank', { i }); e.crank = crank;
    const cold = clamp(1 - e.oilT / 55), spark = mag >= 3 || (E.magAny && mag) ? 1 : mag ? 0.55 : 0;
    const best = 0.9 - 0.42 * clamp((1 - dens) * 2.4), need = 0.12 + cold * 0.42, flooded = e.prim > 1.75; e.flood = flooded;
    e.prim = Math.max(0, e.prim - dt * (e.run ? 0.25 : crank ? (mix < 0.1 ? 0.3 : 0.05) : 0.004));
    if (!e.run) {
      if (crank && !e.broken && e.rpm > 90 && spark && e.fp > 0.4 && mix > 0.35 && e.prim > need && !flooded && thr < 0.7) { e.fire += dt * (0.55 + 0.5 * spark) * lerp(0.6, 1.3, clamp(e.prim)); if (e.fire > 0.35 && Math.random() < dt * 5) this.emit('cough', { i }); if (e.fire > 1) { e.run = 1; e.fire = 0; e.rpm = 480; this.emit('start', { i }); } }
      else e.fire = Math.max(0, e.fire - dt * 0.5);
    } else {
      if (this.dmg.eng[i] > 0.3 && Math.random() < dt * 0.012 * this.dmg.eng[i]) e.broken = 1; const why = e.broken ? 'broken' : !spark ? 'mag' : e.fp < 0.12 ? 'fuel' : mix < best * 0.42 ? 'mix' : e.rpm < 300 && !crank && e.t > 2 ? 'low' : 0;
      if (why) { e.run = 0; this.emit('stop', { i, why }); }
    }
    e.t = e.run ? (e.t || 0) + dt : 0;
    // 気化器の氷:しめった空気で、しぼって飛ぶとつく
    const W2 = W.cheat > 0.5; e.ice = clamp(e.ice + (E.carb && e.run ? (W2 ? -0.06 : thr < 0.4 && !this.onG ? 0.0065 : -0.01) : -0.02) * dt); 
    const dm = mix - best, mf = clamp(1 - (dm > 0 ? dm * dm * 0.9 : dm * dm * 7)), lean = dm < -0.18 ? clamp((-dm - 0.18) * 4) : 0;
    const hot = clamp((e.cht - 235) / 30), tp = 0.05 + 0.95 * Math.pow(clamp(thr), 0.85);
    const pf = e.run * tp * dens * mf * (spark < 1 ? 0.8 : 1) * (1 - e.ice * 0.65) * (W2 ? 0.9 : 1) * (1 - hot * 0.25) * lerp(1, 0.78, cold * thr) * (1 - this.dmg.eng[i] * 0.45); e.pf = damp(e.pf, pf, 5, dt);
    e.rough = damp(e.rough, e.run * clamp((spark < 1 ? 0.35 : 0) + lean + e.ice * 0.8 + cold * 0.25 + hot * 0.3 + (E.radial ? 0.12 : 0.05) + this.dmg.prop[i] * 0.55 + this.dmg.eng[i] * 0.4), 2, dt);
    // 回転数
    const load = 0.86 + 0.17 * clamp(V / s.cruise); let tgt;
    if (e.run) { const free = E.idle + (E.max - E.idle) * Math.pow(clamp((e.pf / Math.max(0.3, dens) - 0.045) * 1.07), 0.62) * load; tgt = E.cs ? Math.min(free * 1.18, lerp(E.max * 0.6, E.max, this.g('prop', i))) : free * (0.94 + 0.06 * dens); }
    else tgt = Math.max(crank, V > s.vs * 0.9 ? V * E.mill * (E.cs ? this.g('prop', i) : 1) : 0);
    e.rpm += (tgt - e.rpm) * (1 - Math.exp(-dt * (e.run ? (e.rpm < 600 ? 1.6 : 2.6) : crank ? 5 : e.rpm > 300 ? 1.1 : 1.9))); if (e.rpm < 2 && tgt < 1) e.rpm = 0;
    e.map = damp(e.map, 29.9 * dens * (e.rpm > 150 ? 0.34 + 0.66 * tp : 1), 4, dt);
    const P = (1 - this.dmg.prop[i] * 0.5) * E.kw * 1000 * e.pf * clamp(e.rpm / E.max * 1.08, 0, 1.02) * 0.8, T0 = E.stat; e.thrust = P / Math.hypot(Math.max(V, 0), E.kw * 800 / T0) - (e.run ? 0 : clamp(e.rpm / 900) * V * V * 0.028 * E.kw / 100);
    // 温度と圧力
    e.oilT = damp(e.oilT, e.run ? 62 + 34 * e.pf : this.env.temp, e.run ? 0.02 : 0.004, dt); e.cht = damp(e.cht, e.run ? 95 + 185 * e.pf - this.g('cowl', i) * 38 * (0.4 + e.pf) - V * 0.3 : this.env.temp, e.run ? 0.035 : 0.012, dt);
    e.oilP = damp(e.oilP, clamp(e.rpm / 1000, 0, 1.15) * (4.2 + cold * 1.7), 2.2, dt); e.egt = damp(e.egt, e.run ? 470 + 230 * (1 - clamp(Math.abs(dm + 0.06) * 1.7)) + 60 * thr : this.env.temp, 0.5, dt);
    e.flow = e.run * (E.kw * 0.32 * (0.12 + e.pf) * (0.75 + 0.4 * mix)); for (const k of src) this.fuel[k] = Math.max(0, this.fuel[k] - e.flow * dt / 3600 / src.length / E.cap);
    if (hot > 0.02 && !e.hotW) { e.hotW = 1; this.emit('hot', { i }); } else if (e.cht < 225) e.hotW = 0;
    if (e.ice > 0.3 && !e.iceW) { e.iceW = 1; this.emit('ice', { i }); } else if (e.ice < 0.1) e.iceW = 0;
    e.ang += e.rpm / 60 * 6.283 * dt;
  }
  jet(e, i, dt, pw) {
    const W = this.sw, E = this.spec.eng, cut = this.g('cut', i), st = this.g('start', i), thr = this.g('thr', i), fuel = W.fuel && this.fuel.some((f) => f > 0.003) && (W.pump && pw || e.n1 > 0.4);
    e.crank = st && pw && e.n1 < 0.5 ? 1 : 0; if (st && e.n1 > 0.5) { if (W['start' + (i + 1)] !== undefined) W['start' + (i + 1)] = 0; this.emit('startcut', { i }); }
    e.fp = damp(e.fp, fuel ? 1 : 0, 2, dt);
    if (!e.lit && !e.broken && cut && fuel && W.ign && pw && e.n1 > 0.04) { e.lit = 1; e.hs = e.n1 < 0.13; this.emit('start', { i }); if (e.hs) this.emit('hotstart', { i }); }
    if (!e.lit && e.broken) e.hs = 0; if (e.lit && (!cut || !fuel || e.broken)) { e.lit = 0; this.emit('stop', { i, why: 'fuel' }); }
    if (e.hs && e.n1 > 0.3) e.hs = 0; e.run = e.lit;
    const tgt = e.lit ? (e.hs ? 0.17 : 0.52 + 0.48 * thr) : e.crank ? 0.23 : clamp(this.ias / 900, 0, 0.12), k = e.lit ? 0.16 + e.n1 * 0.65 : e.crank ? 0.28 : 0.13;
    e.n1 += (tgt - e.n1) * (1 - Math.exp(-dt * k)); e.rpm = e.n1 * 100; e.pf = clamp((e.n1 - 0.45) / 0.55);
    e.egt = damp(e.egt, e.lit ? (e.hs ? 930 : 430 + 270 * e.pf + 150 * smooth(0.45, 0.2, e.n1)) : this.env.temp, 0.6, dt); e.oilT = damp(e.oilT, e.lit ? 70 + 20 * e.pf : this.env.temp, 0.03, dt); e.oilP = damp(e.oilP, clamp(e.n1 * 2.2) * 4, 2, dt); e.cht = e.oilT;
    e.thrust = (1 - this.dmg.eng[i] * 0.5) * E.stat * Math.pow(e.pf, 1.45) * Math.pow(this.env.dens, 0.8) * (1 - this.ias / 620); e.flow = e.lit * (70 + 420 * e.pf); for (const k2 of [0, 1]) this.fuel[k2] = Math.max(0, this.fuel[k2] - e.flow * dt / 3600 / 2 / E.cap); e.rough = this.dmg.eng[i] * 0.6; e.ang += e.n1 * 200 * dt;
  }

  // ---------- 自動操縦(向き・高さを保つ) ----------
  steer(hd, alt, spd, dt, soft = 1) {
    const s = this.spec, herr = wrapPi((hd - this.heading) * DEG), rt = clamp(herr * 1.25, -0.52 * soft, 0.52 * soft), b = this.bank, c = this.in;
    c.ai = clamp((rt - b) * 1.7 + this.w.z * 0.55, -1, 1); c.ru = clamp(this.beta * 1.6, -0.5, 0.5);
    const vt = clamp((alt - this.pos.y) * 0.16, -s.climb * 1.2, s.climb * clamp((this.ias / s.vs - 1.2) / 0.35, 0, 1)), V = Math.max(this.ias, s.vs), gt = Math.asin(clamp(vt / Math.max(V, 20), -0.3, 0.3)), sl = clamp((s.vs * 1.28 - this.ias) * 0.03, 0, 0.4), fa = Math.asin(clamp(this.vs / Math.max(V, 20), -0.6, 0.6));
    this._i = clamp((this._i || 0) + (gt - fa) * dt * 0.6, -0.5, 0.5); c.el = clamp((gt - fa) * 2.2 + this._i - this.w.x * 0.9 + (1 / Math.max(0.6, Math.cos(b)) - 1) * 1.1 - sl, -0.7, 0.75);
    if (spd) { this._t = clamp((this._t ?? 0.6) + (spd - this.ias) * dt * 0.012, 0.1, 1); const v = clamp(this._t + (spd - this.ias) * 0.05 + vt * 0.03, 0.08, 1); for (const k of ['thr', 'thr1', 'thr2']) if (this.sw[k] !== undefined) this.sw[k] = damp(this.sw[k], v, 2, dt); }
  }
  pilot(dt) {
    const W = this.sw;
    if (this.copilot && this.sc) { // 相棒が遊覧航路を飛ぶ
      const P = this.sc.path, n = P.length; if (this.pi === undefined || (Math.hypot(P[this.pi].x - this.pos.x, P[this.pi].z - this.pos.z) > this.spec.cruise * 26 && this.t - this.piT > 8)) { let b = 1e18; const hx = Math.sin(this.heading * DEG), hz = -Math.cos(this.heading * DEG); for (let i = 0; i < n; i += 2) { const q = P[(i + 8) % n], dx = q.x - this.pos.x, dz = q.z - this.pos.z, d = Math.hypot(dx, dz), t = P[(i + 14) % n], tx = t.x - q.x, tz = t.z - q.z, k = (d + 150) * (1.7 - (dx * hx + dz * hz) / (d + 1)) * (1.6 - (tx * hx + tz * hz) / (Math.hypot(tx, tz) + 1) * 0.5); if (k < b) { b = k; this.pi = (i + 8) % n; } } this.piT = this.t; }
      const jet = this.spec.eng?.jet, L = this.spec.cruise * (jet ? 5 : 4.2); let k = 0; while (k++ < 60 && Math.hypot(P[this.pi].x - this.pos.x, P[this.pi].z - this.pos.z) < L) this.pi = (this.pi + 1) % n;
      const R = Math.max(this.V, 25) ** 2 / 6.2; for (let q = 0; q < 40; q++) { const p = P[this.pi], d = Math.hypot(p.x - this.pos.x, p.z - this.pos.z), e = Math.abs(wrapPi(Math.atan2(p.x - this.pos.x, -(p.z - this.pos.z)) - this.heading * DEG)); if (d < R * 2.1 && e > 1.05) this.pi = (this.pi + 1) % n; else break; } // 小回りがきかない所はとばす
      const a = P[this.pi], hd = Math.atan2(a.x - this.pos.x, -(a.z - this.pos.z)) / DEG; let alt = a.y + 8; for (let q = 1; q < 7; q++) alt = Math.max(alt, this.T.heightAt(this.pos.x + (a.x - this.pos.x) * q / 5, this.pos.z + (a.z - this.pos.z) * q / 5) + 45 - q * 4);
      const vx = this.vel.x, vz = this.vel.z; for (let q = 1; q < 9; q++) alt = Math.max(alt, this.T.heightAt(this.pos.x + vx * q * 1.5, this.pos.z + vz * q * 1.5) + 80, this.T.heightAt(this.pos.x + (vx - vz * 0.35) * q * 1.5, this.pos.z + (vz + vx * 0.35) * q * 1.5) + 50, this.T.heightAt(this.pos.x + (vx + vz * 0.35) * q * 1.5, this.pos.z + (vz - vx * 0.35) * q * 1.5) + 50); // 行く手の山
      if (W.cheat !== undefined && this.en[0] && this.spec.eng.carb) { if (this.en[0].ice > 0.08) W.cheat = 1; else if (this.en[0].ice < 0.01) W.cheat = 0; }
      const low = clamp((alt - this.pos.y - 40) / 60) * clamp((140 - this.agl) / 80); this.steer(hd, alt, this.spec.cruise * (jet ? 0.68 : 0.92), dt, (jet ? 1.9 : 1.15) * (1 - low * 0.65)); return true;
    }
    if (W.ap && (this.bus || this.spec.noElec) && this.gyro > 0.5 && !this.onG) { if (!this.apOn) { this.apOn = 1; this.apH = this.heading; this.apA = this.pos.y; this._i = 0; } if (Math.abs(this.man.ai) > 0.3) this.apH = this.heading + this.bank / DEG * 0.4; if (Math.abs(this.man.el) > 0.3) { this.apA = this.pos.y + this.vs * 1.5; } const m = this.man; if (Math.abs(m.ai) > 0.3 || Math.abs(m.el) > 0.3) return false; this.steer(this.apH, this.apA, 0, dt, 0.8); return true; }
    this.apOn = 0; return false;
  }

  // ---------- 1コマ進める ----------
  step(dt) {
    dt = Math.min(dt, 0.06); this.man = { ai: this.in.ai, el: this.in.el, ru: this.in.ru };
    this.systems(dt);
    if (this.spec.balloon) { this.balloon(dt); this.after(dt); return; }
    const auto = this.pilot(dt), c = this.in, s = this.spec;
    let ai = c.ai, el = c.el, ru = c.ru;
    if (this.easy && !auto && !this.onG) { ru = clamp(ru + this.beta * 1.8, -1, 1); if (Math.abs(ai) < 0.05) ai = clamp(-this.bank * 0.7 + this.w.z * 0.2, -0.5, 0.5); else if (Math.abs(this.bank) > 0.95 && Math.sign(this.bank) === Math.sign(ai)) ai *= 0.1; el = clamp(el + (1 / Math.max(0.5, Math.cos(this.bank)) - 1) * 0.55, -1, this.alpha > s.as * 0.82 ? 0.1 : 1); }
    const r = 1 - Math.exp(-dt * 20); this.st.ai += (ai - this.st.ai) * r; this.st.el += (el - this.st.el) * r; this.st.ru += (ru - this.st.ru) * r;
    this.env.wind.copy(this.windAt(this.pos, _c)); const n = Math.max(1, Math.ceil(dt / 0.0045)), h = dt / n; for (let i = 0; i < n; i++) this.sub(h);
    if (this.q.x !== this.q.x) { this.crash = 'reset'; this.q.identity(); this.pos.set(0, 900, 0); this.vel.set(0, 0, 0); this.w.set(0, 0, 0); }
    this.after(dt);
  }
  sub(dt) {
    const s = this.spec, W = this.sw, m = s.m, q = this.q, w = this.w, dm = this.dmg, iq = _q.copy(q).invert();
    const va = _a.copy(this.vel).sub(this.env.wind).applyQuaternion(iq), V = va.length(), u = Math.max(-va.z, 0.01), al = this.alpha = Math.atan2(-va.y, Math.max(u, 1.5)), be = this.beta = Math.atan2(va.x, Math.max(u, 3)), dens = this.env.dens, qd = 0.5 * RHO * dens * V * V;
    this.ias = u * Math.sqrt(dens); const gnd = Math.max(0, this.agl), span = s.span || 11;
    // 揚力:角度をつけすぎると失速
    const fl = this.flap, as = s.as - fl * 0.02, CLl = s.cl0 + s.cla * al + fl * s.clf + (this.onG ? 0 : this.st.el * s.dl * clamp((this.ias / s.vs - 1.15) * 2.5)); // dl:桿を引いたとたんに、つばさの力がふえる(上下の動きを機敏に)
    let CL = CLl; const over = Math.abs(al) - as;
    if (over > 0) { const top = s.cl0 * Math.sign(al) + s.cla * as + (al > 0 ? fl * s.clf : 0); CL = Math.sign(al) * (top * Math.exp(-over * 5) + 0.55 * Math.sin(2 * Math.min(Math.abs(al), 1.5)) * (1 - Math.exp(-over * 5))); }
    this.stall = V > 8 && !this.onG ? clamp(1 + over / 0.05) : 0; const icef = 1;
    CL *= 1 - this.spoil * (s.spL || 0.25); const kge = s.k * (1 - 0.5 * Math.exp(-gnd / span * 4.5));
    const CD = s.cd0 + kge * CL * CL + fl * fl * s.cdf + this.spoil * (s.spD || 0.06) + (s.retract ? this.gear * 0.02 : 0) + (over > 0 ? Math.min(over, 0.6) * 0.9 : 0) + Math.abs(be) * 0.12;
    const dw = this.dmg.wing, wl = this.wl(0), wr = this.wl(1), ws = wl + wr, L = qd * s.S * CL * (1 - ws * 0.13), D = qd * s.S * (CD + ws * 0.012 + this.dmg.belly * 0.006 + this.dmg.nose * 0.006), F = _b.set(0, 0, 0), vd = _r.copy(va).multiplyScalar(V > 0.1 ? 1 / V : 0);
    F.addScaledVector(vd, -D); const lx = 0, ly = -vd.z, lz = vd.y; F.x += lx * L; F.y += ly * L; F.z += lz * L; F.x -= qd * s.S * 0.55 * Math.sin(be);
    let th = 0; for (const e of this.en) th += e.thrust; F.z -= th;
    // かじの効き(速いほどよく効く。プロペラ後流のぶん地上でも少し効く)
    const kw = V / s.vref, wash = this.en.length && !s.eng.jet ? clamp(th / s.eng.stat / this.en.length) * 0.16 : 0, k = Math.min(kw * kw * dens, 4), ke = k + wash, kd = Math.max(kw * dens, 0.05), st = this.st, eff = (1 - this.stall * 0.45 * (over > 0 ? 1 : 0)) * (1 - ws * 0.22), te = 1 - this.dmg.tail * 0.35;
    const A = s.A, ax = ke * A * (s.E * st.el * te + 0.1 * W.trim) - k * A * (al - s.a0) - kd * s.Dq * w.x - fl * k * A * 0.012;
    let az = -k * s.Ai * st.ai * eff + k * s.Lb * be - kd * s.Dp * w.z + k * s.Ai * 0.42 * (wl - wr), ay = -k * s.Nb * be - ke * s.Ru * st.ru - kd * s.Dr * w.y + k * s.Ad * st.ai + k * 0.5 * (wl - wr);
    if (over > 0) az += Math.sin(this.t * 2.1) * over * 5; if (!this.easy && !s.eng?.jet && this.en.length) { const tq = (this.en[0].pf + (this.en[1]?.pf ?? this.en[0].pf)) / 2; ay += tq * (s.tq ?? 0.05) * (1.2 - Math.min(kw, 1)); }
    if (this.en.length > 1) ay += (this.en[1].thrust - this.en[0].thrust) * (s.engX || 2) / (m * s.ry * s.ry); // 片方だけだと曲がる
    w.x += ax * dt; w.y += ay * dt; w.z += az * dt;
    const acc = F.applyQuaternion(q).divideScalar(m); this.nzA = _r.copy(acc).dot(_a.set(0, 1, 0).applyQuaternion(q)) / G; acc.y -= G;
    // ウインチ
    if (W.hook && s.glider && this.winch > 0) { const wx = this.wp[0] - this.pos.x, wy = this.wp[1] - this.pos.y, wz = this.wp[2] - this.pos.z, d = Math.hypot(wx, wy, wz), pull = this.winch * clamp((30 - V) * 0.6 + 2, 0, 7.5); acc.x += wx / d * pull; acc.y += wy / d * pull; acc.z += wz / d * pull; if (d < 130 || -wy / Math.hypot(wx, wz) > 2.6) { W.hook = 0; this.winch = 0; this.emit('release', { auto: 1 }); } }
    // 車輪・そり・フロート
    let on = false, onW = false; const pts = s.gear, nP = pts.length, T = this.T; _c.set(0, 0, 0); let tx = 0, ty = 0, tz = 0;
    for (let gi = 0; gi < nP; gi++) {
      const p = pts[gi]; if (dm.gear[gi] >= 1 || (p.k === 'wheel' && s.retract && this.gear < 0.9)) continue;
      const rw = _r.set(p.p[0], p.p[1], p.p[2]).applyQuaternion(q), X = this.pos.x + rw.x, Y = this.pos.y + rw.y, Z = this.pos.z + rw.z, gh = T.heightAt(X, Z), wat = gh < 0.0, sf = wat ? 0 : gh, pen = sf - Y;
      if (pen <= 0) continue; if (wat && p.k !== 'float') { this.wet(V); acc.x -= this.vel.x * 0.5 / nP; acc.z -= this.vel.z * 0.5 / nP; continue; }
      on = true; if (wat) onW = true;
      // 点の速度 = 重心の速度 + 回転
      const ww = _a.copy(w).applyQuaternion(q), vx = this.vel.x + ww.y * rw.z - ww.z * rw.y, vy = this.vel.y + ww.z * rw.x - ww.x * rw.z, vz = this.vel.z + ww.x * rw.y - ww.y * rw.x;
      if (this.legHit(gi, p, vx, vy, vz, pen, wat, X, Z)) continue;
      const ks = m * G / nP / (p.k === 'float' ? 0.22 : 0.11), cs = 2 * Math.sqrt(ks * m / nP) * (p.k === 'float' ? 0.75 : 0.42), fn = clamp(ks * pen - cs * vy, 0, m * 60 / nP);
      const f = this.fwd(new V3()); f.y = 0; f.normalize(); const sg = p.p[2] > 0 ? 1 : -1; // 前輪と尾輪では、切る向きが逆
      let sa = p.steer ? sg * st.ru * p.steer * (1 / (1 + V * 0.06)) : 0; if (p.k === 'float' && wat) sa = p.steer ? sg * st.ru * 0.5 * this.wrud : 0;
      const ca = Math.cos(sa), sn = Math.sin(sa), fx = f.x * ca + f.z * sn, fz = -f.x * sn + f.z * ca, vl = vx * fx + vz * fz, vs = vx * -fz + vz * fx;
      let fl2, fs;
      if (p.k === 'float' && wat) { const hump = Math.exp(-(((Math.abs(vl) - s.vs * 0.42) / (s.vs * 0.25)) ** 2)); fl2 = -Math.sign(vl) * fn * (0.035 + 0.13 * hump) * clamp(Math.abs(vl) / 2) - vl * m * 0.02 / nP; fs = clamp(-vs * m * 1.6 / nP, -fn * 0.8, fn * 0.8); if (p.steer && this.wrud > 0.5) fs *= 1.5; }
      else { const br = p.brake ? Math.max(this.in.brake, W.brake) : 0, mu = (p.k === 'wheel' ? 0.022 : 0.12) + br * 0.42 + (p.k === 'float' ? 0.3 : 0); fl2 = clamp(-vl * m * 9 / nP, -fn * mu, fn * mu); fs = clamp(-vs * m * 9 / nP, -fn * 0.75, fn * 0.75); }
      const Fx = fx * fl2 - fz * fs, Fz = fz * fl2 + fx * fs; acc.x += Fx / m; acc.y += fn / m; acc.z += Fz / m; tx += rw.y * Fz - rw.z * fn; ty += rw.z * Fx - rw.x * Fz; tz += rw.x * fn - rw.y * Fx;
    }
    if (on) { const t = _a.set(tx, ty, tz).applyQuaternion(iq); w.x += t.x / (m * s.rx * s.rx) * dt; w.y += t.y / (m * s.ry * s.ry) * dt; w.z += t.z / (m * s.rz * s.rz) * dt; w.multiplyScalar(1 - dt * (V < 3 ? 1.5 : 0.25)); }
    if (on && !this.onG) { this.touchVs = -this.vel.y; if (this.airT > 4 && this.t - (this.hitT ?? -99) > 4) this.emit('touch', { vs: -this.vel.y, water: onW, bank: this.bank, spd: V }); else this.emit('bump', { vs: -this.vel.y, water: onW }); }
    if (!on && this.onG) this.liftT = this.t; this.onG = on; this.onW = onW;
    this.hullHit(dt, acc, V);
    this.vel.addScaledVector(acc, dt); this.pos.addScaledVector(this.vel, dt); this.nz = damp(this.nz, on || this.hullOn ? 1 + (acc.y) / G : this.nzA, 14, dt);
    const wn = w.length(); if (wn > 1e-6) q.multiply(_q.setFromAxisAngle(_a.copy(w).divideScalar(wn), wn * dt)).normalize();
    this.vs = this.vel.y; this.V = V;
  }
  // ---------- ぶつかったとき ----------
  // つばさの失われぐあい(0〜2)。曲がると少し、折れると大きい
  wl(i) { const d = this.dmg.wing[i]; return d >= 1 ? 1 : d > 0.3 ? 0.3 : 0; }
  hit(part, sev, X, Y, Z, d = {}) { this.hitT = this.t; this.hurt = 1; this.emit('hit', { part, sev, x: X, y: Y, z: Z, ...d }); }
  // 脚:強く落とすと折れる
  legHit(i, p, vx, vy, vz, pen, wat, X, Z) {
    const was = this.lc?.[i] || -9; (this.lc ||= [])[i] = this.t; if (this.t - was < 0.12 && pen < 0.6) return false; const g = wat ? [0, 0] : this.T.slopeAt(X, Z, 5), vn = -(vy - vx * g[0] - vz * g[1]) / Math.hypot(1, g[0], g[1]), lim = p.k === 'float' ? 6.2 : p.k === 'skid' ? 6 : 4.8;
    if (vn < lim && pen < 0.6) return false; if (this.airT < 0.5 && this.vel.length() < 5) return false; const D = this.dmg.gear; D[i] = 1; if (p.k === 'float') this.spec.gear.forEach((q, j) => { if (Math.sign(q.p[0]) === Math.sign(p.p[0])) D[j] = 1; });
    this.vel.y *= 0.45; this.hit('gear', clamp(vn / 9), X, this.T.surface(X, Z), Z, { i }); return true;
  }
  wet(V) { // 陸の機体が、水におりてしまった
    if (this.ditch) return; if (-this.vel.y > 5.5 || V > this.spec.vs * 2.1) { this.crash = 'water'; return; } this.ditch = 1; this.dmg.belly = Math.max(this.dmg.belly, 0.2); this.en.forEach((e) => { e.broken = 1; }); this.copilot = false; this.hit('water', clamp(V / 40), this.pos.x, 0, this.pos.z);
  }
  // 胴体・つばさ・尾翼。ばねと摩擦でささえ、いきおいに応じてこわれる
  hullHit(dt, acc, V) {
    const s = this.spec, D = this.dmg, T = this.T, q = this.q, w = this.w, m = s.m; let on = 0, tx = 0, ty = 0, tz = 0; const vt = Math.max(0, V); if (this.crash) return;
    for (let i = 0; i < s.hull.length; i++) {
      const p = s.hull[i], k = i === 0 ? 'nose' : i === 1 ? 'wl' : i === 2 ? 'wr' : p[1] > 0.8 ? 'top' : p[2] > 2.6 ? 'tail' : 'belly', wing = i === 1 || i === 2, cutW = wing && D.wing[i - 1] >= 1 ? 0.7 : 1;
      const rw = _r.set(p[0] * cutW, p[1], p[2]).applyQuaternion(q), X = this.pos.x + rw.x, Y = this.pos.y + rw.y, Z = this.pos.z + rw.z; if (Y > this.pos.y - 0.2 && this.agl > 60) continue; const h = T.heightAt(X, Z), wat = h < 0, pen = (wat ? 0 : h) - Y - 0.06; if (pen <= 0) continue;
      const g = wat ? [0, 0] : T.slopeAt(X, Z, 6), nl = 1 / Math.hypot(1, g[0], g[1]), nx = -g[0] * nl, ny = nl, nz = -g[1] * nl, ww = _a.copy(w).applyQuaternion(q), vx = this.vel.x + ww.y * rw.z - ww.z * rw.y, vy = this.vel.y + ww.z * rw.x - ww.x * rw.z, vz = this.vel.z + ww.x * rw.y - ww.y * rw.x, vn = -(vx * nx + vy * ny + vz * nz);
      if (wat && !s.water) this.wet(V); if (this.crash) return; const fresh = this.t - (this.hc[i] ?? -9) > 0.15; this.hc[i] = this.t; on = 1;
      if (fresh && this.impact(k, vn, V, wat, X, Y, Z)) return; if (V > 7 && !wat) { this.scrape = Math.min(1, V / 28); if (wing) { const a = D.wing[i - 1]; D.wing[i - 1] = Math.min(1.2, a + dt * V * 0.014); if ((a < 0.3 && D.wing[i - 1] >= 0.3) || (a < 1 && D.wing[i - 1] >= 1)) this.hit(k, 0.7, X, Y, Z); } else if (k === 'nose') D.nose = Math.min(1, D.nose + dt * V * 0.004); else if (k === 'belly') D.belly = Math.min(1, D.belly + dt * V * 0.006); }
      const ks = m * G / (wat ? 0.5 : 0.16) / 2, cs = 2 * Math.sqrt(ks * m / 2) * 0.5, fn = clamp(ks * pen + cs * vn, 0, m * 45), tvx = vx + nx * vn, tvy = vy + ny * vn, tvz = vz + nz * vn, tv = Math.hypot(tvx, tvy, tvz), fr = -Math.min(fn * (wat ? 0.7 : wing ? 0.3 : 0.42), m * 4 * tv) / Math.max(tv, 0.01), Fx = nx * fn + tvx * fr, Fy = ny * fn + tvy * fr, Fz = nz * fn + tvz * fr;
      acc.x += Fx / m; acc.y += Fy / m; acc.z += Fz / m; tx += rw.y * Fz - rw.z * Fy; ty += rw.z * Fx - rw.x * Fz; tz += rw.x * Fy - rw.y * Fx; if (pen > 1.2) this.pos.y += (pen - 1.2) * 0.2;
    }
    if (on) { const t = _a.set(tx, ty, tz).applyQuaternion(_q.copy(q).invert()), c = (v) => clamp(v, -60, 60); w.x += c(t.x / (m * s.rx * s.rx)) * dt; w.y += c(t.y / (m * s.ry * s.ry)) * dt; w.z += c(t.z / (m * s.rz * s.rz)) * dt; w.multiplyScalar(1 - dt * (V < 4 ? 3 : 1)); this.hurt = this.hurt || V > 7 ? 1 : 0; this.onG = true; this.copilot = false; } else this.scrape = Math.max(0, this.scrape - dt * 6);
    if (on && V < 7) this.scrape = Math.max(0, this.scrape - dt * 3); this.hullOn = on;
  }
  // 当たったいきおい(面にむかう速さ vn)で、どこがこわれるかを決める。大破なら true
  impact(k, vn, V, wat, X, Y, Z) {
    const D = this.dmg, s = this.spec, wing = k === 'wl' || k === 'wr'; if (!wing && k !== 'top' && (vn > 9.5 || (vn > 6 && V > 65))) { this.crash = wat ? 'water' : 'ground'; return true; } if (vn < 0.8 && V < 6) return false; const wk = wat ? 0.6 : 1, sev = clamp(vn / 8 + V / 120);
    if (wing) { const i = k === 'wl' ? 0 : 1; D.wing[i] = Math.min(1.2, D.wing[i] + (vn * 0.11 + V * 0.007) * wk); } else if (k === 'nose') D.nose = Math.min(1, D.nose + vn * 0.11 * wk + V * 0.005); else if (k === 'tail') D.tail = Math.min(1, D.tail + vn * 0.13 * wk); else D.belly = Math.min(1, D.belly + vn * 0.09 * wk + V * 0.002);
    // プロペラが地面をたたく
    if (!s.eng?.jet && this.en.length && ((k === 'nose' && this.en.length === 1) || (this.en.length > 1 && k === 'belly') || (this.en.length > 1 && wing && vn > 2))) this.en.forEach((e, i) => { if (this.en.length > 1 && wing && i !== (k === 'wl' ? 0 : 1)) return; if (e.rpm < 200) { D.prop[i] = Math.max(D.prop[i], vn > 2 ? 0.4 : 0); return; } if (D.prop[i] < 1) { D.prop[i] = 1; D.eng[i] = Math.max(D.eng[i], 0.35 + 0.5 * e.pf); if (e.pf < 0.5 || V < 25) e.broken = 1; this.emit('strike', { i }); } });
    if (k === 'nose' && vn > 4) this.en.forEach((e, i) => { D.eng[i] = Math.min(1, D.eng[i] + vn * 0.07); }); if (s.eng?.jet && k === 'belly' && vn > 3) this.en.forEach((e, i) => { D.eng[i] = Math.min(1, D.eng[i] + vn * 0.08); });
    this.hit(k, sev, X, Y, Z, { wat }); return false;
  }
  balloon(dt) {
    const s = this.spec, W = this.sw, dens = this.env.dens, Ta = 288 - this.pos.y * 0.0065; if (this.y0 === undefined) this.y0 = this.T.heightAt(this.pos.x, this.pos.z);
    // 種火 → バーナー
    const gas = W.tk && this.tank[W.tk - 1] > 0; if (W.ign && gas && W.pilot && !this.pilotLit) { this.pilotLit = 1; this.emit('pilot'); } if ((!W.pilot || !gas) && this.pilotLit) { this.pilotLit = 0; this.emit('pilotout'); }
    const b = this.pilotLit * ((W.b1 ? 1 : 0) + (W.b2 ? 1 : 0)); this.burn = damp(this.burn, b, 12, dt); if (gas) this.tank[W.tk - 1] = Math.max(0, this.tank[W.tk - 1] - b * dt / 620);
    this.envT += (this.burn * 3.1 - (this.envT - (Ta - 273)) * 0.0052 - W.vent * 2.4 * (1 + Math.max(0, this.envT - 60) * 0.008)) * dt; this.envT = clamp(this.envT, Ta - 273, 128);
    const Te = this.envT + 273, lift = RHO * dens * s.vol * (1 - Ta / Te) * G, Mi = s.m + s.vol * RHO * dens, wd = this.windAt(this.pos, _c); this.env.wind.copy(wd);
    let vr = this.vel.y - wd.y * 0.8, a = (lift - s.m * G) / Mi - Math.sign(vr) * 0.5 * RHO * dens * 0.85 * 250 * vr * vr / Mi;
    const gh = this.T.surface(this.pos.x, this.pos.z) + s.sit, on = this.pos.y <= gh + 0.03; let k = 0.16;
    if (on) { if (!this.onG && this.airT > 4) this.emit('touch', { vs: -this.vel.y, water: this.T.heightAt(this.pos.x, this.pos.z) < 0, bank: 0, spd: Math.hypot(this.vel.x, this.vel.z) }); if (this.vel.y < 0) this.vel.y *= -0.1; this.pos.y = Math.max(this.pos.y, gh); if (a < 0) a = 0; if (lift < s.m * G * 1.01 || W.brake) { this.vel.x = damp(this.vel.x, 0, 2.2, dt); this.vel.z = damp(this.vel.z, 0, 2.2, dt); k = 0; if (W.brake && a > 0) a = 0; } }
    this.onG = on && a <= 0.02; this.onW = false; this.vel.y += a * dt; if (k) { this.vel.x += (wd.x - this.vel.x) * k * dt; this.vel.z += (wd.z - this.vel.z) * k * dt; }
    this.pos.addScaledVector(this.vel, dt); if (this.pos.y < gh) this.pos.y = gh; const turn = ((W.tr ? 1 : 0) - (W.tl ? 1 : 0)); this.spin = damp(this.spin || 0, turn * 0.22, 0.5, dt); this.w.set(0, -this.spin, 0); this.yaw = (this.yaw || 0) - this.spin * dt;
    const sx = (wd.x - this.vel.x) * 0.008, sz = (wd.z - this.vel.z) * 0.008; this.q.setFromEuler(new THREE.Euler(sz + Math.sin(this.t * 0.7) * 0.008, this.yaw - (this.launch?.hd || 0) * DEG, -sx + Math.sin(this.t * 0.53) * 0.008, 'YXZ')); this.vs = this.vel.y; this.ias = Math.hypot(this.vel.x, this.vel.z); this.V = this.vel.length(); this.nz = 1 + a / G; this.alpha = this.beta = 0; this.stall = 0;
  }
  after(dt) {
    if (!this.onG) { this.airT += dt; this.hours += dt; this.dist += Math.hypot(this.vel.x, this.vel.z) * dt; this.stopT = 0; if (this.airT > 4 && !this.flew) { this.flew = 1; this.emit('takeoff'); } }
    else { if (this.vel.length() < 1.2) { this.stopT += dt; if (this.stopT > 1.2 && this.flew) { this.flew = 0; this.airT = 0; this.emit('stopped'); } } else this.stopT = 0; if (this.V > 6 && this.airT > 0.2 && this.stopT === 0 && !this.flew) this.airT = 0; }
    this.maxG = Math.max(this.maxG, this.nz);
    // 遠くへ行きすぎたら、やさしく押しもどす風
    const R = Math.hypot(this.pos.x, this.pos.z); if (R > 11500) { const k = (R - 11500) / 2000 * 6 * dt; this.vel.x -= this.pos.x / R * k; this.vel.z -= this.pos.z / R * k; if (!this.far) { this.far = 1; this.emit('far'); } } else if (R < 10500) this.far = 0;
  }
  startWinch() { const s = this.launch, d = s.hd * DEG; const X = this.pos.x + Math.sin(d) * 1150, Z = this.pos.z - Math.cos(d) * 1150; this.wp = [X, this.T.heightAt(this.pos.x, this.pos.z), Z]; this.winch = 1; this.sw.brake = 0; this.emit('winch'); }
}
