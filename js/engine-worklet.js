// エンジン音を1サンプルずつ計算する(音専用の処理)。録音は使わず、音の出るしくみを順にたどる
//  レシプロ:気筒の爆発 → 左右の排気管(音の往復)→ 消音器 → 機体の板のひびき + 吸気 + 弁や歯車 + プロペラ
//  ジェット:圧縮機の羽根の高い音(わずかにずれた2本のうなり)+ 燃焼のごう音 + 噴流
const TAU = Math.PI * 2;
class Bq { // ひびき(共鳴)をつくるフィルター
  constructor(f, q, g) { const w = TAU * Math.min(f, sampleRate * 0.45) / sampleRate, a = Math.sin(w) / (2 * q), n = 1 / (1 + a); this.b = a * n; this.a1 = -2 * Math.cos(w) * n; this.a2 = (1 - a) * n; this.g = g; this.z1 = this.z2 = 0; }
  p(x) { const y = this.b * x + this.z1; this.z1 = this.z2 - this.a1 * y; this.z2 = -this.b * x - this.a2 * y; return y * this.g; }
}
class Pipe { // 排気管:口もとで裏がえって返ってくる
  constructor(f, r, damp) { this.n = Math.max(8, sampleRate / f / 4 * 2); this.d = new Float32Array(4096); this.i = 0; this.l = 0; this.r = r; this.k = damp; }
  p(x) { const t = this.i - this.n + 4096, a = Math.floor(t), f = t - a, v = this.d[a & 4095] * (1 - f) + this.d[(a + 1) & 4095] * f; this.l += this.k * (v - this.l); const y = x - this.l * this.r; this.d[this.i] = y; this.i = (this.i + 1) & 4095; return y; }
}
class EngineSynth extends AudioWorkletProcessor {
  static get parameterDescriptors() { const p = (name, defaultValue = 0) => ({ name, defaultValue, automationRate: 'k-rate' }); return [p('rpm'), p('load'), p('rough'), p('run'), p('crank'), p('gain'), p('n1'), p('ext'), p('dop', 1), p('fly')]; }
  constructor(o) {
    super(); this.c = { cyl: 4, blades: 2, pipe: 110, body: 600, max: 2700, radial: false, jet: false, prop: 1, ...(o.processorOptions || {}) }; this.init();
  }
  init() {
    const c = this.c, R = Math.random;
    this.v = { rpm: 0, load: 0, rough: 0, ext: 0, n1: 0, gain: 0, fly: 0 }; this.cy = 0; this.k = 0; this.wob = 0; this.wt = 0;
    this.ca = Float32Array.from({ length: c.cyl }, () => 1 + (R() - 0.5) * (c.radial ? 0.42 : 0.3)); this.ct = Float32Array.from({ length: c.cyl }, () => (R() - 0.5) * (c.radial ? 0.09 : 0.06)); // 気筒ごとの個性
    this.bk = [0, 1].map((i) => ({ x: 0, a: 0, b: 0, e: 0, nl: 0, p1: new Pipe(c.pipe * (1 + i * 0.07), 0.62, 0.42), p2: new Pipe(c.pipe * 2.63 * (1 - i * 0.05), 0.4, 0.55), m1: 0, m2: 0, o: 0 }));
    const b = c.body / 600; this.body = [[62, 3.2, 0.95], [104 * b, 5, 1.0], [168 * b, 6, 0.95], [247 * b, 7, 0.85], [395 * b, 8, 0.8], [610 * b, 9, 0.6], [980 * b, 9, 0.42]].map((q) => [new Bq(q[0], q[1], q[2]), new Bq(q[0] * 1.037, q[1], q[2])]);
    this.mech = [[1450, 9, 0.9], [2350, 12, 0.8], [3700, 14, 0.55], [5600, 12, 0.3]].map((q) => new Bq(...q)); this.intk = [new Bq(210 * b, 1.6, 1), new Bq(430 * b, 2.2, 0.7)];
    this.pres = [0, 1].map(() => ({ l: 0, h: 0, f: [[430 * b, 1.1, 1], [820 * b, 1.3, 0.95], [1450, 1.5, 0.8], [2300, 1.6, 0.5]].map((q) => new Bq(...q)) })); // 小さなスピーカーでも聞こえる「ばたばた・ぶおん」の帯
    this.bp = R(); this.rp = 0; this.gp = 0; this.sp = 0; this.fp = 0; this.v1 = this.v2 = this.v3 = 0; this.vb = [0, 0]; this.vl = [0, 0]; this.tk = 0; this.te = 0; this.hp = [0, 0]; this.pop = 0; this.st = 0; this.cl = 0;
    this.j = [0, 0, 0, 0, 0, 0, 0, 0]; this.w = Float64Array.from({ length: 12 }, R); this.fl = 0; this.fl2 = 0; this.s1 = 0;
  }
  process(_, outs, P) {
    const L = outs[0][0], Rr = outs[0][1] || L, N = L.length, sr = sampleRate, c = this.c, v = this.v, run = P.run[0] > 0.5, crank = P.crank[0] > 0.5, dop = P.dop[0], q = 1 - Math.exp(-N / sr / 0.03);
    for (const k in v) v[k] += (P[k][0] - v[k]) * q; if (P.gain[0] < 1e-4 && v.gain < 1e-4) { L.fill(0); Rr.fill(0); return true; }
    const g0 = this.g ?? 0, g1 = v.gain; this.g = g1; this.wt -= N / sr; if (this.wt < 0) { this.wt = 0.05 + Math.random() * 0.12; this.wn = (Math.random() - 0.5) * 2; } this.wob += ((this.wn || 0) - this.wob) * 0.04;
    c.jet ? this.jet(L, Rr, N, sr, run, dop, g0, g1) : this.piston(L, Rr, N, sr, run, crank, dop, g0, g1);
    if (!Number.isFinite(L[N - 1] + Rr[N - 1])) { L.fill(0); Rr.fill(0); this.g = 0; this.init(); } return true; // 計算がこわれたら、はじめからやりなおす
  }
  piston(L, Rr, N, sr, run, crank, dop, g0, g1) {
    const c = this.c, { load, rough, ext } = this.v, rpm = this.v.rpm * (1 + this.wob * (0.004 + rough * 0.03)), rev = rpm / 60 * dop / sr, cyc = rev / 2, idle = Math.max(0, 1 - rpm / (c.max * 0.5)), M = rpm / c.max;
    const tr = Math.exp(-1 / (sr * (0.00042 + (1 - load) * 0.0006))), td = Math.exp(-1 / (sr * (0.0021 + (1 - load) * 0.0016))), kn = 1 - Math.exp(-TAU * (900 + load * 3200) / sr), muf = 1 - Math.exp(-TAU * (c.body * (1.1 + load * 1.7) + ext * 1500) / sr), ovr = run && load < 0.14 && M > 0.45 ? 1 : 0, em = Math.exp(-1 / (sr * 0.0022));
    const hc = 1 - Math.exp(-TAU * 190 / sr), drv = 2.2 + idle * 3.2 + load * 0.8, pv = (0.5 + idle * 1.1 + load * 0.22) * (run ? 1 : 0.5);
    const H = c.blades > 2 ? 9 : 12, mt = Math.min(0.93, 0.3 + M * 0.6), ph = []; let ps = 0; for (let h = 1; h <= H; h++) { ph.push(Math.pow(mt, h * 1.25) * (h < 2 ? 0.75 : 1)); ps += ph[h - 1]; } const pg = c.prop * M * M * (0.2 + 0.8 * load) * (0.55 + ext * 0.35) / ps, vk = 0.05 + M * 0.06;
    for (let i = 0; i < N; i++) {
      const n1 = Math.random() * 2 - 1, n2 = Math.random() * 2 - 1;
      // ---- 爆発:つぎの気筒の番が来たら、排気の弁がひらいて、圧力がどっと出る
      this.cy += cyc * c.cyl; if (this.cy >= 1 + this.ct[this.k]) { this.cy -= 1; const k = this.k = (this.k + 1) % c.cyl, b = this.bk[c.radial ? k & 1 : k >> 1 & 1 ^ k & 1];
        let a = run ? (0.3 + 0.7 * load) * this.ca[k] * (1 + (Math.random() - 0.5) * (0.16 + rough * 0.9 + idle * 0.5)) : crank || rpm > 30 ? 0.1 : 0; if (run && Math.random() < rough * 0.3 + idle * 0.035) a *= 0.2; if (ovr && Math.random() < 0.09) a += 0.5 + Math.random() * 0.6; // 息つき・アフターファイア
        b.x += a; this.te += 0.5 + Math.random() * 0.6; this.cl = 1; }
      let ex = 0, exL = 0, exR = 0; for (let s = 0; s < 2; s++) { const b = this.bk[s]; b.a = b.a * tr + b.x; b.x = 0; b.b = b.b * td + b.a * (1 - tr); b.e += 0.02 * (b.b - b.e); const p = b.b * 1.9 - b.e * 1.4; b.nl += kn * ((s ? n1 : n2) - b.nl); const x = p + b.b * b.nl * (0.5 + 1.1 * load + ext * 0.3);
        const y = b.p1.p(x) * 0.6 + b.p2.p(x) * 0.5; { const e = this.pres[s]; e.l += hc * (y - e.l); const u = Math.tanh((y - e.l) * drv); e.h = 0; for (const q of e.f) e.h += q.p(u); } b.m1 += muf * (y - b.m1); b.m2 += muf * (b.m1 - b.m2); const z = b.m2 + (b.m1 - b.m2) * 0.35 + (y - b.m1) * (0.05 + ext * 0.13); s ? (exR = z) : (exL = z); ex += z; }
      // ---- 吸気の「ごうっ」と、弁・歯車・過給機
      const br = 0.5 + 0.5 * Math.cos(TAU * this.cy), it = (this.intk[0].p(n1) + this.intk[1].p(n1)) * br * (run ? load * 0.5 : 0) * (0.3 + M);
      this.tk += cyc * c.cyl * 2; if (this.tk >= 1) { this.tk -= 1; this.te += 0.35 + Math.random() * 0.5; } this.te *= em; let me = 0; const hit = this.te * n2; for (const m of this.mech) me += m.p(hit); me *= 0.11 * Math.min(1, rpm / 250) * (c.radial ? 1.25 : 1) * (1 - ext * 0.45);
      this.gp += rev * 23; this.gp -= Math.floor(this.gp); this.sp += rev * 71.3; this.sp -= Math.floor(this.sp); const gw = Math.sin(TAU * this.gp) * 0.008 * M + (c.radial ? (Math.sin(TAU * this.sp) + 0.4 * Math.sin(2 * TAU * this.sp)) * 0.011 * M * M * (0.3 + load) : 0);
      // ---- プロペラ:羽根が1枚すぎるごとの圧力波(倍音つき)と、羽根の先が空気を切る音
      let pr = 0, vL = 0, vR = 0; if (rpm > 50) { this.bp += rev * c.blades; this.bp -= Math.floor(this.bp); this.rp += rev; this.rp -= Math.floor(this.rp); const w = TAU * this.bp, c1 = Math.cos(w); let a = 1, b = c1; for (let h = 0; h < H; h++) { pr += b * ph[h]; const t = 2 * c1 * b - a; a = b; b = t; } pr *= pg * (1 + 0.16 * Math.sin(TAU * this.rp));
        const am = Math.pow(0.5 + 0.5 * Math.cos(w - 0.7), 3), va = (0.12 + am) * M * M * (0.25 + load * 0.75) * 0.34; for (let s = 0; s < 2; s++) { const h = (s ? n1 : n2) - this.vl[s] - 0.9 * this.vb[s]; this.vb[s] += vk * h; this.vl[s] += vk * this.vb[s]; } vL = this.vb[0] * va; vR = this.vb[1] * va; }
      // ---- 始動機:歯車のうなりが、圧縮のたびに苦しそうに下がる
      let sm = 0; if (crank) { const cp = 0.5 + 0.5 * Math.cos(TAU * this.cy), f = (c.radial ? 240 : 310) * (0.55 + rpm / 420) * (1 - cp * 0.24); this.st += f / sr; this.st -= Math.floor(this.st); const x = TAU * this.st; sm = (Math.sin(x) + 0.6 * Math.sin(2 * x + 1) + 0.45 * Math.sin(3.01 * x) + 0.25 * Math.sin(7 * x) + n1 * 0.5) * (0.65 + cp * 0.6) * 0.075; }
      // ---- はずみ車(とんぼ):手まわしの歯車から、澄んだ高鳴りへ
      if (this.v.fly > 0.01) { const f = this.v.fly; this.fp += (70 + f * 640) / sr; const x = TAU * this.fp; sm += (Math.sin(x) * 0.7 + Math.sin(2.003 * x) * 0.35 + Math.sin(5.02 * x) * 0.16 + Math.sin(0.125 * x) * n1 * 0.35) * 0.07 * Math.sqrt(f); if (this.fp > 8000) this.fp -= 8000; }
      // ---- 機体の板が、いっしょにふるえる(中と外でちがう)
      const ds = ex * 0.34 + pr * 0.55 + it * 0.3 + hit * 0.05; let bL = 0, bR = 0; for (const m of this.body) { bL += m[0].p(ds); bR += m[1].p(ds); }
      const up = 1 + idle * 1.5, dry = (0.52 + ext * 0.36) * up, wet = (0.72 - ext * 0.5) * up, mid = pr + it + me + gw + sm, pL = this.pres[0].h, pR = this.pres[1].h, xL = (exL * 0.85 + exR * 0.45) * dry + bL * wet + mid + vL + (pL * 0.8 + pR * 0.45) * pv, xR = (exR * 0.85 + exL * 0.45) * dry + bR * wet + mid + vR + (pR * 0.8 + pL * 0.45) * pv;
      this.hp[0] += 0.0022 * (xL - this.hp[0]); this.hp[1] += 0.0022 * (xR - this.hp[1]); const g = g0 + (g1 - g0) * i / N; L[i] = Math.tanh((xL - this.hp[0]) * 1.05) * g; Rr[i] = Math.tanh((xR - this.hp[1]) * 1.05) * g;
    }
  }
  jet(L, Rr, N, sr, run, dop, g0, g1) {
    const { n1: n, ext } = this.v, w = this.w, j = this.j, wob = 1 + this.wob * 0.0025, f0 = (0.06 + n) * 178 * dop * wob, F = [f0 * 13, f0 * 13.06, f0 * 19, f0 * 27.02, f0 * 1, f0 * 2, f0 * 6.5, f0 * 31.1], A = [0.05, 0.042, 0.03, 0.022, 0.055, 0.03, 0.022, 0.014], hot = run ? 1 : 0; this.fl2 += ((run ? 1 : 0) - this.fl2) * 0.01;
    const lp = (f) => 1 - Math.exp(-TAU * Math.min(f, sr * 0.4) / sr), k1 = lp(120 + n * 260), k2 = lp(500 + n * n * (1500 + ext * 2200)), k3 = lp(35 + n * 40), kh = lp(3800), wg = Math.min(1, n * 2.6) * (1.15 - n * 0.4) * (1 - ext * 0.25), ig = this.fl2;
    for (let i = 0; i < N; i++) {
      const a = Math.random() * 2 - 1, b = Math.random() * 2 - 1; let wh = 0, wd = 0; for (let q = 0; q < 8; q++) { w[q] += F[q] / sr; w[q] -= Math.floor(w[q]); const s = Math.sin(TAU * w[q]) * A[q]; wh += s; if (q & 1) wd += s; }
      this.fl += 0.0009 * (a - this.fl); const fl = 1 + this.fl * 14; // 燃焼のゆらぎ
      j[0] += k1 * (a - j[0]); j[1] += k1 * (j[0] - j[1]); j[2] += k2 * (a - j[2]); j[3] += k2 * (b - j[3]); j[4] += k3 * (b - j[4]); j[5] += kh * (a - j[5]); j[6] += kh * (b - j[6]);
      const roar = (j[1] * 3.4 + j[4] * 4.5) * (0.12 + n * n * 0.8) * ig * fl, air = 0.05 * n + ig * (0.05 + 0.75 * n * n * n), hs = 0.035 * n * (1 + ext);
      const xL = wh * wg + wd * 0.35 * wg + roar + j[2] * air + (a - j[5]) * hs, xR = wh * wg - wd * 0.35 * wg + roar + j[3] * air + (b - j[6]) * hs;
      this.hp[0] += 0.004 * (xL - this.hp[0]); this.hp[1] += 0.004 * (xR - this.hp[1]); const g = g0 + (g1 - g0) * i / N; L[i] = Math.tanh((xL - this.hp[0]) * 1.15) * g; Rr[i] = Math.tanh((xR - this.hp[1]) * 1.15) * g;
    }
  }
}
registerProcessor('engine-synth', EngineSynth);
