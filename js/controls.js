// 操作:マウス・キーボード・指・ゲームパッド
import * as THREE from 'three';
import { TIPS } from './cockpit.js';
import { save } from './save.js';
import { dialog, sheetOpen, closeSheet, show } from './ui.js';
import { $, clamp, damp } from './util.js';

const KEY = { KeyZ: 'photo', KeyX: 'map', KeyC: 'view', KeyI: 'assist', KeyV: 'copilot', KeyL: 'gear', KeyB: 'brake', KeyP: 'ap', KeyU: 'yoke', KeyM: 'radio', KeyN: 'station', KeyT: 'flapD', KeyG: 'flapU', KeyO: 'mute', KeyJ: 'journal', KeyK: 'clip' };
const HOW = { tog: 'クリックで切りかえ', rot: '右半分・左半分をクリック', cont: 'つかんで上下', trim: 'つかんで上下', mom: '押しているあいだ働く', prime: 'クリックで ひと押し', yoke: 'つかんで操縦、クリックでしまう', none: '' };

export class Controls {
  constructor(app) {
    this.app = app; this.k = {}; this.hover = null; this.drag = null; this.ptr = { x: 0, y: 0, in: false }; this.ray = new THREE.Raycaster(); this.st = { ai: 0, el: 0, ru: 0 }; this.touch = false; this.stick = null; this.hold = {}; this.yk = null; const v = $('#view');
    v.addEventListener('pointerdown', (e) => this.down(e)); addEventListener('pointermove', (e) => this.move(e)); addEventListener('pointerup', (e) => this.up(e)); addEventListener('pointercancel', (e) => this.up(e)); v.addEventListener('wheel', (e) => { e.preventDefault(); this.wheel(e); }, { passive: false }); v.addEventListener('contextmenu', (e) => e.preventDefault());
    for (const t of ['pointerdown', 'keydown']) addEventListener(t, () => app.audio.start(), true); // 音は、さいしょにさわった時に始まる(ブラウザのきまり)
    addEventListener('keydown', (e) => this.key(e)); addEventListener('keyup', (e) => { this.k[e.code] = 0; }); addEventListener('blur', () => { this.k = {}; this.endHold(); });
    addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && !this.touch) { this.touch = true; document.body.classList.add('istouch'); if (app.mode === 'fly') show('#touch', true); } }, true); this.touchUI();
  }
  key(e) {
    const A = this.app; if (e.ctrlKey || e.metaKey) return; if (sheetOpen()) { if (e.code === 'Escape') closeSheet(); return; }
    if (A.mode === 'menu') { if (e.code === 'Enter' && !e.target.closest?.('button:not(#go)')) { e.preventDefault(); A.start(); } if (e.code === 'ArrowLeft' || e.code === 'ArrowUp') A.menuStep(-1); if (e.code === 'ArrowRight' || e.code === 'ArrowDown') A.menuStep(1); return; }
    if (A.mode !== 'fly') return; if (/^(Arrow|Space|Tab|Alt)/.test(e.code)) e.preventDefault(); if (e.target.closest?.('button')) e.target.blur();
    if (!e.repeat) { if (e.code === 'Escape') { A.pause(); return; } if ((e.code === 'Space' || e.code === 'Enter') && dialog.cur) { dialog.tap(); return; } if (KEY[e.code]) A.act(KEY[e.code]); if (/^Digit[1-5]$/.test(e.code)) A.preset(+e.code[5]); if (e.code === 'Enter' && A.spec.glider) A.act('ready'); if (e.code === 'Backspace') A.pause(); } this.k[e.code] = 1;
  }
  // ---------- 毎コマ:キーの状態を、操縦桿とレバーへ ----------
  fly(dt) {
    const A = this.app, S = A.S, sp = A.spec, W = S.sw, k = this.k, h = this.hold, c = S.in, f = (a, b) => (a ? 1 : 0) - (b ? 1 : 0); const pull = save.set.realPitch ? 1 : -1; let ai = f(k.ArrowRight || k.KeyD, k.ArrowLeft || k.KeyA), e = f(k.ArrowDown || k.KeyS, k.ArrowUp || k.KeyW) * pull, ru = f(k.KeyE || h.e, k.KeyQ || h.q); const G = this.pad; if (G) { ai += G.ai; e += G.el * pull; ru += G.ru; }
    const sens = [0.55, 0.85, 1][save.set.sens], T = this.st, go = (n, t) => { const r = t ? (n === 'ru' ? 3 : 6) : 8; const d = t * (n === 'ru' ? 1 : sens) - T[n]; T[n] += clamp(d, -r * dt, r * dt); }; go('ai', clamp(ai, -1, 1)); go('el', clamp(e, -1, 1)); go('ru', clamp(ru, -1, 1));
    const a = this.stick || this.yk; c.ai = a ? clamp(a.x, -1, 1) : T.ai; c.el = a ? clamp(a.y * (this.stick ? pull : 1), -1, 1) : T.el; c.ru = T.ru; c.brake = k.Space && !sp.balloon && S.onG ? 1 : 0; if (S.copilot && (Math.abs(c.ai) > 0.3 || Math.abs(c.el) > 0.3)) A.act('copilot');
    const up = k.KeyR || k.ShiftLeft || k.ShiftRight || (G && G.th > 0.1), dn = k.KeyF || (G && G.th < -0.1);
    if (sp.balloon) { const b = !!(k.Space && !dialog.cur || k.ShiftLeft || k.KeyR || h.fire || G?.r2 > 0.4), v = !!k.KeyF || G?.l2 > 0.4; if (b !== this.bf) { this.bf = b; A.set('b1', b ? 1 : 0); } if (v !== this.vf) { this.vf = v; A.set('vent', v ? 1 : 0, 1); } if (ru !== this.rf) { this.rf = ru; A.set('tl', ru < 0 ? 1 : 0); A.set('tr', ru > 0 ? 1 : 0); } }
    else if (up || dn) { const d = (up ? 1 : -1) * dt * 0.42; if (sp.glider) A.set('spoil', clamp(W.spoil - d * 2.2), 1); else for (const n of W.thr1 !== undefined ? ['thr1', 'thr2'] : ['thr']) A.set(n, clamp(W[n] + d), 1); }
    if (k.KeyY || k.KeyH) A.set('trim', clamp(W.trim + (k.KeyY ? 1 : -1) * dt * 0.3, -1, 1), 1); this.probe();
  }
  // ---------- ゲームパッド(PS4 など) ----------
  // ブラウザによって、スティックやボタンの番号がちがう。DUALSHOCK 4 の並びにそろえる
  readPad(g) {
    const A = g.axes, B = (i) => g.buttons[i]?.value || 0; if (g.mapping === 'standard' || A.length < 5) return { a: [A[0], A[1], A[2] || 0, A[3] || 0], b: B };
    const lin = /Linux/.test(navigator.userAgent) && !/Android/.test(navigator.userAgent), tr = (v) => (v + 1) / 2, sony = /054c|sony|wireless controller|dualshock|dualsense/i.test(g.id); if (!sony && A.length < 6) return { a: [A[0], A[1], A[2], A[3]], b: B };
    this.trg ||= {}; const T = (i, bi) => { if (Math.abs(A[i]) > 0.01) this.trg[i] = 1; return this.trg[i] ? Math.max(tr(A[i]), 0) : B(bi); }; // ひき金は、さわるまで 0 と出ることがある
    if (lin) { const M = { 0: 0, 1: 1, 2: 3, 3: 2, 4: 4, 5: 5, 8: 8, 9: 9, 10: 11, 11: 12 }; return { a: [A[0], A[1], A[3], A[4]], b: (i) => (i === 6 ? T(2, 6) : i === 7 ? T(5, 7) : i === 12 ? +(A[7] < -0.5) : i === 13 ? +(A[7] > 0.5) : i === 14 ? +(A[6] < -0.5) : i === 15 ? +(A[6] > 0.5) : M[i] !== undefined ? B(M[i]) : 0) }; }
    const h = A[9] ?? 9, hat = h > 1.1 || h < -1.1 ? -1 : Math.round((h + 1) * 3.5), M = { 0: 1, 1: 2, 2: 0, 3: 3, 4: 4, 5: 5, 8: 8, 9: 9, 10: 10, 11: 11 }; return { a: [A[0], A[1], A[2], A[5] ?? A[3]], b: (i) => (i === 6 ? T(3, 6) : i === 7 ? T(4, 7) : i === 12 ? +[7, 0, 1].includes(hat) : i === 13 ? +[3, 4, 5].includes(hat) : i === 14 ? +[5, 6, 7].includes(hat) : i === 15 ? +[1, 2, 3].includes(hat) : M[i] !== undefined ? B(M[i]) : 0) };
  }
  poll(dt = 0.016) {
    const L = [...(navigator.getGamepads?.() || [])].filter((q) => q?.connected && q.axes.length >= 2), A = this.app; if (!L.length) { if (this.pad) { this.pad = null; this.gi = undefined; document.body.classList.remove('ispad'); } return; }
    const act = L.find((g) => g.buttons.some((b) => b.pressed)); if (act) this.gi = act.index; const g = L.find((q) => q.index === this.gi) || L.find((q) => q.mapping === 'standard') || L.find((q) => q.axes.length >= 4) || L[0]; // さいごにボタンを押したパッドを使う
    const { a, b } = this.readPad(g), z = (v) => { const m = Math.abs(v || 0); return m < 0.12 ? 0 : Math.sign(v) * (m - 0.12) / 0.88; }; if (!this.pad) { document.body.classList.add('ispad'); this.pb = {}; }
    this.pad = { ai: z(a[0]), el: z(a[1]), ru: b(5) - b(4), th: b(7) - b(6), l2: b(6), r2: b(7) }; const hit = {}; for (let i = 0; i < 18; i++) { const v = b(i) > 0.5; hit[i] = v && !this.pb[i]; this.pb[i] = v; } const on = (i, f) => { if (hit[i]) { this.app.audio.start(); f(); } };
    // 右スティック:あたりを見まわす(どの視点でも)
    let rx = z(a[2]), ry = z(a[3]); const rl = Math.hypot(rx, ry), cv = rl ? Math.min(1, rl) ** 1.6 / rl : 0; rx *= cv; ry *= cv; this.rs = rx || ry ? 0 : (this.rs || 0) + dt;
    if (A.mode === 'menu') { const H = A.hangar; if (rl) { H.yaw -= rx * 2.4 * dt; H.pitch = clamp(H.pitch + ry * 1.2 * dt, 0.02, 0.9); H.hands = 3; } }
    else if (A.mode === 'fly' && !A.paused && A.look) {
      if (A.view === 0) { const k = 2.7 * A.look.tf / 62; if (rl) { A.look.ty = clamp(A.look.ty - rx * k * dt, -2.7, 2.7); A.look.tp = clamp(A.look.tp - ry * k * 0.75 * dt, -1.35, 1.3); this.aimT = 5; } }
      else { if (rl) { A.orb.y -= rx * 2.6 * dt; A.orb.p = clamp(A.orb.p + ry * 1.7 * dt, -0.5, 1.45); this.orbS = 1; } else if (this.orbS && A.view === 1 && this.rs > 3.5 && !A.wreckS && !A.S.onG) { A.orb.y = Math.atan2(Math.sin(A.orb.y), Math.cos(A.orb.y)); A.orb.y = damp(A.orb.y, 0, 1.4, dt); A.orb.p = damp(A.orb.p, 0.2, 1.4, dt); if (Math.abs(A.orb.y) < 0.01) this.orbS = 0; } }
      on(11, () => { if (A.view) { A.orb.y = 0; A.orb.p = 0.2; A.orb.z = 1; } else { A.look.ty = 0; A.look.tp = -0.2; A.look.tf = 62; this.aimT = 0; } });
    }
    this.aimT = Math.max(0, (this.aimT || 0) - dt); const aim = A.mode === 'fly' && A.view === 0 && !A.paused && this.aimT > 0; $('#aim').classList.toggle('on', aim); if (aim) { const m = this.ptr; this.ptr = { x: innerWidth / 2, y: innerHeight / 2, in: true, pad: 1 }; if (m && !m.pad) this.pn = 1; } else if (this.ptr.pad) this.ptr = { x: 0, y: 0, in: false };
    if (sheetOpen()) { const X = $('#sheet'), mv = this.dirs(b, a, dt); if (mv) this.nav(X, mv, 'button:not(.x)'); on(0, () => { const e = document.activeElement; if (X.contains(e) && e !== X) e.click(); else this.nav(X, [0, 1], 'button:not(.x)'); }); on(1, () => closeSheet()); on(9, () => closeSheet()); $('#sheetB').parentElement.scrollTop += ry * 900 * dt; return; }
    if (A.mode === 'menu') { this.menuPad(on, this.dirs(b, a, dt)); return; }
    if (A.mode !== 'fly') return;
    if (this.pmom && !this.pb[0]) { const k = this.pmom; this.pmom = null; if (A.cockpit?.ctrl[k.key] && A.S) { A.set(k.key, k.back); } }
    on(0, () => { if (dialog.cur && !(aim && this.hover)) { dialog.tap(); return; } if (aim && this.hover && this.hover !== 'yoke') { this.padTap(A.cockpit.ctrl[this.hover]); return; } if (A.spec.glider && A.S.onG && A.S.sw.hook && !A.S.sw.brake) A.act('ready'); else A.act('brake'); });
    on(1, () => A.act('gear')); on(2, () => A.act('photo')); on(3, () => A.act('view')); on(8, () => A.act('map')); on(17, () => A.act('map')); on(9, () => A.act('pause')); on(10, () => A.act('assist')); on(12, () => A.act('flapU')); on(13, () => A.act('flapD')); on(14, () => A.act('clip')); on(15, () => A.act('copilot'));
  }
  // 十字キーと左スティックの向き。押しつづけると、くり返す
  dirs(b, a, dt) {
    const x = b(15) > 0.5 ? 1 : b(14) > 0.5 ? -1 : Math.abs(a[0]) > 0.55 && Math.abs(a[0]) > Math.abs(a[1]) ? Math.sign(a[0]) : 0, y = x ? 0 : b(13) > 0.5 ? 1 : b(12) > 0.5 ? -1 : Math.abs(a[1]) > 0.55 ? Math.sign(a[1]) : 0, k = x + y * 3;
    if (k !== this.dk) { this.dk = k; this.dt = 0.4; return k ? [x, y] : null; } if (!k) return null; this.dt -= dt; if (this.dt > 0) return null; this.dt = 0.15; return [x, y];
  }
  // 画面の並びどおりに、となりのボタンへ移る。同じ列を優先し、別の列へ移るときは、選んである札へ
  nav(root, [dx, dy], q = 'button') {
    const B = [...root.querySelectorAll(q)].filter((n) => n.offsetParent), cur = B.includes(document.activeElement) ? document.activeElement : null; if (!cur) { const n = B[0]; n?.focus(); return n; }
    const R = cur.getBoundingClientRect(), G = cur.parentElement, cx = R.left + R.width / 2, cy = R.top + R.height / 2; let best = null, bs = 1e9;
    for (const n of B) { if (n === cur) continue; const r = n.getBoundingClientRect(), x = r.left + r.width / 2 - cx, y = r.top + r.height / 2 - cy, al = x * dx + y * dy, half = dx ? (r.width + R.width) / 2 : (r.height + R.height) / 2; if (al < half * 0.55) continue; const ov = dx ? Math.max(0, Math.abs(y) - (r.height + R.height) / 2) : Math.max(0, Math.abs(x) - (r.width + R.width) / 2), s = al + ov * 2.5 + (dx ? Math.abs(y) : Math.abs(x)) * 0.15 - (n.parentElement === G && ov < 1 ? 4000 : 0); if (s < bs) { bs = s; best = n; } }
    if (!best) return cur; if (best.parentElement !== G) { const s = [...best.parentElement.children].find((n) => n.classList.contains('sel') && B.includes(n)); if (s) best = s; } best.focus(); best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); return best;
  }
  // メニューの道すじ:その列のはしまで行ったら、つぎにどの列へ移るか(左・右・上・下)
  menuMove(M, [dx, dy]) {
    const sel = (id) => { const g = $(id); return g.matches('button') ? g : g.querySelector('.sel') || g.querySelector('button'); }, n = document.activeElement, id = n.id === 'go' ? 'go' : n.parentElement.id || 'nav', L = [...n.parentElement.children].filter((q) => q.matches('button')), i = L.indexOf(n), row = id === 'nav' || id === 'paint' || id === 'times' || (id === 'crafts' && L[1].offsetTop === L[0].offsetTop), d = id === 'go' ? 0 : row ? dx : dy, t = d && L[i + d];
    const W = { crafts: ['', '#courses', '#menu nav', '#go'], nav: ['#crafts', '#courses', '', '#crafts'], paint: ['#crafts', '#courses', '#menu nav', '#go'], courses: ['#crafts', '', '#menu nav', '#times'], times: ['#crafts', '', '#courses', '#modes'], modes: ['#crafts', '', '#times', '#go'], go: ['#paint', '', '#modes', ''] }[id], to = W[dx ? (dx < 0 ? 0 : 1) : dy < 0 ? 2 : 3], e = t || (to && (id === 'times' && to === '#courses' ? $('#courses').lastElementChild : sel(to)));
    if (e) { e.focus(); e.scrollIntoView({ block: 'nearest', inline: 'center' }); }
  }
  menuPad(on, mv) {
    const A = this.app, M = $('#menu'), at = () => (M.contains(document.activeElement) ? document.activeElement : null), home = () => { const n = M.querySelector('#crafts .sel'); n?.focus(); n?.scrollIntoView({ block: 'nearest', inline: 'center' }); }, look = () => { const n = at(); if (n?.parentElement.id === 'crafts') A.pickCraft(n.dataset.id); $('#padA').textContent = !n || n.parentElement.id === 'crafts' ? 'この機体にする' : n.id === 'go' ? '出発' : 'これにする'; };
    if (!at()) home(); if (mv) { this.menuMove(M, mv); A.audio.ui(1.3); look(); }
    on(0, () => { const n = at(), g = n?.parentElement.id; if (g === 'crafts') { A.pickCraft(n.dataset.id); $('#go').focus(); A.audio.ui(1.1); } else { const i = [...n.parentElement.children].indexOf(n), P = n.parentElement; n.click(); if (!at() && !sheetOpen()) P.children[i]?.focus(); } look(); });
    on(1, () => { home(); A.audio.ui(0.9); look(); }); const st = (d) => { A.menuStep(d); home(); look(); }; on(3, () => { const P = [...M.querySelectorAll('#paint button:not(.lock)')], i = P.findIndex((q) => q.classList.contains('sel')); P[(i + 1) % P.length]?.click(); }); on(4, () => st(-1)); on(5, () => st(1)); on(9, () => A.start());
  }
  padTap(c) { // まん中の丸に入ったスイッチを、✕でさわる
    const A = this.app, W = A.S.sw, v = W[c.key]; this.aimT = 5; if (c.kind === 'tog') A.set(c.key, v ? 0 : 1); else if (c.kind === 'mom') { A.set(c.key, 1); this.pmom = { key: c.key, back: 0 }; } else if (c.kind === 'prime') A.prime(c.key); else if (c.kind === 'rot') { const n = v >= c.n - 1 ? 0 : v + 1; A.set(c.key, n); if (c.spring && n === c.n - 1) this.pmom = { key: c.key, back: n - 1 }; } else if (c.kind === 'cont') { const n = c.notch ? (v >= 1 ? 0 : v + 1 / c.notch) : v > 0.75 ? 0 : v + 0.25, m = c.key.match(/^(mix|prop|thr)([12])$/); A.set(c.key, n); if (m) A.set(m[1] + (m[2] === '1' ? 2 : 1), n, 1); } else if (c.id === 'charm') A.audio.chime(9, 1);
  }

  // ---------- 操縦席のスイッチをさわる ----------
  cast(x, y) { const A = this.app; if (A.mode !== 'fly' || A.view || !A.cockpit) return null; this.ray.setFromCamera({ x: x / innerWidth * 2 - 1, y: 1 - y / innerHeight * 2 }, A.cam2); const h = this.ray.intersectObjects(A.cockpit.hits, false).filter((q) => { let o = q.object; while (o) { if (!o.visible) return false; o = o.parent; } return true; }); const g = h.find((q) => q.object.userData.id !== 'yoke') || h[0]; return g ? { c: A.cockpit.ctrl[g.object.userData.id], p: g.point } : null; }
  probe() { // マウスの下のスイッチを調べて、説明を出す
    const A = this.app, tip = $('#tip'); this.pn = (this.pn || 0) + 1; if (this.drag?.look || (this.touch && !this.ptr.pad) || !this.ptr.in) { this.hover = null; tip.classList.remove('on'); return; } if (!this.drag && this.pn % 2 === 0) this.hover = this.cast(this.ptr.x, this.ptr.y)?.c.key || null; $('#view').classList.toggle('point', !!this.hover); this.tip(this.drag?.c || A.cockpit.ctrl[this.hover]);
  }
  tip(c) {
    const tip = $('#tip'), A = this.app; if (!c || (c.key === 'yoke' && this.drag)) { tip.classList.remove('on'); return; } const T = TIPS[c.id] || [c.id, ''], v = A.S.sw[c.key], side = /[12]$/.test(c.key) && !/^(b1|b2)$/.test(c.key) ? (c.key.endsWith('1') ? '左 ' : '右 ') : ''; const val = c.kind === 'tog' ? (v ? '入' : '切') : c.kind === 'rot' ? { 切: '切', 右: '右だけ', 左: '左だけ', 両: '両方', 両方: '両方', 始: '始動' }[c.pos[v]] || c.pos[v] : c.kind === 'cont' ? Math.round(v * 100) + '%' : c.kind === 'trim' ? (v > 0.01 ? '機首上げ ' : v < -0.01 ? '機首下げ ' : '') + Math.round(Math.abs(v) * 100) : ''; const s = `<b>${side}${T[0]}<span>${val}</span></b>${T[1]}<em>${HOW[c.kind]}</em>`; if (s !== this.ts) { this.ts = s; tip.innerHTML = s; } const w = 300, x = this.ptr.x + 26 + w > innerWidth ? this.ptr.x - w - 10 : this.ptr.x + 26; tip.style.left = Math.max(8, x) + 'px'; tip.style.top = clamp(this.ptr.y + 18, 8, innerHeight - 130) + 'px'; tip.classList.add('on');
  }
  down(e) {
    const A = this.app; this.ptr = { x: e.clientX, y: e.clientY, in: true }; this.app.audio.start(); if (this.drag) return; const D = this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, mv: 0, alt: e.altKey || e.button === 2 }; $('#view').setPointerCapture?.(e.pointerId); if (A.mode === 'menu') { A.hangar.drag = true; D.look = 1; return; } if (A.mode !== 'fly' || A.paused) { this.drag = null; return; }
    const h = this.cast(e.clientX, e.clientY); if (!h) { D.look = 1; $('#view').classList.add('grab'); return; } const c = D.c = h.c, S = A.S, W = S.sw; if (this.touch) this.tip(c);
    if (c.kind === 'tog') A.set(c.key, W[c.key] ? 0 : 1); else if (c.kind === 'mom') { A.set(c.key, 1); D.mom = 1; } else if (c.kind === 'prime') A.prime(c.key); else if (c.kind === 'rot') { const q = c.g.worldToLocal(h.p.clone()), up = e.button === 2 ? -1 : q.x >= 0 ? 1 : -1; this.turn(c, up); if (c.spring && W[c.key] === c.n - 1) D.spring = 1; } else if (c.kind === 'cont' || c.kind === 'trim') { D.v = W[c.key]; } else if (c.kind === 'yoke') { this.yk = { x: 0, y: 0 }; } else if (c.id === 'charm') A.audio.chime(9, 1);
  }
  turn(c, d) { const A = this.app, v = clamp(A.S.sw[c.key] + d, 0, c.n - 1); if (v !== A.S.sw[c.key]) A.set(c.key, v); else A.audio.click('tick'); }
  // 値の変化量 → レバーの向きを考えて動かす。両手レバーは いっしょに
  slide(c, dv, D) {
    const A = this.app, W = A.S.sw; if (c.kind === 'trim') { const o = D.v; D.v = clamp(D.v - dv * 0.6, -1, 1); if (Math.floor(o * 24) !== Math.floor(D.v * 24)) A.audio.click('tick'); A.set('trim', D.v, 1); return; }
    const s = (c.inv ? -1 : 1) * (c.rev ? -1 : 1) * (c.sens || 1); D.v = clamp(D.v + dv * s); const v = c.notch ? Math.round(D.v * c.notch) / c.notch : D.v, old = W[c.key]; if (c.notch && v !== old) A.audio.click('lever'); else if (!c.notch && Math.floor(old * 14) !== Math.floor(v * 14)) A.audio.click('tick'); if ((v === 0 || v === 1) && old !== v && !c.notch) A.audio.click('btn', v); const m = c.key.match(/^(thr|mix|prop)([12])$/); if (m && !D.alt) { const o = m[1] + (m[2] === '1' ? 2 : 1); if (A.cockpit.ctrl[o] && Math.abs(W[o] - old) < 0.09) A.set(o, v, 1); } A.set(c.key, v, 1);
  }
  move(e) {
    if (e.pointerType === 'mouse') this.ptr = { x: e.clientX, y: e.clientY, in: e.target.closest?.('#view') || this.drag }; const D = this.drag, A = this.app; if (!D || e.pointerId !== D.id) return; const dx = e.clientX - D.x, dy = e.clientY - D.y; D.x = e.clientX; D.y = e.clientY; D.mv += Math.abs(dx) + Math.abs(dy);
    if (D.look) { if (A.mode === 'menu') { A.hangar.yaw -= dx * 0.006; A.hangar.pitch = clamp(A.hangar.pitch + dy * 0.004, 0.02, 0.9); A.hangar.hands = 3; return; } if (A.view === 0) { const L = A.look, s = 0.0031 * L.fov / 62; L.ty = clamp(L.ty + dx * s, -2.7, 2.7); L.tp = clamp(L.tp + dy * s, -1.35, 1.3); } else { A.orb.y -= dx * 0.006; A.orb.p = clamp(A.orb.p + dy * 0.005, -0.5, 1.45); } return; }
    const c = D.c; if (!c) return; if (c.kind === 'cont' || c.kind === 'trim') { if (D.mv > 3) this.slide(c, (-dy + (c.push || c.notch ? 0 : dx * 0.5)) / 170, D); } else if (c.kind === 'yoke') { this.yk = { x: (e.clientX - D.x0) / 170, y: (e.clientY - D.y0) / 170 }; }
  }
  up(e) {
    const D = this.drag, A = this.app; if (!D || e.pointerId !== D.id) return; this.drag = null; $('#view').classList.remove('grab'); if (A.hangar) A.hangar.drag = false; if (this.touch) $('#tip').classList.remove('on'); const c = D.c; if (!c || !A.S) return;
    if (D.mom) A.set(c.key, 0); if (D.spring && A.S.sw[c.key] === c.n - 1) A.set(c.key, c.n - 2); if (c.kind === 'yoke') { this.yk = null; if (D.mv < 5) A.act('yoke'); } if (c.kind === 'cont' && D.mv <= 3) { const W = A.S.sw, v = W[c.key]; if (c.notch) A.set(c.key, v >= 1 ? 0 : v + 1 / c.notch); else if (!/^(thr|freq|vol|baro|plight)/.test(c.key)) { const n = v > 0.5 ? 0 : 1, m = c.key.match(/^(mix|prop)([12])$/); A.set(c.key, n); if (m && !D.alt) A.set(m[1] + (m[2] === '1' ? 2 : 1), n, 1); } else A.audio.click('tick'); }
  }
  endHold() { if (this.drag?.mom) this.app.S && this.app.set(this.drag.c.key, 0); this.drag = null; this.yk = null; }
  wheel(e) {
    const A = this.app, d = clamp(e.deltaY, -60, 60) / 60; if (A.mode === 'menu') { A.hangar.zoom = clamp(A.hangar.zoom + d * 0.08, 0.6, 1.8); return; } if (A.mode !== 'fly') return; const c = A.view === 0 && this.cast(e.clientX, e.clientY)?.c; if (c && (c.kind === 'cont' || c.kind === 'trim' || c.kind === 'rot')) { if (c.kind === 'rot') { if (Math.abs((this.wa = (this.wa || 0) - d)) >= 1) { const t = Math.sign(this.wa); this.wa = 0; if (!(c.spring && t > 0 && A.S.sw[c.key] === c.n - 2)) this.turn(c, t); } } else this.slide(c, -d * (c.notch ? 1 / c.notch : 0.05), { v: A.S.sw[c.key], alt: e.altKey }); return; }
    if (A.view === 0) A.look.tf = clamp(A.look.tf + d * 5, 24, 78); else A.orb.z = clamp(A.orb.z * (1 + d * 0.1), 0.45, 4);
  }

  // ---------- 指での操作 ----------
  touchUI() {
    const s = $('#stick'), kn = $('#knob'), bind = (n, dn, mv, up) => { let id = null; n.addEventListener('pointerdown', (e) => { id = e.pointerId; n.setPointerCapture(id); dn?.(e); mv?.(e); e.preventDefault(); }); n.addEventListener('pointermove', (e) => { if (e.pointerId === id) mv?.(e); }); const u = (e) => { if (e.pointerId === id) { id = null; up?.(); } }; n.addEventListener('pointerup', u); n.addEventListener('pointercancel', u); };
    bind(s, null, (e) => { const r = s.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / (r.width * 0.4), y = (e.clientY - r.top - r.height / 2) / (r.height * 0.4); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } kn.style.transform = `translate(${x * 42}px,${y * 42}px)`; const cv = (v) => Math.sign(v) * v * v * 0.9 + v * 0.1; this.stick = { x: cv(x), y: cv(y) }; }, () => { this.stick = null; kn.style.transform = ''; });
    const sl = $('#thr .slot'); bind(sl, null, (e) => { const A = this.app; if (!A.S) return; const r = sl.getBoundingClientRect(), v = clamp(1 - (e.clientY - r.top - 18) / (r.height - 36)); if (A.spec.glider) A.set('spoil', 1 - v, 1); else for (const n of A.S.sw.thr1 !== undefined ? ['thr1', 'thr2'] : ['thr']) A.set(n, v, 1); this.thumb(); });
    for (const b of document.querySelectorAll('[data-hold]')) bind(b, () => { this.hold[b.dataset.hold] = 1; }, null, () => { this.hold[b.dataset.hold] = 0; });
  }
  thumb() { const A = this.app, W = A.S?.sw; if (this.touch && W) $('#thk').style.bottom = 2 + (A.spec.glider ? 1 - W.spoil : W.thr1 !== undefined ? (W.thr1 + W.thr2) / 2 : W.thr) * 122 + 'px'; }
}
