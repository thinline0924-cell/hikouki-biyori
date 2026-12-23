// 空のラジオ:放送局ごとに、その場で作曲しながら流す(音のファイルは使わない)
import { rng, clamp } from './util.js';
import { STATIONS } from './cockpit.js';
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

// ---------- 楽器(1音ずつ計算して録音しておく) ----------
export class Band {
  constructor(ac) { this.ac = ac; this.cache = {}; }
  note(inst, m) {
    const key = inst + m; if (this.cache[key]) return this.cache[key]; const sr = this.ac.sampleRate, f = mtof(m), T = 2 * Math.PI; let L = 2, fn;
    if (inst === 'box') { L = 2.6; fn = (t) => (Math.sin(T * f * t) * Math.exp(-t * 2.1) + Math.sin(T * f * 3.01 * t) * 0.28 * Math.exp(-t * 6) + Math.sin(T * f * 5.96 * t) * 0.12 * Math.exp(-t * 12) + (t < 0.006 ? (Math.random() - 0.5) * 0.3 : 0)) * 0.6; }
    else if (inst === 'piano') { L = 2.8; const br = clamp(1.25 - (m - 45) / 60, 0.35, 1.2); fn = (t) => { let s = 0; for (let k = 1; k < 8; k++) s += Math.sin(T * f * k * Math.sqrt(1 + 0.0004 * k * k) * t + k) * Math.pow(0.52, k - 1) * Math.exp(-t * (0.9 + k * 0.7) * (0.6 + m / 90)); return s * Math.min(1, t * 260) * 0.42 * br + (t < 0.02 ? (Math.random() - 0.5) * 0.03 : 0); }; }
    else if (inst === 'vib') { L = 3; fn = (t) => (Math.sin(T * f * t) * Math.exp(-t * 1.15) + Math.sin(T * f * 4 * t) * 0.16 * Math.exp(-t * 6)) * (0.82 + 0.18 * Math.sin(T * 5.2 * t)) * Math.min(1, t * 400) * 0.45; }
    else if (inst === 'bass') { L = 1.4; fn = (t) => (Math.sin(T * f * t) + 0.35 * Math.sin(T * f * 2 * t) * Math.exp(-t * 5) + 0.12 * Math.sin(T * f * 3 * t) * Math.exp(-t * 9)) * Math.exp(-t * 2.4) * Math.min(1, t * 160) * 0.7; }
    else if (inst === 'reed') { L = 1.6; fn = (t) => { let s = 0; for (let k = 1; k < 9; k++) s += (Math.sin(T * f * k * t) + Math.sin(T * f * 1.0045 * k * t)) / k * (k % 2 ? 1 : 0.55); return s * 0.13 * Math.min(1, t * 22) * clamp((1.6 - t) * 5); }; }
    else if (inst === 'whis') { L = 1.5; fn = (t) => Math.sin(T * f * t + 0.9 * Math.sin(T * 5.4 * t) * clamp(t * 3 - 0.4) * 0.55) * Math.min(1, t * 16) * clamp((1.5 - t) * 4) * 0.4 + (Math.random() - 0.5) * 0.012; }
    const b = this.ac.createBuffer(1, L * sr, sr), d = b.getChannelData(0);
    if (inst === 'gtr') { const N = Math.round(sr / f), ln = new Float32Array(N); let lp = 0; for (let i = 0; i < N; i++) { lp += 0.42 * ((Math.random() * 2 - 1) - lp); ln[i] = lp; } for (let i = 0, p = 0; i < d.length; i++) { const q = (p + 1) % N, v = (ln[p] + ln[q]) * 0.4982; d[i] = ln[p] * 1.15 * Math.min(1, (d.length - i) / 3000); ln[p] = v; p = q; } }
    else if (inst === 'brush') { let l = 0; for (let i = 0; i < d.length; i++) { const t = i / sr, n = Math.random() * 2 - 1; l += 0.5 * (n - l); d[i] = (n - l) * 0.16 * Math.exp(-t * (m > 60 ? 38 : 13)) * Math.min(1, t * 90); } }
    else if (inst === 'kick') { for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = Math.sin(T * (46 * t + 5 * (1 - Math.exp(-t * 34)))) * Math.exp(-t * 9) * 0.6; } }
    else for (let i = 0; i < d.length; i++) d[i] = fn(i / sr) * Math.min(1, (d.length - i) / 900);
    return (this.cache[key] = b);
  }
  play(dest, inst, m, t, v = 1, pan = 0, dur) { const s = this.ac.createBufferSource(), g = this.ac.createGain(); s.buffer = this.note(inst, m); g.gain.setValueAtTime(v, t); if (dur) { g.gain.setValueAtTime(v, t + dur); g.gain.exponentialRampToValueAtTime(0.0008, t + dur + 0.12); } s.connect(g); if (pan && this.ac.createStereoPanner) { const p = this.ac.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(dest); } else g.connect(dest); s.start(t); if (dur) s.stop(t + dur + 0.14); }
}

// ---------- 作曲:動機(短いふし)をくり返して、うたにする ----------
const MAJ = [0, 2, 4, 5, 7, 9, 11], MIN = [0, 2, 3, 5, 7, 8, 10], PEN = [0, 2, 4, 7, 9];
function tune(r, scale, bars, beats, dens) { // [拍, 音階の段, 長さ][] を小節ごとに
  const motif = () => { const o = []; let b = 0, d = 2 + ((r() * 4) | 0); while (b < beats) { const l = [0.5, 1, 1, 1.5, 2][(r() * 5) | 0]; if (r() < dens) o.push([b, d, Math.min(l, beats - b)]); d += [-2, -1, -1, 1, 1, 2, 3, 0][(r() * 8) | 0]; d = clamp(d, -1, 8); b += l; } return o; };
  const A = motif(), B = motif(), C = motif(), up = (m, k) => m.map(([b, d, l]) => [b, d + k, l]), form = [A, B, up(A, 1), C, A, B, up(A, -1), [[0, 0, beats]]]; return [...Array(bars)].map((_, i) => form[i % 8]);
}
const deg = (scale, root, d) => root + scale[((d % scale.length) + scale.length) % scale.length] + 12 * Math.floor(d / scale.length);
const near = (m, set) => { let b = m, k = 9; for (const c of set) { const d = ((c - m) % 12 + 18) % 12 - 6; if (Math.abs(d) < k) { k = Math.abs(d); b = m + d; } } return b; };

const SHOW = [
  { bpm: 66, beats: 3, bars: 16, // オルゴール
    make(r) { const key = 60 + ((r() * 5) | 0), ch = [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14], [4, 7, 11], [9, 12, 16], [2, 5, 9], [7, 11, 14]], mel = tune(r, PEN, 16, 3, 0.92); return (i, t, sp, P) => { const c = ch[i % 8]; [0, 1, 2].forEach((k) => P('box', key + c[k], t + k * sp, 0.2, -0.2)); for (const [b, d] of mel[i]) P('box', deg(PEN, key + 12, d), t + b * sp + r() * 0.012, 0.42, 0.15); if (i % 8 === 7) P('box', key + 31, t + 2 * sp, 0.16, 0.3); }; } },
  { bpm: 74, beats: 4, bars: 16, // 喫茶店のピアノトリオ
    make(r) { const key = 50 + ((r() * 6) | 0), ch = [[2, [0, 3, 7, 10, 14]], [7, [0, 4, 10, 14]], [0, [0, 4, 7, 11, 14]], [9, [0, 3, 7, 10]], [5, [0, 4, 7, 11]], [4, [0, 3, 7, 10]], [2, [0, 3, 7, 10, 14]], [7, [0, 4, 10, 13]]], mel = tune(r, MAJ, 16, 4, 0.72), ld = r() < 0.5 ? 'vib' : 'piano'; return (i, t, sp, P) => { const [rt, c] = ch[i % 8], nx = ch[(i + 1) % 8][0], sw = 0.16, on = [0, r() < 0.6 ? 1.5 + sw : 2.5 + sw]; for (const b of on) c.slice(1).forEach((q, k) => P('piano', key + rt + q + (rt > 6 ? 0 : 12), t + b * sp + k * 0.012, 0.13, -0.25, b ? sp * 0.8 : sp * 1.3)); [0, c[2] ?? 7, 12, (nx - rt) + (nx > rt ? -1 : 1)].forEach((q, k) => P('bass', key + rt - 12 + (rt > 7 ? -12 : 0) + (k === 2 ? 0 : q), t + k * sp, 0.42)); for (const [b, d, l] of mel[i]) { const e = b % 1 ? b + sw : b; let m = deg(MAJ, key + 24, d); if (b % 2 === 0) m = near(m, c.map((q) => key + rt + q)); P(ld, m, t + e * sp + r() * 0.015, 0.26, 0.25, ld === 'piano' ? l * sp + 0.25 : 0); } for (let k = 0; k < 4; k++) { P('brush', k % 2 ? 50 : 70, t + k * sp, k % 2 ? 0.75 : 0.4, 0.1); P('brush', 70, t + (k + 0.5 + sw) * sp, 0.3, 0.1); } }; } },
  { bpm: 124, beats: 4, bars: 32, // 南風のギター(ボサノバ)
    make(r) { const key = 52 + ((r() * 5) | 0), ch = [[0, [4, 7, 11, 14]], [0, [4, 7, 11, 14]], [2, [3, 7, 10, 14]], [7, [4, 10, 14, 17]], [4, [3, 7, 10, 12]], [9, [4, 7, 10, 13]], [2, [3, 7, 10, 14]], [7, [4, 10, 13, 16]]], mel = tune(r, MAJ, 32, 4, 0.62); return (i, t, sp, P) => { const [rt, c] = ch[(i >> 1) % 8], pat = i % 2 ? [0.5, 1.5, 3] : [0, 1, 2.5, 3.5]; for (const b of pat) c.forEach((q, k) => P('gtr', key + rt + q - (rt > 6 ? 12 : 0) + 0, t + b * sp + k * 0.006, 0.3, -0.2, sp * 0.55)); P('gtr', key + rt - 12, t, 0.55, 0, sp * 1.7); P('gtr', key + rt - (rt > 5 ? 17 : 5), t + 2 * sp, 0.5, 0, sp * 1.6); for (let k = 0; k < 8; k++) P('brush', 72, t + k * sp / 2, k % 2 ? 0.2 : 0.42, 0.35); if ((i >> 3) % 4 !== 3) for (const [b, d, l] of mel[i >> 1 << 1 === i ? i : i]) if (l >= 1) { let m = deg(MAJ, key + 24, d); m = near(m, c.map((q) => key + rt + q)); P(i & 16 ? 'whis' : 'gtr', m, t + b * sp, i & 16 ? 0.24 : 0.5, 0.15, l * sp); } }; } },
  { bpm: 88, beats: 3, bars: 16, // 夜汽車のワルツ
    make(r) { const key = 57 + ((r() * 4) | 0), ch = [[0, [0, 3, 7]], [5, [0, 3, 7]], [7, [0, 4, 10]], [0, [0, 3, 7]], [8, [0, 4, 7]], [3, [0, 4, 7]], [7, [0, 4, 10]], [0, [0, 3, 7]]], mel = tune(r, MIN, 16, 3, 0.85); return (i, t, sp, P) => { const [rt, c] = ch[i % 8]; P('bass', key + rt - 24, t, 0.5); for (const b of [1, 2]) c.forEach((q) => P('reed', key + rt + q - (rt > 6 ? 12 : 0), t + b * sp, 0.1, -0.2, sp * 0.45)); for (const [b, d, l] of mel[i]) { let m = deg(MIN, key + 12, d); if (!b) m = near(m, c.map((q) => key + rt + q)); P('reed', m, t + b * sp, 0.3, 0.12, l * sp * 0.92); if (i & 8) P('box', m + 12, t + b * sp, 0.12, 0.3); } P('brush', 70, t, 0.24); P('brush', 50, t + sp * 0.5, 0.12); }; } },
];
const MORSE = { H: '....', I: '..', K: '-.-', O: '---', U: '..-', B: '-...', Y: '-.--', R: '.-.', ' ': ' ' };

export class Radio {
  constructor(ac, dest, noise) {
    this.ac = ac; this.band = new Band(ac); const g = (v) => { const q = ac.createGain(); q.gain.value = v; return q; }, f = (type, fr, Q = 0.7) => { const q = ac.createBiquadFilter(); q.type = type; q.frequency.value = fr; q.Q.value = Q; return q; };
    this.mus = g(0); this.hp = f('highpass', 170); this.lp = f('lowpass', 4600); const sh = ac.createWaveShaper(); sh.curve = Float32Array.from({ length: 257 }, (_, i) => Math.tanh((i / 128 - 1) * 1.5) / 1.08); const pk = f('peaking', 1300, 0.8); pk.gain.value = 3.5; this.out = g(0); this.mus.connect(this.hp); this.hp.connect(this.lp); this.lp.connect(pk); pk.connect(sh); sh.connect(this.out);
    this.st = g(0); const n = ac.createBufferSource(); n.buffer = noise; n.loop = true; const nf = f('bandpass', 2300, 0.5); n.connect(nf); nf.connect(this.st); this.st.connect(this.out); n.start(); this.het = ac.createOscillator(); this.hg = g(0); this.het.connect(this.hg); this.hg.connect(this.out); this.het.start(); this.out.connect(dest); this.cur = -1; this.bar = 0; this.next = 0; this.seed = (Date.now() / 60000) | 0;
  }
  // on:電源 freq:つまみ vol:音量 clean:メニュー用(雑音なし)
  update(on, freq, vol, clean) {
    const ac = this.ac, t = ac.currentTime; let k = -1, d = 9; STATIONS.forEach((s, i) => { const e = Math.abs(s.f - freq); if (e < d) { d = e; k = i; } }); const lock = clamp(1.25 - d / 0.036); this.lock = on ? lock : 0; this.station = on && lock > 0.4 ? STATIONS[k].s : '';
    this.out.gain.setTargetAtTime(on ? vol * vol * 1.5 : 0, t, on ? 0.35 : 0.03); this.mus.gain.setTargetAtTime(lock * (clean ? 0.95 : 0.8), t, 0.05); this.st.gain.setTargetAtTime(clean ? 0 : 0.012 + (1 - lock) * 0.2, t, 0.05); this.hg.gain.setTargetAtTime(clean ? 0 : lock > 0.05 && lock < 0.95 ? 0.035 : 0, t, 0.04); this.het.frequency.setTargetAtTime(200 + d * 42000, t, 0.02); this.lp.frequency.setTargetAtTime(clean ? 12000 : 4600, t, 0.1); this.hp.frequency.setTargetAtTime(clean ? 40 : 170, t, 0.1);
    if (!on || lock <= 0) { this.cur = -1; return; } if (this.cur !== k) { this.cur = k; this.next = t + 0.15; this.bar = 0; this.song = null; }
    if (this.next < t - 0.5) this.next = t + 0.05; while (this.next < t + 0.35) this.sched(k);
  }
  sched(k) {
    const t = this.next, P = (i, m, at, v, pan, dur) => this.band.play(this.mus, i, m, Math.max(at, this.ac.currentTime), v, pan, dur); if (k === 4) { this.morse(t); return; }
    const S = SHOW[k]; if (!this.song || this.bar >= S.bars * 2) { this.song = S.make(rng(++this.seed * 7919 + k)); this.bar = 0; this.next += 0.9; return; } const sp = 60 / S.bpm; this.song(this.bar % S.bars, t, sp, P); this.bar++; this.next = t + S.beats * sp * (this.bar === S.bars * 2 ? 1.6 : 1);
  }
  morse(t) { const ac = this.ac, u = 0.085; let q = t; for (const ch of 'HIKOUKI BIYORI ') { const m = MORSE[ch]; if (m === ' ') { q += u * 5; continue; } for (const c of m) { const o = ac.createOscillator(), g = ac.createGain(), L = c === '-' ? u * 3 : u; o.frequency.value = 640; g.gain.setValueAtTime(0, q); g.gain.linearRampToValueAtTime(0.16, q + 0.006); g.gain.setValueAtTime(0.16, q + L); g.gain.linearRampToValueAtTime(0, q + L + 0.008); o.connect(g); g.connect(this.mus); o.start(q); o.stop(q + L + 0.02); q += L + u; } q += u * 2; } for (let i = 0; i < 6; i++) this.band.play(this.mus, 'whis', 57 + [0, 7, 12, 10, 7, 3][i], t + i * 1.4, 0.16, 0, 1.3); this.next = Math.max(q + 1, t + 8.6); }
}
