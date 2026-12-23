// エンジン音を1サンプルずつ計算する(音専用の処理)。気筒の爆発 → 排気管のひびき → 機体のこもり + プロペラのうなり
class EngineSynth extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    const p = (name, defaultValue = 0) => ({ name, defaultValue, automationRate: 'k-rate' });
    return [p('rpm'), p('load'), p('rough'), p('run'), p('crank'), p('gain'), p('n1'), p('ext'), p('dop', 1)];
  }
  constructor(o) {
    super(); const c = this.c = { cyl: 4, blades: 2, pipe: 110, body: 600, jet: false, ...(o.processorOptions || {}) };
    this.ph = 0; this.k = 0; this.amp = 0; this.pt = 1; this.jit = 0; this.bp = Math.random(); this.g = 0; this.l1 = this.l2 = this.l3 = 0; this.hp = 0; this.tick = 0; this.svB = this.svL = 0; this.j1 = this.j2 = this.j3 = 0; this.w = [0, 0, 0, 0]; this.sb = 0; this.st = 0; this.rs = 0;
    this.ca = Float32Array.from({ length: 16 }, () => 0.78 + Math.random() * 0.44); this.ct = Float32Array.from({ length: 16 }, () => (Math.random() - 0.5) * 0.08);
    // 排気管:音が行って返ってくる遅れ(長さのちがう2本)
    this.dl = [new Float32Array(2048), new Float32Array(2048)]; this.di = 0; this.dn = [Math.floor(sampleRate / c.pipe / 2), Math.floor(sampleRate / c.pipe / 2 * 0.73)]; this.dlp = [0, 0];
  }
  process(_, outs, P) {
    const out = outs[0][0], sr = sampleRate, c = this.c, rpm = P.rpm[0], load = P.load[0], run = P.run[0], crank = P.crank[0], rough = P.rough[0], ext = P.ext[0], dop = P.dop[0], gT = P.gain[0], n1 = P.n1[0];
    const fire = rpm / 60 * c.cyl / 2 * dop, bps = rpm / 60 * c.blades * dop, tau = 0.0016 + (1 - load) * 0.002, fcut = Math.min(0.9, 6.283 * c.body * (0.75 + load * 1.5 + ext * 0.6) / sr);
    for (let i = 0; i < out.length; i++) {
      this.g += (gT - this.g) * 0.0015; const nz = Math.random() * 2 - 1; let s = 0;
      if (!c.jet) {
        if (rpm > 5) { this.ph += fire * (1 + this.jit) / sr; if (this.ph >= 1) { this.ph -= 1; this.k = (this.k + 1) % c.cyl; this.jit = (Math.random() - 0.5) * rough * 0.5 + this.ct[this.k]; const miss = Math.random() < rough * 0.35 ? 0.15 : 1; this.amp = run > 0.5 ? (0.36 + 0.64 * load) * this.ca[this.k] * miss * (1 + (Math.random() - 0.5) * rough) : 0.13; this.pt = 0; } }
        const e = this.amp * Math.exp(-this.pt / tau); this.pt += 1 / sr; const ex = e * (0.62 + nz * (0.22 + 0.5 * load * (run > 0.5 ? 1 : 0.3)));
        let y = ex * 0.7; for (let q = 0; q < 2; q++) { const d = this.dl[q], r = d[(this.di - this.dn[q] + 2048) & 2047]; this.dlp[q] += 0.34 * (r - this.dlp[q]); d[this.di] = ex - this.dlp[q] * (0.62 + load * 0.1); y += this.dlp[q] * (q ? 0.55 : 0.8); } this.di = (this.di + 1) & 2047;
        this.l1 += fcut * (y - this.l1); this.l2 += fcut * (this.l1 - this.l2); s = this.l2 * 1.5 + (y - this.l1) * 0.07 * (0.4 + ext);
        // 弁や歯車のカチカチ
        this.tick += rpm / 60 * c.cyl / 2 / sr; if (this.tick >= 1) { this.tick -= 1; this.tk = 1; } this.tk = (this.tk || 0) * 0.984; s += nz * this.tk * 0.022 * (rpm > 100 ? 1 : 0);
        // プロペラ
        if (rpm > 60) { this.bp += bps / sr; if (this.bp >= 1) this.bp -= 1; const m = 0.5 + 0.5 * Math.cos(6.2832 * this.bp), m4 = m * m * m * m, k = Math.min(1, rpm / 2000); const h = nz - this.svL - 0.7 * this.svB; this.svB += 0.085 * h; this.svL += 0.085 * this.svB; s += (this.svB * (0.05 + m4 * 0.42) + (m4 - 0.27) * 0.2) * k * k * (0.35 + 0.65 * load) + Math.sin(6.2832 * this.bp) * 0.1 * k * load; }
      } else {
        const N = n1; this.j1 += Math.min(0.5, 6.283 * (260 + N * N * 2300 * (0.6 + ext * 0.5)) / sr) * (nz - this.j1); this.j2 += 0.0045 * (nz - this.j2); this.j3 += 0.3 * (nz - this.j3);
        const f = [2350, 3530, 1180, 590]; let wh = 0; const am = [0.05, 0.028, 0.03, 0.035]; for (let q = 0; q < 4; q++) { this.w[q] += f[q] * (0.12 + N * 0.95) * dop / sr; if (this.w[q] >= 1) this.w[q] -= 1; wh += Math.sin(6.2832 * this.w[q]) * am[q]; }
        s = (run > 0.5 ? this.j1 * (0.16 + 0.9 * N * N) + this.j2 * 5.5 * N * N : this.j1 * 0.25 * N) + wh * Math.min(1, N * 3.2) * (1.1 - N * 0.35) + (this.j3 - this.j1) * 0.02 * N;
      }
      if (crank > 0.5 && !c.jet) { const f = 170 + rpm * 1.7; this.st += f / sr; if (this.st >= 1) this.st -= 1; this.sb += 0.12 * (((this.st * 2 - 1) * 0.5 + nz * 0.28) - this.sb); s += this.sb * 0.24; }
      this.hp += 0.0012 * (s - this.hp); out[i] = Math.tanh((s - this.hp) * 1.35) * this.g;
    }
    for (let q = 1; q < outs[0].length; q++) outs[0][q].set(out); return true;
  }
}
registerProcessor('engine-synth', EngineSynth);
