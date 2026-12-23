// ひこうき日和:全体をまとめる本体(読みこみ → 格納庫 → 飛行 → 着陸)
import * as THREE from 'three';
import { Renderer, U } from './render.js';
import { Sky } from './sky.js';
import { Terrain } from './terrain.js';
import { Scenery, setPointScale } from './scenery.js';
import { COURSES } from './courses.js';
import { CRAFTS, Craft } from './aircraft.js';
import { Sim } from './sim.js';
import { Cockpit, TIPS, STATIONS } from './cockpit.js';
import { Audio } from './audio.js';
import { Hangar } from './hangar.js';
import { Fx, exhaust, puff } from './fx.js';
import { listFor } from './checklist.js';
import { save, persist, points, rank } from './save.js';
import { Controls } from './controls.js';
import { dialog, toast, big, polaroid, Chart, sheet, sheetOpen, closeSheet, journal, help, settings, clip, menu, show, el, dirName, hm, ms, ENGV } from './ui.js';
import { $, clamp, damp, lerp, DEG, wrapPi } from './util.js';

const V3 = THREE.Vector3, GEN = '整備士のゲンさん', PAL = '相棒のソラ';
const VIEWS = ['操縦席', 'うしろ', '見送り'], CHASE = { hibari: 14.5, tonbo: 13, kamome: 16, umineko: 19, hakucho: 23, tsubame: 17, tanpopo: 42 };
const GRADES = [[0.45, '羽毛の着陸', 'いつ地面についたのか、だれも気づかなかった。'], [1.0, 'そよ風の着陸', 'お茶が、こぼれない。'], [1.9, '座ぶとんの着陸', 'ふかっ。りっぱなもんだ。'], [3.2, 'どっこいしょの着陸', 'おりられれば、上出来だ。'], [99, 'どすんの着陸', '脚が文句を言っている。あとで油をさしておくよ。']];
const wait = (t = 0) => new Promise((r) => setTimeout(r, t));

class App {
  constructor() {
    this.R = new Renderer($('#view')); this.audio = new Audio(); this.scene = new THREE.Scene(); this.sky = new Sky(this.scene, this.R.r); this.hangar = new Hangar(this.R); this.fx = new Fx(this.scene, 1700); this.shake = 0;
    this.cam = new THREE.PerspectiveCamera(62, 1, 1.2, 42000); this.cam2 = new THREE.PerspectiveCamera(62, 1, 0.03, 60);
    this.mode = 'load'; this.paused = false; this.auto = true; this.t = 0; this.ctl = new Controls(this); this.R.setQuality(save.set.quality); this.audio.on = !!save.set.sound; this.audio.lv = ENGV[save.set.engv] ?? 1; dialog.onChar = () => this.audio.click('tick');
    addEventListener('resize', () => this.resize()); this.resize();
    document.addEventListener('visibilitychange', () => { if (document.hidden) { if (this.mode === 'fly' && !this.paused) this.pause(); this.audio.ac?.suspend(); } else this.audio.ac?.resume(); });
    $('#hud').addEventListener('click', (e) => { const a = e.target.closest('[data-act]')?.dataset.act; if (a) this.act(a); });
    $('#dialog').addEventListener('click', () => dialog.tap()); this.audio.silent = () => toast('音を出すには、キーボードかマウスを一度だけ押してください', 6); $('#sheet').addEventListener('click', (e) => { if (e.target.id === 'sheet' || e.target.closest('[data-close]')) closeSheet(); });
  }
  resize() { this.R.resize(); const w = innerWidth, h = innerHeight; for (const c of [this.cam, this.cam2]) { c.aspect = w / h; c.updateProjectionMatrix(); } setPointScale(this.R.rt.height); }

  // ---------- 格納庫 ----------
  openMenu() {
    this.leave(); this.mode = 'menu'; const L = save.last, c = COURSES.find((q) => q.id === L.course) || COURSES[0]; L.course = c.id; if (!CRAFTS.some((q) => q.id === L.craft)) L.craft = 'hibari';
    this.hangar.setCourse(c, L.time); this.hangar.setCraft(L.craft, save.paint[L.craft] || 'std'); menu(this); show('#menu', true); show('#hud', false); show('#touch', false); show('#mapWrap', false); document.body.classList.remove('flying');
  }
  menuBox() { // まん中の、機体が見える場所
    const w = innerWidth, h = innerHeight; if (w <= 620) { const r = $('#mid').getBoundingClientRect(), H = r.height || h * 0.25; return { w, h: H, dx: 0, dy: h / 2 - (r.top + H * 0.6) }; }
    const sm = w <= 900, l = sm ? 178 : 270, r = sm ? 250 : 340, b = h > 760 ? 205 : 170; return { w: w - l - r, h: h - b - 90, dx: (l - r) / 2, dy: b * 0.36 };
  }

  // ---------- 飛行のしたく ----------
  async start() {
    if (this.busy || this.mode !== 'menu') return; this.busy = true; this.audio.start(); this.audio.click('big'); closeSheet(); const L = { ...save.last }, load = $('#load'), msg = (s) => { $('#loadT').textContent = s; }; msg('空の準備をしています…'); load.classList.remove('off'); await wait(720);
    try {
      const course = COURSES.find((c) => c.id === L.course), spec = CRAFTS.find((c) => c.id === L.craft), q = save.set.quality, key = [course.id, L.time, q].join(); show('#menu', false); dialog.clear();
      if (this.key !== key) { if (this.T) { this.SC.dispose(); this.T.dispose(this.scene); this.T = null; } this.key = null; this.sky.set(L.time, course); const T = new Terrain(course); await T.generate(async (s) => { if (typeof s === 'string') msg(s); await wait(); }); msg('地図をひろげています…'); await wait(); T.build(this.scene); msg('木を植えています…'); await wait(); this.SC = new Scenery(this.scene, T, course, { quality: q }); this.T = T; this.key = key; }
      else this.sky.set(L.time, course);
      msg('機体をみがいています…'); await wait(); this.course = course; this.spec = spec; this.board(L); this.mode = 'fly'; this.step(0.001); this.draw(); await wait(30); show('#hud', true); document.body.classList.add('flying'); this.audio.setCraft(spec); load.classList.add('off'); this.greet(L.mode);
    } catch (e) { console.error(e); msg('うまく準備できませんでした。ページをひらき直してみてください。(' + e.message + ')'); }
    this.busy = false;
  }
  board(L) {
    const spec = this.spec, S = this.S = new Sim(spec, this.T, this.course, this.SC); S.easy = !!save.set.easy; this.craft = new Craft(spec, save.paint[spec.id] || 'std'); this.chart = new Chart(this.T, this.SC, this.course, spec.id); const tx = new THREE.CanvasTexture(this.chart.base); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
    this.cockpit = new Cockpit(spec, S, this.craft, tx); this.view = 0; this.look = { y: 0, p: -0.2, ty: 0, tp: -0.2, fov: 62, tf: 62 }; this.orb = { y: 0, p: 0.2, z: 1 }; this.head = new V3(); this.chaseYaw = null; this.fb = null;
    this.log = { bells: 0, spots: [], best: 0, grade: null, dist: 0, hours: 0 }; this.chain = 0; this.chainT = 0; this.lapT = null; this.SC.resetBells(); this.seenSpot = {}; this.hint = {}; const n = save.letters[this.course.id] || 0; this.letter = n < 3 ? this.course.letters[n] : null;
    show('#cLetter', !!this.letter); show('#gX', !spec.glider); show('#mapWrap', false); $('#gX small').textContent = spec.balloon ? '球皮' : '出力'; $('#gX u').textContent = spec.balloon ? '℃' : '%'; for (const k of ['copilot']) document.querySelector(`[data-act=${k}]`).style.display = spec.glider || spec.balloon ? 'none' : ''; show('#touch', this.ctl.touch); show('#tFire', !!spec.balloon); show('#thr', !spec.balloon); $('#thr small').textContent = spec.glider ? '滑空' : '出力';
    this.place(L.mode); this.chips(); this.setView(0);
  }
  place(mode) { // 0 冷えた機体 / 1 始動ずみ / 2 空の上
    const S = this.S, sp = this.spec, s = this.course.strips[0], d = this.SC.dk[0], air = mode === 2 ? (sp.balloon ? 260 : sp.glider ? 620 : sp.eng.jet ? 520 : 320) : 0;
    if (this.craft.torn) { this.craft.repair(); this.craft.torn = 0; } this.cockpit.crack(0); this.fx.clear(); this.wreckS = null; this.shake = 0; this.mendT = 0; this.mendK = ''; this.said = {}; S.reset(); Object.assign(S, { flew: 0, pi: undefined, apOn: 0, _i: 0, _t: undefined, y0: undefined, yaw: 0, spin: 0, maxG: 1, copilot: false, far: 0, ev: [] }); Object.assign(S.in, { el: 0, ai: 0, ru: 0, brake: 0 });
    if (sp.water && !air) S.place(d.x, d.z, d.ang, true); else S.place(s.x - s.dx * s.len * 0.42, s.z - s.dz * s.len * 0.42, s.ang, false, air); S.y0 = this.T.heightAt(s.x, s.z); if (mode) S.ready(!!air); if (air) S.flew = 1;
    this.soil = this.soilAt(); this.lastH = S.hours; this.lastD = S.dist; this.touchT = -99; this.crashT = 0; this.setPhase(['start', 'takeoff', 'cruise'][mode]); this.assist = false; this.held = new Set(); this.fb = null; this.chaseYaw = null; this.moveHint = 0;
  }
  greet(mode) {
    const sp = this.spec, first = !save.seen.intro; if (first) { save.seen.intro = 1; persist(); dialog.say(GEN, 'やあ、はじめましてだな。おれは整備士のゲン。\nこいつは「' + sp.name + '」。機嫌のいい日と、わるい日がある。'); if (mode === 0) dialog.say(GEN, ['始動は、おれがすませておくよ。\nきみは、かかる音を聞いていてくれ。', '光っているスイッチを、順にさわってごらん。\nこまかい所は、おれがとなりでやっておくよ。', '右上の手順書のとおりに、光っているスイッチを\n上から順にさわってごらん。わからなきゃ I キーで、おれがやるよ。'][save.set.steps], { life: 16 }); }
    else dialog.say(GEN, { asa: 'おはよう。朝の空気は、つばさによくなじむ。', hiru: 'いい雲が出てる。気をつけて、いっておいで。', yuu: '夕焼けは待ってくれないぞ。さあ、行こう。', yoru: '計器の明かりをつけるといい。星がきれいだ。' }[save.last.time] + (mode ? '' : '\n手順書は、右上に出してある。'));
    if (this.letter) dialog.say(GEN, `ついでに、手紙をひとつ頼まれてくれ。\n${this.letter.from}から、${this.letter.to}へ。\nとどけ先は「${this.dest().name}」。地図は X だ。`, { life: 14 });
  }
  dest() { return this.spec.water ? { ...this.SC.dk[1], len: 700 } : this.course.strips[1]; }
  leave() { if (this.mode === 'fly') this.bank(); this.paused = false; if (this.cockpit) { this.cockpit.dispose(); this.scene.remove(this.craft.root); this.cockpit = null; this.S = null; } dialog.clear(); this.audio.menu?.(); }

  // ---------- 視点 ----------
  setView(v) {
    this.view = (v + 3) % 3; $('#viewLbl').textContent = VIEWS[this.view]; const r = this.craft.root, inside = this.view === 0; this.craft.setInside(inside); (inside ? this.cockpit.scene : this.scene).add(r); if (inside) { r.position.set(0, 0, 0); r.quaternion.identity(); } this.fb = null; this.ctl.hover = null; $('#tip').classList.remove('on');
  }
  preset(n) { const L = this.look, P = [[0, -0.2, 62], [0, -0.46, 46], [1.35, -0.12, 62], [-1.35, -0.12, 62], [0, -0.95, 58]][n - 1]; if (this.view) this.setView(0); L.ty = P[0]; L.tp = P[1]; L.tf = P[2]; }
  lookAt(key) { const c = this.cockpit.ctrl[key]; if (!c || this.view) return; const p = c.hit.getWorldPosition(new V3()).sub(this.cockpit.eye), L = this.look; L.ty = Math.atan2(-p.x, -p.z); L.tp = Math.atan2(p.y, Math.hypot(p.x, p.z)); if (key === 'yoke') { L.ty = 0; L.tp = -0.2; } else { L.ty *= 0.86; L.tp = L.tp * 0.86 - 0.02; } L.tf = 54; }
  cameras(dt) {
    const S = this.S, c = this.cam, L = this.look, sp = this.spec; L.y = damp(L.y, L.ty, 9, dt); L.p = damp(L.p, L.tp, 9, dt); L.fov = damp(L.fov, L.tf, 7, dt); const calm = matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 1, sk = this.shake * calm, rs = () => (Math.random() - 0.5) * sk;
    if (this.view === 0) {
      const t = S.t, rough = (S.en[0]?.rough || 0) * 0.0009 + S.stall * 0.004 + (S.onG && !S.onW && !sp.balloon ? clamp(S.V / 30) * 0.0024 : 0) + (S.en.some((e) => e.crank) ? 0.0009 : 0); const g = clamp(S.nzA === undefined || S.onG || sp.balloon ? 0 : 1 - S.nzA, -2, 2);
      this.head.x = damp(this.head.x, -S.in.ai * 0.012, 3, dt); this.head.y = damp(this.head.y, g * 0.012, 4, dt); const j = calm * rough; const o = new V3(this.head.x + Math.sin(t * 61) * j, this.head.y + Math.sin(t * 73 + 1) * j, Math.sin(t * 47) * j * 0.5);
      const e = this.cockpit.eye, sw = Math.sin(L.y); this.cam2.position.set(e.x + o.x - sw * 0.05, e.y + o.y, e.z + o.z); this.cam2.quaternion.setFromEuler(new THREE.Euler(L.p + rs() * 0.05, L.y + rs() * 0.04, rs() * 0.06, 'YXZ')); this.cam2.fov = L.fov * (innerWidth < innerHeight ? 1.25 : 1); this.cam2.updateProjectionMatrix(); this.cam2.updateMatrixWorld(); this.cockpit.camQ = this.cam2.quaternion;
      c.position.copy(this.cam2.position).applyQuaternion(S.q).add(S.pos); c.quaternion.copy(S.q).multiply(this.cam2.quaternion); c.fov = this.cam2.fov; c.updateProjectionMatrix(); this.keep(c, 0.6); c.updateMatrixWorld(); return;
    }
    const D = CHASE[sp.id], up = sp.balloon ? 10 : 0, tgt = S.pos.clone(); tgt.y += up;
    if (this.view === 1) {
      const hd = -S.heading * DEG; if (this.chaseYaw === null) { this.chaseYaw = hd; this.cy = 0; } this.chaseYaw += wrapPi(hd - this.chaseYaw) * (1 - Math.exp(-(sp.balloon ? 0.3 : 2.2) * dt)); this.cy = damp(this.cy, clamp(S.pitch * 0.45, -0.4, 0.4), 2, dt);
      const y = this.chaseYaw + this.orb.y, p = clamp(this.orb.p - this.cy, -0.5, 1.45), d = D * this.orb.z * (1 + clamp(S.V / 400) * 0.6); c.position.set(tgt.x + Math.sin(y) * Math.cos(p) * d, tgt.y + Math.sin(p) * d, tgt.z + Math.cos(y) * Math.cos(p) * d); this.keep(c, 1.8); c.lookAt(tgt.x, tgt.y + D * 0.09, tgt.z); c.fov = damp(c.fov, 52 + clamp(S.V / 130) * 10, 3, dt);
    } else {
      const F = this.fb, far = F && F.p.distanceTo(tgt); if (!F || far > Math.max(D * 6, S.V * 7.5) || S.t - F.t > 16) { const v = S.vel.clone(), sp2 = v.length(); if (sp2 < 4) v.copy(S.fwd()).multiplyScalar(D * 0.35); else v.multiplyScalar(4.2 + Math.random()); const side = new V3(-v.z, 0, v.x).normalize().multiplyScalar((Math.random() < 0.5 ? -1 : 1) * D * (0.8 + Math.random() * 0.8)), p = tgt.clone().add(v).add(side); p.y += (Math.random() - 0.35) * D * 0.8; p.y = Math.max(p.y, this.T.surface(p.x, p.z) + 2.4); this.fb = { p, t: S.t }; }
      c.position.copy(this.fb.p); this.keep(c, 1.8); c.lookAt(tgt); const d = c.position.distanceTo(tgt); c.fov = damp(c.fov, clamp(2 * Math.atan(D * 0.95 * this.orb.z / d) / DEG, 7, 62), 5, dt);
    }
    if (sk > 0.02) { c.position.x += rs() * D * 0.03; c.position.y += rs() * D * 0.03; c.rotateZ(rs() * 0.03); } c.updateProjectionMatrix(); c.updateMatrixWorld();
  }
  keep(c, h) { const y = this.T.surface(c.position.x, c.position.z) + h; if (c.position.y < y) c.position.y = y; }

  // ---------- 手順書と整備士 ----------
  setPhase(ph) { this.release(); this.phase = ph; this.steps = listFor(this.spec, ph, save.set.steps); this.done = []; this.si = 0; this.sT = 0; clip.build(ph, this.steps, (i) => { const k = this.steps[i].key; if (k) this.lookAt(k); }); clip.shut(ph === 'land'); this.markT = -1; }
  get cur() { return this.steps[this.si]; }
  get aim() { for (let i = this.si; i < this.steps.length; i++) if (!this.steps[i].auto) return this.steps[i]; } // つぎに自分の手でやること
  flow(dt) {
    const S = this.S; if (!this.cur) { this.phaseDone(); return; } this.sT += dt; if (this.phase === 'land' && !this.openedLand && !S.onG) { const n = this.near(); if (n.d < 3600 && S.agl < 380 && S.vs < 0 && S.airT > 80) { this.openedLand = 1; clip.shut(false); toast(`${n.s.name}が近い。着陸の手順をひらきました`); } else { if (this.markT) { this.markT = 0; clip.mark([], 0); } return; } }
    if (this.cur.ok(S)) { this.release(); this.done[this.si] = 1; this.si++; this.sT = 0; if (this.t - (this.okT || 0) > 0.15 && !clip.isShut) if (!this.steps[this.si - 1].auto) this.audio.ui(1.5); this.okT = this.t; if (this.assist && this.cur?.key && !this.cur.auto) this.lookAt(this.cur.key); }
    const slow = this.cur?.auto && this.sT > 0.7, mk = this.si + (slow ? 0.5 : 0); if (this.markT !== mk) { this.markT = mk; clip.mark(this.done, this.si, slow); }
    if (this.cur?.auto) { if (this.sT > 0.2) this.cur.act?.(this.H, this.sT - 0.2, S, dt); } else if (this.assist && this.cur) { const st = this.cur; if (st.act) { if (this.sT > 0.75) st.act(this.H, this.sT - 0.75, S, dt); } else if (this.phase !== 'start' && this.phase !== 'stop') { this.setAssist(false); dialog.say(GEN, st.key === 'yoke' || !st.key ? 'よし、準備はできた。ここからは、機長の番だ。' : `つぎは「${st.t.replace(/ /g, '')}」。\nここは自分の手でやるのが、いちばん気持ちいい。`); } }
    if (this.phase === 'stop' && !this.spec.balloon && S.en.length && Math.max(S.sw.thr, S.sw.thr1 || 0) > 0.5) this.setPhase('takeoff');
  }
  near() { let b = { d: 1e9 }; for (const s of [...this.course.strips, ...(this.spec.water ? this.SC.dk : [])]) { const d = Math.hypot(s.x - this.S.pos.x, s.z - this.S.pos.z); if (d < b.d) b = { d, s }; } return b; }
  phaseDone() {
    const p = this.phase, S = this.S; if (p === 'start') { if (this.assist) this.setAssist(false); dialog.say(GEN, this.spec.balloon ? 'よし、球皮がぴんと張った。\nつぎは、係留索をはずして浮かぼう。' : this.spec.glider ? 'したくはできたな。あとは、合図ひとつで空の上だ。' : 'いい音だ。……さあ、つぎは離陸の手順だ。'); this.setPhase('takeoff'); }
    else if (p === 'takeoff') { this.setPhase('cruise'); if (!save.seen.air) { save.seen.air = 1; persist(); dialog.say(PAL, '飛んだね! あそこに見えるガラスの風鈴、\nつづけて鳴らすと、音楽になるんだよ。', { life: 14 }); if (!this.spec.glider && !this.spec.balloon) dialog.say(PAL, '景色に見とれたくなったら、V キー。\nわたしが、かわりに操縦するからね。'); } } else if (p === 'cruise') { this.setAssist(false); this.setPhase('land'); } else if (p === 'land') this.setPhase('stop'); else if (p === 'stop' && !this.fin) { this.fin = 1; setTimeout(() => { if (this.mode === 'fly' && this.S === S) this.finish(); }, 1800); }
  }
  setAssist(v) { this.assist = v; if (!v) this.release(); document.querySelector('[data-act=assist]').classList.toggle('on', v); if (v && this.cur?.key) this.lookAt(this.cur.key); this.sT = 0; }
  release() { if (!this.held) return; for (const k of this.held) this.set(k, 0); this.held.clear(); }
  get H() { // 整備士の手
    return this._H ||= { set: (k, v) => { const c = this.cockpit.ctrl[k], cur = this.S.sw[k]; if (c && (c.kind === 'cont' || c.kind === 'trim')) { const d = v - cur, m = 0.022; if (Math.abs(d) > 1e-3) this.set(k, Math.abs(d) < m ? v : cur + Math.sign(d) * m, 1); } else if (cur !== v) this.set(k, v); }, hold: (k, on) => { if (!!this.S.sw[k] !== !!on) this.set(k, on ? 1 : 0); if (on) this.held.add(k); else this.held.delete(k); }, prime: (k) => this.prime(k) };
  }
  // スイッチを動かす(音つき)。左右いっしょのレバーなら、両方へ伝える
  set(k, v, quiet) {
    const S = this.S, W = S.sw, c = this.cockpit.ctrl[k], old = W[k]; W[k] = v; for (const n of '12') if (W[k + n] !== undefined && !this.cockpit.ctrl[k + n]) W[k + n] = v;
    if (/^(thr|mix|prop)[12]$/.test(k)) W[k.slice(0, -1)] = (W[k.slice(0, -1) + '1'] + W[k.slice(0, -1) + '2']) / 2; if (old === v) return;
    if (k === 'ready' && v) this.winch(); if (k === 'reset' && v) S.maxG = 1; if (quiet) return; const big1 = k === 'gear' || k === 'hook'; this.audio.click(big1 ? 'big' : c?.kind === 'rot' ? 'rot' : c?.kind === 'mom' ? 'btn' : c?.kind === 'cont' ? 'lever' : 'tog', v ? 1 : 0);
  }
  winch() { const S = this.S; if (!this.spec.glider || !S.onG || S.winch) return; if (!S.sw.hook) { toast('先に、曳航索をかけます(黄色いノブ)'); return; } S.launch.hd = S.heading; S.startWinch(); toast('ウインチが、索をまき始めた!'); }
  prime(k) { const c = this.cockpit, i = +(k.slice(-1)) - 1 || 0, S = this.S; if (c.primeT > 0) return; c.primeT = 0.5; this.audio.click('pump'); if (S.sw.fuel && S.fuel.some((f) => f > 0)) S.en[i].prim += 0.36; else if (!this.hint.pf) { this.hint.pf = 1; toast('すかすか……。燃料コックが「切」のようです'); } }

  // ---------- できごと ----------
  events() {
    const S = this.S, A = this.audio, sp = this.spec; const once = (k, who, t) => { if (!this.hint[k]) { this.hint[k] = 1; dialog.say(who, t); } };
    for (const e of S.ev.splice(0)) switch (e.type) {
      case 'cough': A.cough(); puff(this.fx, S, e.i, 0.45); break; case 'hit': this.hit(e); break; case 'strike': A.strike(); this.shake = Math.max(this.shake, 0.8); toast('プロペラが、地面をたたいた!'); break; case 'start': A.cough(1); puff(this.fx, S, e.i, 1); toast(sp.eng.jet ? '火がともった。回転が上がっていく' : ['かかった!', 'ばふん、と煙をはいて、目をさました'][Math.random() * 2 | 0]); break;
      case 'stop': if (this.phase === 'stop') break; this.hint['s' + e.why] = 0; if (!S.onG) once('s' + e.why, GEN, { mag: 'マグネトーが切れたぞ!「両」にもどすんだ。', fuel: '燃料がきていない。コックとポンプを見てくれ!', mix: '混合気がうすすぎて止まった。前へ押すんだ。', low: 'エンジンが止まった。まず機首を下げて、速度を守れ!', broken: 'エンジンがいかれた! 機首を下げて、速度を守れ。\n広い所をさがすんだ。' }[e.why] || 'エンジンが止まった。落ちついて、広い所へ。'); else toast({ mag: '点火が切れて、止まりました', fuel: '燃料がこなくて、止まりました', mix: '混合気がうすくて、止まりました', low: '回転が低すぎて、止まりました', broken: 'エンジンが、こわれて止まりました' }[e.why] || '止まりました'); break;
      case 'hot': once('hot', GEN, 'エンジンが熱い。カウルをひらくか、\n出力をしぼって、少し機首を下げるんだ。'); break; case 'ice': once('ice', GEN, '音がにごってきたな。気化器に氷がついてる。\n「気化器温」を引いて、とかしてやれ。'); break;
      case 'hotstart': once('hs', GEN, 'うわっ、熱い始動だ! 燃料は、N1が 10%をこえてから。\n(すぐ「燃料」を切れば、だいじょうぶ)'); break; case 'startcut': A.click('tog', 0); break; case 'gearlock': A.click('tog', 0); toast('地上では、脚は上がりません(安全装置)'); break;
      case 'pilot': toast('ぽっ、と青い種火がともった'); A.click('btn'); break; case 'pilotout': toast('種火が消えました'); break; case 'release': A.release(); toast('カチン。索がはずれた'); break;
      case 'takeoff': this.fin = 0; this.openedLand = 0; if (this.phase === 'start' || this.phase === 'stop') this.setPhase('takeoff'); break;
      case 'bump': if (e.water) A.splash(clamp(e.vs / 3, 0.1, 1)); else if (e.vs > 0.3) A.thump(clamp(e.vs / 5, 0.05, 1)); break; case 'touch': this.touch(e); break; case 'stopped': this.stopped(); break;
      case 'far': dialog.say(PAL, 'ここから先は、地図の外。\n風がやさしく、里の方へ押しかえしてくる。'); break;
    }
  }
  touch(e) {
    const S = this.S; if (e.water) this.audio.splash(clamp(e.vs / 2, 0.3, 1.4)); else if (this.spec.balloon) this.audio.thump(e.vs / 3); else { this.audio.tire(); this.audio.thump(e.vs / 4); } if (e.vs > 1.2 && !e.water) this.fx.dust(this.gpos(S), S.vel, 5, '#cfc6b4', 0.6); if (this.t - this.touchT < 15) return; this.touchT = this.t;
    const g = GRADES.find((q) => e.vs <= q[0]); save.landings++; const bestEver = save.softest === null || e.vs < save.softest; if (bestEver) save.softest = Math.max(0.01, e.vs); if (g === GRADES[0]) save.feather++; persist(); this.log.grade = `${g[1]}(毎秒 ${e.vs.toFixed(2)}m)`; big(g[1]); toast(`${g[2]}(毎秒 ${e.vs.toFixed(2)}m${bestEver && save.landings > 1 ? '・自己ベスト' : ''})`, 4); if (e.vs < 1) this.audio.jingle([0, 4, 7, 12, 16]);
  }
  stopped() {
    const S = this.S; save.crafts[this.spec.id] = 1; S.sw.spoil = 0; const d = this.dest(), R = this.spec.balloon ? 1500 : d.len / 2 + 260;
    if (this.letter && Math.hypot(d.x - S.pos.x, d.z - S.pos.z) < R) { const l = this.letter; this.letter = null; save.letters[this.course.id] = (save.letters[this.course.id] || 0) + 1; show('#cLetter', false); this.audio.stamp(); toast('手紙をとどけました'); dialog.say(`${l.from} より`, l.body, { life: 18 }); } persist(); if (S.hurt) return; this.setPhase('stop'); clip.shut(false);
  }
  bells() {
    const S = this.S, sp = this.spec, R = sp.eng?.jet ? 90 : sp.balloon ? 110 : sp.eng?.n > 1 ? 62 : 48, B = this.SC.bells; if (this.chain && this.t > this.chainT) { if (this.chain > 3) toast(`風鈴 ${this.chain}つづき`); this.chain = 0; this.chips(); }
    for (const b of B) { if (b.got) continue; if (b.p.distanceToSquared(S.pos) > R * R) continue; b.got = true; b.ring = 1; b.gl.material.emissiveIntensity = 1.6; b.gl.material.opacity = 0.2; this.chain++; this.chainT = this.t + (sp.balloon ? 150 : sp.eng?.jet ? 16 : 26); this.audio.chime(this.chain - 1, this.chain); if (this.chain > 1) big(`${this.chain}つづき`); this.log.bells++; this.log.best = Math.max(this.log.best, this.chain); save.bells++; save.bestChain = Math.max(save.bestChain, this.chain); if (this.lapT === null) this.lapT = S.hours; this.chips();
      if (B.every((q) => q.got)) { const t = S.hours - this.lapT, old = save.laps[this.course.id], best = !old || t < old.t; if (best) save.laps[this.course.id] = { t, craft: sp.id }; persist(); this.audio.stamp(); dialog.say(PAL, `風鈴を、ぜんぶ鳴らしたよ! ${ms(t)}。${best && old ? '\nいままでで、いちばん早い!' : '\n空がまるごと、ひとつの楽器みたいだった。'}`); this.lapT = null; setTimeout(() => { if (this.SC) { this.SC.resetBells(); this.chips(); } }, 4000); } }
  }
  spots() {
    const S = this.S; for (const s of this.SC.spots) { if (this.seenSpot[s.id]) continue; const d = Math.hypot(s.x - S.pos.x, s.z - S.pos.z); if (d > s.r || Math.abs(S.pos.y - s.y) > s.r * 1.6 + 120) continue; this.seenSpot[s.id] = 1; const k = this.course.id + ':' + s.id; if (save.spots[k]) { toast(`${s.name}の上を通りました`); continue; }
      const n = new Date(); save.spots[k] = { d: `${n.getMonth() + 1}/${n.getDate()}`, p: 0 }; this.log.spots.push(s.name); persist(); this.audio.stamp(); big(s.name, 1); dialog.say(`見どころ「${s.name}」`, s.text, { life: 14 }); this.chips(); }
  }
  chips() { const c = this.course; $('#cSpot b').textContent = `${c.spots.filter((s) => save.spots[c.id + ':' + s.id]).length}/6`; $('#cBell b').textContent = `${this.SC.bells.filter((b) => b.got).length}/${this.SC.bells.length}`; $('#cBell em').textContent = this.chain > 1 ? `${this.chain}つづき` : ''; }
  // ---------- ぶつかったとき ----------
  gpos(S, o = new V3()) { o.copy(S.pos); o.y = this.T.surface(o.x, o.z) + 0.2; return o; }
  tear(k = 1) { // こわれた所を模型にうつし、もげた部品を飛ばす
    const S = this.S, L = this.craft.hurt(S.dmg); this.craft.torn = 1; for (const { o, k: kind } of L) { o.position.applyQuaternion(S.q).add(S.pos); o.quaternion.copy(S.q); const v = S.vel.clone().multiplyScalar(0.72), out = o.position.clone().sub(S.pos).normalize(); v.addScaledVector(out, 3.5 * k); v.y = Math.max(v.y, 0) + (3 + Math.random() * 3.5) * k; this.fx.fling(o, v, kind === 'gear' ? 9 : 3.2); this.audio.crunch(0.8); } return L;
  }
  hit(e) {
    const S = this.S, D = S.dmg, p = new V3(e.x, e.y, e.z), k = e.sev, water = e.wat || e.part === 'water', fx = this.fx; p.y = Math.max(p.y, this.T.surface(p.x, p.z)); this.setAssist(false); this.shake = Math.max(this.shake, 0.25 + k); this.chain = 0;
    if (water) { fx.water(p, S.vel, 18 + 26 * k | 0, 1 + k); this.audio.splash(0.6 + k); } else { fx.dust(p, S.vel, 6 + 12 * k | 0, this.soil, 0.7 + k * 0.7); fx.sparks(p, S.vel, 5 + 14 * k | 0); this.audio.crunch(k); } if (k > 0.25) fx.chips(p, S.vel, 2 + 7 * k | 0, this.craft.col); const L = this.tear();
    if (e.part === 'nose' && k > 0.35) { this.cockpit.crack(1); this.audio.glass(); } const once = (id, who, t) => { if (!this.hint['d' + id]) { this.hint['d' + id] = 1; dialog.say(who, t, { life: 9 }); } };
    const say = (t, sec) => { if ((this.said ||= {})[t] > this.t - 25) return; this.said[t] = this.t; toast(t, sec); }, wing = L.some((q) => q.k === 'wing'), side = e.part === 'wl' ? '左' : '右'; if (e.part === 'water') { once('w', GEN, '着水だ! あわてるな、機体はしばらく浮いてる。\nいま、舟を出すからな。'); }
    else if (e.part === 'gear') say(this.spec.gear[e.i].k === 'float' ? 'フロートが、もげた!' : '脚が、折れた!'); else if (wing) { say(`${side}のつばさの先が、折れた!`, 4); once('wing', PAL, `${side}へかたむこうとするよ!\n桿を${side === '左' ? '右' : '左'}に当てて、ささえて!`); } else if (e.part === 'wl' || e.part === 'wr') say(D.wing[e.part === 'wl' ? 0 : 1] > 0.3 ? `${side}のつばさが、曲がった` : `${side}のつばさを、こすった`); else if (e.part === 'tail') say('尾を、ぶつけた'); else if (e.part === 'nose') say('機首を、ぶつけた!'); else if (e.part === 'belly') say('腹を、こすった!');
    if (!S.crash && k > 0.2 && !S.ditch) once('any', GEN, 'おい、こすったな! ……飛べるなら、そのまま飛んでいい。\n舵の重さをたしかめて、静かにもどっておいで。');
  }
  // 大破:ばらばらになって、すべって止まるまでを外から見る
  crash(kind) {
    if (this.crashT) return; const S = this.S, D = S.dmg; if (kind === 'reset') { this.place(1); return; } this.crashT = this.t; S.copilot = false; this.setAssist(false); this.chain = 0; const v = S.vel.clone(), V = v.length(), p = this.gpos(S), fx = this.fx, wet = kind === 'water'; clip.shut(true);
    if (this.view === 0) this.setView(1); this.orb.z = 0.92; this.orb.p = 0.24; this.orb.y += 0.55; this.shake = 1.6; D.nose = 1; D.belly = 1; D.tail = Math.max(D.tail, V > 40 ? 1 : 0.6); D.gear.fill(1); D.prop.fill(1); D.eng.fill(1); D.wing = V > 24 ? [1.2, 1.2] : S.bank > 0 ? [0.5, 1.2] : [1.2, 0.5]; for (const e of S.en) { e.broken = 1; e.run = 0; e.lit = 0; } S.hurt = 1; S.hitT = S.t; S.vel.multiplyScalar(0.55); S.vel.y = Math.abs(v.y) * 0.25; this.tear(1.25);
    if (wet) { fx.water(p, S.vel, 90, 2.4); this.audio.splash(1.6); } else { fx.dust(p, S.vel, 46, this.soil, 2); fx.sparks(p, S.vel, 40); } fx.chips(S.pos, S.vel, 16, [...this.craft.col, '#8a5c3a']); this.audio.wreck(wet);
    this.wreckS = { t: 0, wet, spin: (Math.random() < 0.5 ? -1 : 1) * (0.5 + V * 0.012), yaw: -S.heading * DEG, tilt: (Math.random() < 0.5 ? -1 : 1) * 0.2 };
  }
  wreck(dt) {
    const S = this.S, w = this.wreckS, T = this.T; w.t += dt; S.t += dt; const g = w.wet ? 0 : T.surface(S.pos.x, S.pos.z), base = g + (w.wet ? -0.15 - Math.min(0.9, w.t * 0.1) + Math.sin(w.t * 1.7) * 0.12 : -(this.spec.belly || -0.6) * 0.8); S.vel.y -= 9.8 * dt; S.pos.addScaledVector(S.vel, dt); const down = S.pos.y <= base; if (down) { S.pos.y = damp(S.pos.y, base, 14, dt); if (S.vel.y < 0) S.vel.y *= -0.2; const f = Math.exp(-dt * (w.wet ? 2 : 1.15)); S.vel.x *= f; S.vel.z *= f; w.spin *= f; }
    const V = S.V = S.ias = Math.hypot(S.vel.x, S.vel.z); w.yaw += w.spin * dt; const n = w.wet ? [0, 0] : T.slopeAt(S.pos.x, S.pos.z, 7), up = new V3(-n[0], 1, -n[1]).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), up).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(w.wet ? -0.12 : -0.05, w.yaw, w.tilt, 'YXZ'))); S.q.slerp(q, 1 - Math.exp(-dt * (down ? 6 : 1.5))); S.scrape = down && !w.wet ? clamp(V / 22) : 0; S.agl0 = 0; S.onG = true; for (const e of S.en) { e.rpm *= Math.exp(-dt * 2.4); e.n1 *= Math.exp(-dt); e.pf = 0; e.crank = 0; e.ang += e.rpm / 60 * 6.283 * dt; } S.stall = 0; S.burn = 0;
    if (down && V > 4) { w.d = (w.d || 0) + dt * V; if (w.d > 1.6) { w.d = 0; const p = this.gpos(S); if (w.wet) this.fx.water(p, S.vel, 7, 1.1); else { this.fx.dust(p, S.vel, 3, this.soil, 1.2); this.fx.sparks(p, S.vel, 3); } } } this.orb.y += dt * 0.12;
    if (w.t > 2.6 && !w.say) { w.say = 1; dialog.clear(); dialog.say(GEN, w.wet ? 'びしょぬれだな。ほら、手ぬぐい。\nけがはないか? ……なら、いい。' : 'おーい! けがはないか? ……ならいい。\n機体は直せる。人は、直せんからな。', { life: 9 }); } if (w.t > 4.8 && !w.end) { w.end = 1; this.mend(1); }
  }
  soilAt() { const S = this.S, T = this.T, s = this.course, p = S.pos; if (s.strips.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < q.len * 0.6)) return '#cdbf9f'; return { kazan: '#8d7a63', kyokoku: '#c08a5c', setsurei: p.y > 900 ? '#f2f5f8' : '#a89a7e', aurora: '#f0f4f8' }[s.id] || '#ad9a72'; }
  damages() { // 修理メモ
    const D = this.S.dmg, sp = this.spec, o = [], w = ['左', '右'], N = (i) => (sp.eng.n > 1 ? w[i] + 'の' : ''); D.wing.forEach((d, i) => { if (d >= 1) o.push([`${w[i]}のつばさ`, '先が折れた', 3]); else if (d > 0.3) o.push([`${w[i]}のつばさ`, '曲がった', 2]); else if (d > 0.02) o.push([`${w[i]}のつばさ`, 'すりきず', 1]); });
    D.prop.forEach((d, i) => { if (d > 0.2) o.push([N(i) + 'プロペラ', sp.id === 'tonbo' ? '割れた' : 'ぐにゃりと曲がった', 3]); }); D.eng.forEach((d, i) => { if (d > 0.1) o.push([N(i) + 'エンジン', d > 0.7 ? '黒い煙。のせかえ' : '息が荒い', d > 0.7 ? 3 : 2]); }); const G = D.gear.filter((d) => d >= 1).length; if (G) o.push([sp.water ? 'フロート' : '脚', sp.water ? 'もげた' : `${G}本 折れた`, 3]);
    for (const [k, n] of [['nose', '機首'], ['belly', '胴体の腹'], ['tail', '尾翼']]) if (D[k] > 0.05) o.push([n, D[k] > 0.8 ? 'つぶれた' : D[k] > 0.4 ? '大きくへこんだ' : 'へこみと、すりきず', D[k] > 0.8 ? 3 : D[k] > 0.4 ? 2 : 1]); if (this.S.ditch) o.push(['エンジン', '水をかぶった', 3]); return o;
  }
  mend(total) { // 修理の相談
    if (this.mode !== 'fly' || sheetOpen()) return; const S = this.S, D = S.dmg, L = this.damages(), n = L.reduce((a, q) => a + q[2], 0), b = el('div', 'mend', `<h2>ゲンさんの修理メモ</h2><ul>${L.map((q) => `<li class="d${q[2]}"><b>${q[0]}</b><span>${q[1]}</span></li>`).join('') || '<li class="d1"><b>機体</b><span>すりきず</span></li>'}</ul><p>${total ? 'こいつは、ひと晩かかるな。……なに、朝までには元どおりだ。' : n > 6 ? 'ずいぶん派手にやったなあ。よくここまで、もたせた。' : n > 2 ? 'なに、これくらいなら、道具箱ひとつで足りる。' : 'かすりきずだ。つばをつけておけば、なおる。'}</p>`), g = el('div', 'btns'); this.paused = true; this.audio.ui(0.8); let go = 0;
    const add = (t, f) => { const q = el('button', '', t); q.onclick = () => { go = 1; closeSheet(); this.paused = false; f(); }; g.append(q); }, wat = this.T.heightAt(S.pos.x, S.pos.z) < 0, flat = this.T.slopeAt(S.pos.x, S.pos.z, 20)[2] < 0.07;
    if (!total && (wat ? this.spec.water : !this.spec.water && flat)) add('ここで直して、また飛ぶ', () => this.swap(() => { const h = S.heading, x = S.pos.x, z = S.pos.z; this.place(1); S.place(x, z, h, wat); S.y0 = this.T.heightAt(x, z); }));
    add(total ? '直してもらって、もう一度' : '飛行場へ運んで、直してもらう', () => this.swap(() => this.place(1))); if (!total && !S.ditch && !D.gear.some((d) => d >= 1) && !D.prop.some((d) => d >= 1) && !S.hullOn) add('このまま飛ぶ', () => { S.stopT = 0; }); add('格納庫へもどる', () => this.home()); b.append(g); sheet(b, { small: 1, close: () => { if (!go) { this.paused = false; if (total || S.ditch) this.swap(() => this.place(1)); } } });
  }
  swap(f) { $('#fade').classList.add('on'); setTimeout(() => { if (this.mode === 'fly') { this.bank(); const v = this.wreckS ? 0 : this.view; f(); this.orb.z = 1; this.orb.y = 0; this.orb.p = 0.2; this.setView(v); this.chips(); dialog.clear(); dialog.say(GEN, this.spec.water ? 'よし、水もれなし。ぴかぴかだ。\n空も湖も、逃げないさ。もう一度、いこう。' : 'よし、直ったぞ。前より、まっすぐかもしれん。\n空は逃げないさ。お茶を飲んで、もう一度。'); this.audio.clank(); this.step(0.001); } $('#fade').classList.remove('on'); }, 620); }

  // ---------- ボタンやキーの働き ----------
  act(a) {
    const S = this.S; if (this.mode !== 'fly') return; if (a === 'pause') { this.pause(); return; } if (this.paused) return; const W = S.sw, sp = this.spec, has = (k) => this.cockpit.ctrl[k] || this.cockpit.ctrl[k + '1'];
    if (a === 'photo') this.wantPhoto = 1; else if (a === 'map') { const h = $('#mapWrap').classList.contains('hidden'); show('#mapWrap', h); this.audio.ui(h ? 1.1 : 0.9); } else if (a === 'view') { this.setView(this.view + 1); this.audio.ui(1); } else if (a === 'clip') { clip.shut(!clip.isShut); if (this.phase === 'land') this.openedLand = 1; }
    else if (a === 'assist') { if (!this.cur) return; this.setAssist(!this.assist); if (this.assist) { clip.shut(false); if (this.view) this.setView(0); if (!this.hint.as) { this.hint.as = 1; dialog.say(GEN, 'よしきた。となりで見てな。', { life: 4 }); } } }
    else if (a === 'copilot') { if (sp.glider || sp.balloon) return; if (S.copilot) { S.copilot = false; toast('操縦を、かわりました'); } else if (S.onG || S.agl < 25) dialog.say(PAL, sp.water ? '離水したら、かわってあげるね。' : '離陸したら、かわってあげるね。'); else { S.copilot = true; S.pi = undefined; toast('相棒が、風鈴の道をたどって飛びます'); } this.audio.ui(1.2); }
    else if (a === 'gear') { if (sp.retract) this.set('gear', W.gear ? 0 : 1); else toast('この機体の脚は、出たままです'); } else if (a === 'brake') { if (sp.water) toast('水の上に、ブレーキはありません'); else { this.set('brake', W.brake ? 0 : 1); toast(sp.balloon ? (W.brake ? '係留索をかけました' : '係留索をはずしました') : W.brake ? '駐機ブレーキ:入' : '駐機ブレーキ:切'); } }
    else if (a === 'ap') { if (has('ap')) { this.set('ap', W.ap ? 0 : 1); toast(W.ap ? '自動操縦:いまの向きと高さを保ちます' : '自動操縦:切'); } else toast('この機体に、自動操縦はありません'); } else if (a === 'yoke') { this.cockpit.yk && (this.cockpit.yk.visible = !this.cockpit.yk.visible); this.audio.ui(1); }
    else if (a === 'radio') { this.set('rad', W.rad ? 0 : 1); if (W.rad && !this.cockpit.radioOn()) toast('ラジオは、主電源が入ると鳴ります'); } else if (a === 'station') { const i = STATIONS.findIndex((s) => s.f > W.freq + 0.02); W.freq = STATIONS[i < 0 || i > 3 ? 0 : i].f; this.audio.click('rot'); toast('♪ ' + STATIONS[i < 0 || i > 3 ? 0 : i].s); if (!W.rad) this.set('rad', 1); }
    else if (a === 'flapD' || a === 'flapU') { if (!has('flap')) { toast('この機体に、フラップはありません'); return; } this.set('flap', clamp(Math.round(W.flap * 4 + (a === 'flapD' ? 1 : -1)) / 4)); toast('フラップ ' + ['上げ', '¼', '½', '¾', '全開'][Math.round(W.flap * 4)]); }
    else if (a === 'mute') { save.set.sound = save.set.sound ? 0 : 1; persist(); this.audio.setOn(!!save.set.sound); toast(save.set.sound ? '音:出す' : '音:消す'); } else if (a === 'journal') this.modal(journal); else if (a === 'ready') this.set('ready', 1);
  }
  modal(f) { this.paused = true; f === settings ? settings(this, () => { this.paused = false; }) : f(() => { this.paused = false; }); }
  pause() {
    if (this.mode !== 'fly') return; this.paused = true; const b = el('div', '', `<h2>ひとやすみ</h2><p>${this.course.name} ・ ${this.spec.name}<br>きょうは ${hm(this.log.hours)}、${(this.log.dist / 1000).toFixed(1)}km 飛びました。</p>`), g = el('div', 'btns'); let next = null; const add = (t, f) => { const q = el('button', '', t); q.onclick = f; g.append(q); };
    add('つづける', () => closeSheet()); add('飛行場から、やりなおす', () => { closeSheet(); this.bank(); this.place(1); this.chips(); }); add('冷えた機体から、やりなおす', () => { closeSheet(); this.bank(); this.place(0); this.chips(); }); add('旅の手帖', () => { next = 1; journal(() => this.pause()); }); add('操縦の手引き', () => { next = 1; help(() => this.pause()); }); add('設定', () => { next = 1; settings(this, () => this.pause()); }); add('格納庫へもどる', () => { next = 1; closeSheet(); this.home(); }); b.append(g); sheet(b, { small: 1, close: () => { if (!next) this.paused = false; } });
  }
  async home() { $('#fade').classList.add('on'); await wait(560); this.openMenu(); this.paused = false; $('#fade').classList.remove('on'); }
  finish() {
    this.bank(); this.paused = true; const L = this.log, b = el('div', '', `<h2>きょうの飛行</h2><p>エンジンのさめる音が、チン、チン、と鳴っている。</p><div class="nums"><div><small>空にいた時間</small><span class="big">${hm(L.hours)}</span></div><div><small>距離</small><span class="big">${(L.dist / 1000).toFixed(1)}km</span></div><div><small>風鈴</small><span class="big">${L.bells}</span></div><div><small>最長つづき</small><span class="big">${L.best}</span></div></div><p>${L.grade ? '接地:' + L.grade + '<br>' : ''}${L.spots.length ? 'はじめて見たもの:' + L.spots.join('、') + '<br>' : ''}手帖 ${points()}点「${rank()[1]}」</p>`), g = el('div', 'btns'); if (this.spec.glider || this.spec.balloon) b.querySelector('p').textContent = '草の匂いと、風の音だけが のこっている。'; let go = 0; const add = (t, f) => { const q = el('button', '', t); q.onclick = () => { go = 1; closeSheet(); f(); }; g.append(q); };
    add('もうひとっ飛び(飛行場へ)', () => { this.paused = false; this.fin = 0; this.place(1); }); add('格納庫へもどる', () => this.home()); b.append(g); sheet(b, { small: 1, close: () => { if (!go) this.paused = false; } });
  }
  bank() { const S = this.S; if (!S) return; const h = S.hours - this.lastH, d = S.dist - this.lastD; this.lastH = S.hours; this.lastD = S.dist; save.hours += h; save.dist += d; this.log.hours += h; this.log.dist += d; persist(); }

  // ---------- 写真 ----------
  photo() {
    const cv = this.R.r.domElement, W = 480, H = Math.round(W * 0.62), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), a = cv.width / cv.height, b = W / H, sw = a > b ? cv.height * b : cv.width, sh = a > b ? cv.height : cv.width / b; g.drawImage(cv, (cv.width - sw) / 2, (cv.height - sh) / 2, sw, sh, 0, 0, W, H); const src = c.toDataURL('image/jpeg', 0.74); this.audio.shutter();
    let cap = this.course.name, bs = null, bd = 0.5; const f = new V3(0, 0, -1).applyQuaternion(this.cam.quaternion); for (const s of this.SC.spots) { const v = new V3(s.x, s.y + 12, s.z).sub(this.cam.position), d = v.length(); if (d > s.r * 2.6 + 250) continue; const an = v.angleTo(f); if (an < bd) { bd = an; bs = s; } }
    if (bs) { cap = bs.name; const k = save.spots[this.course.id + ':' + bs.id]; if (k && !k.p) { k.p = 1; toast(`「${bs.name}」の写真を、手帖にはりました(+1点)`); this.audio.jingle(); } } const n = new Date(); save.photos.push({ i: src, c: cap, d: `${n.getFullYear()}.${n.getMonth() + 1}.${n.getDate()}`, t: n.getTime() }); while (save.photos.length > 24) save.photos.shift(); persist(); polaroid(src, cap); const F = $('#fade'); F.animate?.([{ opacity: 0.75 }, { opacity: 0 }], 260);
  }

  // ---------- 毎コマ ----------
  step(dt) {
    const S = this.S, sp = this.spec; this.shake = damp(this.shake, 0, 3.2, dt); if (this.wreckS) { if (this.wreckS.t < 0.7) dt *= 0.4; this.wreck(dt); } else this.ctl.fly(dt); if (!this.wreckS) { const n = Math.min(5, Math.ceil(dt / 0.05)); for (let i = 0; i < n && !S.crash; i++) S.step(dt / n); } S.netto = S.lift; this.events(); if (S.crash) { if (!this.wreckS) this.crash(S.crash); } else { this.flow(dt); this.bells(); this.spots(); }
    if (S.hurt && !this.wreckS) this.limp(dt); exhaust(this.fx, S, dt, save.set.smoke ?? 1); this.fx.soil = this.soil; this.fx.update(dt, this.T, S.env.wind);
    this.craft.update(S, dt); if (this.view) { this.craft.root.position.copy(S.pos); this.craft.root.quaternion.copy(S.q); } this.cameras(dt); this.SC.update(dt, this.cam, S.pos); this.T.update(this.cam); this.sky.update(this.cam, S.pos, dt, Math.max(0, S.agl)); this.white = damp(this.white || 0, this.sky.inCloud(this.cam.position) * 0.8, 6, dt);
    if (this.view === 0) { const k = this.sky, h = k.hemi; this.cockpit.update(dt, S.q, { sunDir: U.uSun.value, sunCol: k.sun.color, sunI: k.sun.intensity * (1 - this.white * 0.6), hemi: h.color, ground: h.groundColor, hemiI: h.intensity, map: k.env.texture, night: U.uNight.value }, { target: !clip.isShut && (this.cur?.auto && this.sT > 0.7 ? this.cur : this.aim)?.key || null, hover: this.ctl.hover }); }
    this.hud(dt); this.sound(dt); if ((this.saveT = (this.saveT || 0) + dt) > 20) { this.saveT = 0; this.bank(); }
  }
  limp(dt) { // こわれたまま動いているあいだ
    const S = this.S; this.soil = this.soilAt(); if (S.hullOn && S.V > 5) { this.scT = (this.scT || 0) + dt * S.V; if (this.scT > 1.3) { this.scT = 0; for (const i in S.hc) { if (S.t - S.hc[i] > 0.1) continue; const h = this.spec.hull[i], p = new V3(h[0], h[1], h[2]).applyQuaternion(S.q).add(S.pos), wat = this.T.heightAt(p.x, p.z) < 0; p.y = this.T.surface(p.x, p.z) + 0.05; if (wat) this.fx.water(p, S.vel, 4, 0.8); else { this.fx.sparks(p, S.vel, 2); this.fx.dust(p, S.vel, 1, this.soil, 0.7); } } this.shake = Math.max(this.shake, 0.12); this.tear(); } }
    const gv = S.vel.length(), still = (S.onG || S.hullOn || S.ditch) && (gv < 1.4 || (gv < 7 && S.hullOn && !S.en.some((e) => e.run) && (this.slowT = (this.slowT || 0) + dt) > 7)), key = JSON.stringify(this.damages()); this.mendT = still ? this.mendT + dt : 0; if (!still) this.slowT = 0; if (this.mendT > 1.7 && key !== this.mendK) { this.mendK = key; this.mend(0); }
  }
  draw() { const L = [{ scene: this.scene, camera: this.cam }]; if (this.view === 0) L.push({ scene: this.cockpit.scene, camera: this.cam2 }); this.R.frame(L, { white: this.white, expo: this.sky.t.expo }); if (this.wantPhoto) { this.wantPhoto = 0; this.photo(); } }
  hud(dt) {
    if ((this.hudT = (this.hudT || 0) - dt) > 0) return; this.hudT = 0.1; const S = this.S, W = S.sw, sp = this.spec; $('#gV').textContent = Math.round((sp.balloon ? Math.hypot(S.vel.x, S.vel.z) : S.ias) * 3.6); $('#gH').textContent = Math.max(0, Math.round(S.agl)); $('#gD').textContent = dirName(S.heading); $('#gD2').textContent = Math.round(S.heading) % 360 + '°'; $('#gT').textContent = Math.round(sp.balloon ? S.envT : (sp.eng?.n > 1 ? (W.thr1 + W.thr2) / 2 : W.thr) * 100); document.querySelector('[data-act=copilot]').classList.toggle('on', !!S.copilot); this.ctl.thumb();
    if (!$('#mapWrap').classList.contains('hidden')) { const d = this.letter ? this.dest() : null; this.chart.draw(S, d); let b = null, m = 1e9; for (const s of this.SC.spots) if (!save.spots[this.course.id + ':' + s.id]) { const q = Math.hypot(s.x - S.pos.x, s.z - S.pos.z); if (q < m) { m = q; b = s; } } const br = (s) => dirName((Math.atan2(s.x - S.pos.x, -(s.z - S.pos.z)) / DEG + 360) % 360); $('#mapNote').textContent = (b ? `まだ見ぬ場所:${br(b)}へ ${(m / 1000).toFixed(1)}km` : 'この土地の見どころは、みんな見ました') + (d ? ` ・ 手紙のとどけ先:${br(d)}へ ${(Math.hypot(d.x - S.pos.x, d.z - S.pos.z) / 1000).toFixed(1)}km` : ''); }
  }
  sound(dt) {
    const S = this.S, C = this.cam.position, T = this.T, SC = this.SC, wet = (this.wet ||= { sea: 0, fall: 0, bird: 0, cicada: 0, cricket: 0, train: 0 }), d = C.distanceTo(S.pos); if ((this.wetT = (this.wetT || 0) - dt) < 0) { this.wetT = 0.3; const h = C.y - T.surface(C.x, C.z), low = clamp(1 - h / 260), time = save.last.time; let w = 0; for (let i = 0; i < 8; i++) if (T.heightAt(C.x + Math.cos(i * 0.785) * 220, C.z + Math.sin(i * 0.785) * 220) < 0) w += 0.125; wet.sea = w * low; let f = 0; for (const p of SC.fallPts || []) f = Math.max(f, clamp(1 - Math.hypot(p[0] - C.x, p[1] - C.y, p[2] - C.z) / 900)); wet.fall = f * f; const cold = this.course.id === 'aurora'; wet.bird = time === 'yoru' || cold ? 0 : low * (1 - w * 0.7); wet.cicada = this.course.ambience === 'cicada' && (time === 'yuu' || time === 'hiru') ? low : 0; wet.cricket = time === 'yoru' && !cold ? low * (1 - w) : 0; wet.train = SC.trainPos ? clamp(1 - SC.trainPos.distanceTo(C) / 1600) : 0; }
    const v = this.lastDist === undefined || dt < 0.002 ? 0 : clamp((d - this.lastDist) / dt, -150, 150); this.lastDist = d; this.dop = damp(this.dop || 1, this.view === 2 ? 340 / (340 + v) : 1, 8, dt); this.audio.fly = this.view === 0; this.audio.frame(S, dt, { inside: this.view === 0, dist: d, dop: this.dop, wet, radio: this.cockpit.radioOn(), paused: false });
  }
  loop(now) {
    requestAnimationFrame((t) => this.loop(t)); const real = (now - (this.lastT || now)) / 1000; this.lastT = now; const dt = this.even(real); if (this.hold) return; this.t += dt; dialog.update(dt); this.ctl.poll(dt);
    if (this.mode === 'menu') { const b = this.menuBox(); this.hangar.update(Math.min(dt, 0.05), innerWidth, innerHeight, b); this.R.frame([{ scene: this.hangar.scene, camera: this.hangar.cam }], { expo: this.hangar.sky.t.expo, noRays: true }); this.audio.hg = this.hangar.vol; this.audio.he = this.hangar.vol ? this.hangar.S.en : null; this.audio.menu(); this.tune(real); }
    else if (this.mode === 'fly' && this.S) { if (!this.paused) { this.step(dt); this.draw(); this.pz = 0; } else if (!this.pz) { this.pz = 1; this.audio.ready && this.audio.frame(this.S, dt, { inside: true, dist: 1, dop: 1, wet: this.wet, radio: false, paused: true }); } this.tune(real); }
  }
  // コマの間隔はブラウザの都合で細かくゆれる。そのまま使うと、機体が前後にふるえて見えるので、ならしてから使う(遅れは少しずつとりもどす)
  even(real) {
    const q = clamp(real, 0.001, 0.2), m = this.dtm; if (!m || q > m * 2.5 || q < m * 0.3) { this.dtm = q; this.dte = 0; return q; }
    this.dtm = lerp(m, q, 0.08); this.dte = (this.dte || 0) + q - this.dtm; const k = clamp(this.dte * 0.08, -0.15 * this.dtm, 0.15 * this.dtm); this.dte -= k; return this.dtm + k;
  }
  // なめらかさの自動調整:遅れたら、風景の細かさ(R.sc)を少しずつ下げる。余裕がつづいたら、もどす
  tune(real) {
    if (this.paused || document.hidden || real > 0.25) { this.tn = this.ts = 0; return; } const R = this.R; if ((this.tw = (this.tw ?? 1.5) - real) > 0) return; this.tn = (this.tn || 0) + 1; this.ts = (this.ts || 0) + real; if (this.ts < 1.5) return;
    const ms = this.ts / this.tn * 1000, set = (s) => { R.scale(s); setPointScale(R.rt.height); this.tw = 0.4; }, lo = this.auto ? 0.6 : 0.7; this.tn = this.ts = 0; this.ms = ms;
    if (ms > 19.5) { // 1秒に約51コマより遅い
      this.good = 0; if (this.tstop) return; this.ms0 ||= ms; if (this.tup) { this.tmax = R.sc - 0.05; this.tup = 0; }
      if (R.sc > lo + 0.01) { set(Math.max(lo, R.sc - (ms > 28 ? 0.2 : 0.1))); return; }
      const helped = ms < this.ms0 * 0.93; if (this.auto && R.q > 0 && this.mode === 'fly') { this.ms0 = ms; R.q -= 1; R.resize(); set(0.8); this.SC.opt.quality = R.q; toast('なめらかに動くように、画質を少し下げました'); } else { this.tstop = 1; if (!helped) set(0.85); } // 下げても速くならないなら、ぼやけるだけなのでもどす
    } else { this.ms0 = 0; this.tup = 0; if (++this.good > 7 && R.sc < (this.tmax ?? 1) - 0.01) { this.good = 0; this.tup = 1; set(Math.min(this.tmax ?? 1, R.sc + 0.1)); } }
  }
}

// ---------- はじまり ----------
async function boot() {
  const app = window.__ok = new App(); $('#loadT').textContent = '文字とインクを用意しています…';
  try { const src = (await Promise.all(['cockpit.js', 'main.js'].map((f) => fetch(new URL(f, import.meta.url)).then((r) => r.text())))).join(''), ch = [...new Set(src.match(/[^\x00-\x7f]/g))].join('') + '0123456789¼½¾'; await Promise.race([Promise.all(['500 20px "Zen Maru Gothic"', '700 20px "Zen Maru Gothic"', '600 20px "Klee One"'].map((f) => document.fonts.load(f, ch)).concat(['500', '600', '700'].map((w) => document.fonts.load(w + ' 20px "Barlow Condensed"', '0123')))), wait(4500)]); } catch (e) { console.warn('文字の準備に失敗しました(ふつうの文字で表示します)', e); }
  app.openMenu(); app.loop(performance.now()); await wait(300); $('#load').classList.add('off');
}
boot();
