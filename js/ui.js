// 画面の紙もの:会話の窓・お知らせ・地図・旅の手帖・設定・格納庫のメニュー
import { COURSES } from './courses.js';
import { CRAFTS, LIVERY } from './aircraft.js';
import { TIMES } from './sky.js';
import { save, persist, points, rank, RANKS } from './save.js';
import { PHASES } from './checklist.js';
import { $, clamp } from './util.js';

export const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
const show = (q, v) => $(q).classList.toggle('hidden', !v);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const dirName = (d) => ['北', '北東', '東', '南東', '南', '南西', '西', '北西'][Math.round(d / 45) % 8];
export const hm = (sec) => { const m = Math.floor(sec / 60); return m < 60 ? `${m}分` : `${Math.floor(m / 60)}時間${m % 60}分`; };
export const ms = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

// ---------- 会話の窓 ----------
export const dialog = {
  q: [], cur: null, n: 0, t: 0, onChar: null,
  say(title, text, { life = 11, then } = {}) { this.q.push({ title, text, life, then }); if (this.q.length > 4) this.q.shift(); if (!this.cur) this.next(); },
  next() { this.cur?.then?.(); this.cur = this.q.shift() || null; if (!this.cur) { show('#dialog', false); return; } this.n = this.t = 0; $('#dT').textContent = this.cur.title; $('#dP').textContent = ''; show('#dialog', false); void $('#dialog').offsetWidth; show('#dialog', true); },
  tap() { if (!this.cur) return false; if (this.n < this.cur.text.length) this.n = this.cur.text.length; else { this.next(); return true; } $('#dP').textContent = this.cur.text; return true; },
  clear() { this.q = []; this.cur = null; show('#dialog', false); },
  update(dt) { const c = this.cur; if (!c) return; if (this.n < c.text.length) { const a = Math.floor(this.n); this.n = Math.min(c.text.length, this.n + dt * 34); const b = Math.floor(this.n); if (a !== b) { $('#dP').textContent = c.text.slice(0, b); if (b % 3 === 0) this.onChar?.(); } } else { this.t += dt; if (this.t > c.life) this.next(); } },
};
export function toast(text, sec = 2.8) { const t = el('div', 'toast'); t.textContent = text; $('#toasts').append(t); while ($('#toasts').children.length > 3) $('#toasts').firstChild.remove(); setTimeout(() => { t.style.opacity = 0; setTimeout(() => t.remove(), 500); }, sec * 1000); }
export function big(text, plate) { const b = $('#chainBig'); b.textContent = text; b.className = plate ? 'plate' : ''; b.getAnimations?.().forEach((a) => a.cancel()); b.animate?.([{ opacity: 0, transform: 'translate(-50%,18px) scale(.8)' }, { opacity: 1, transform: 'translate(-50%,0) scale(1.06)', offset: 0.16 }, { opacity: 1, transform: 'translate(-50%,0)', offset: 0.7 }, { opacity: 0, transform: 'translate(-50%,-14px)' }], { duration: 1500, easing: 'ease-out' }); }
export function polaroid(src, cap) { const p = $('#polaroid'), n = p.cloneNode(true); n.querySelector('img').src = src; n.querySelector('span').textContent = cap; n.classList.remove('hidden'); p.replaceWith(n); clearTimeout(polaroid.t); polaroid.t = setTimeout(() => n.classList.add('hidden'), 3600); }

// ---------- 地図 ----------
export class Chart {
  constructor(T, SC, course, craftId) {
    this.SC = SC; this.course = course; const W = 513, b = document.createElement('canvas'); b.width = b.height = W; const g = b.getContext('2d'), im = g.createImageData(W, W), C = T.colors, d = im.data;
    for (let i = 0; i < W * W; i++) { const s = 0.55 + C[i * 4 + 3] / 255 * 0.5; const wat = T.h[i] < 0; for (let q = 0; q < 3; q++) { const v = wat ? [150, 186, 190][q] - Math.min(34, -T.h[i]) * 0.9 : C[i * 4 + q] * s; d[i * 4 + q] = v * 0.72 + [245, 237, 211][q] * 0.28; } d[i * 4 + 3] = 255; }
    g.putImageData(im, 0, 0); this.base = document.createElement('canvas'); this.base.width = this.base.height = 640; const c = this.base.getContext('2d'); c.drawImage(b, 0, 0, 640, 640); this.k = 640 / 16000; const X = (x) => (x + 8000) * this.k;
    c.strokeStyle = 'rgba(58,63,92,.16)'; c.lineWidth = 1; for (let i = 1; i < 8; i++) { c.beginPath(); c.moveTo(i * 80, 0); c.lineTo(i * 80, 640); c.moveTo(0, i * 80); c.lineTo(640, i * 80); c.stroke(); }
    c.strokeStyle = 'rgba(185,79,58,.85)'; c.lineWidth = 2.4; c.setLineDash([7, 6]); c.beginPath(); SC.path.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](X(p.x), X(p.z))); c.closePath(); c.stroke(); c.setLineDash([]);
    c.font = '600 17px "Klee One",sans-serif'; c.textAlign = 'center'; const lab = (s, x, y) => { c.lineWidth = 4; c.strokeStyle = 'rgba(250,244,224,.9)'; c.lineJoin = 'round'; c.strokeText(s, x, y); c.fillStyle = '#3a3f5c'; c.fillText(s, x, y); };
    for (const s of course.strips) { c.save(); c.translate(X(s.x), X(s.z)); c.rotate(s.ang * Math.PI / 180); c.fillStyle = '#3a3f5c'; c.fillRect(-4, -19, 8, 38); c.fillStyle = '#f5edd3'; c.fillRect(-1, -13, 2, 26); c.restore(); lab(s.name, X(s.x), X(s.z) + 38); }
    SC.dk.forEach((s) => { c.strokeStyle = '#2f6f8f'; c.lineWidth = 3; c.beginPath(); c.arc(X(s.x), X(s.z), 7, 0, 7); c.stroke(); if (craftId === 'umineko') lab(s.name, X(s.x), X(s.z) + 26); });
  }
  draw(S, target) {
    const cv = $('#map'), c = cv.getContext('2d'), k = cv.width / 16000, X = (x) => (x + 8000) * k; c.drawImage(this.base, 0, 0, cv.width, cv.height); c.textAlign = 'center'; c.lineJoin = 'round';
    for (const s of this.SC.spots) { const got = save.spots[this.course.id + ':' + s.id]; c.beginPath(); c.arc(X(s.x), X(s.z), 8, 0, 7); c.fillStyle = got ? '#b94f3a' : '#f5edd3'; c.fill(); c.strokeStyle = '#3a3f5c'; c.lineWidth = 1.8; c.stroke(); c.font = '600 13px "Klee One",sans-serif'; c.fillStyle = got ? '#f5edd3' : '#3a3f5c'; c.fillText(got ? '済' : '?', X(s.x), X(s.z) + 4.6); if (got) { c.lineWidth = 3; c.strokeStyle = 'rgba(250,244,224,.85)'; c.strokeText(s.name, X(s.x), X(s.z) - 13); c.fillStyle = '#3a3f5c'; c.fillText(s.name, X(s.x), X(s.z) - 13); } }
    if (target) { c.strokeStyle = '#b94f3a'; c.lineWidth = 2.5; c.beginPath(); c.arc(X(target.x), X(target.z), 17 + Math.sin(performance.now() / 260) * 3, 0, 7); c.stroke(); }
    c.save(); c.translate(clamp(X(S.pos.x), 8, cv.width - 8), clamp(X(S.pos.z), 8, cv.height - 8)); c.rotate(S.heading * Math.PI / 180); c.beginPath(); c.moveTo(0, -14); c.lineTo(9, 10); c.lineTo(0, 5); c.lineTo(-9, 10); c.closePath(); c.fillStyle = '#d5452f'; c.fill(); c.strokeStyle = '#fff8e4'; c.lineWidth = 2; c.stroke(); c.restore();
  }
}

// ---------- 紙の窓 ----------
let onClose = null;
export function sheet(html, { small, close } = {}) { const b = $('#sheetB'); if (typeof html === 'string') b.innerHTML = html; else b.replaceChildren(html); $('#sheet .paper').classList.toggle('sm', !!small); $('#sheet .paper').scrollTop = 0; show('#sheet', true); onClose = close || null; b.querySelector('button')?.focus({ preventScroll: true }); return b; }
export const sheetOpen = () => !$('#sheet').classList.contains('hidden');
export function closeSheet() { if (!sheetOpen()) return; show('#sheet', false); const f = onClose; onClose = null; f?.(); }

export function journal(back) {
  const p = points(), r = rank(), nx = RANKS.find((q) => q[0] > p), box = el('div'); const nSp = Object.keys(save.spots).length;
  box.innerHTML = `<h2>旅の手帖</h2><div class="nums"><div><small>いまの腕前</small><span class="big">${r[1]}</span></div><div><small>空にいた時間</small><span class="big">${hm(save.hours)}</span></div><div><small>飛んだ距離</small><span class="big">${Math.round(save.dist / 1000)}km</span></div><div><small>着陸</small><span class="big">${save.landings}回</span></div><div><small>いちばんやさしい接地</small><span class="big">${save.softest === null ? '—' : save.softest.toFixed(2) + 'm/秒'}</span></div><div><small>鳴らした風鈴</small><span class="big">${save.bells}</span></div></div>
    <p>手帖の点数 ${p}点${nx ? `。あと${nx[0] - p}点で「${nx[1]}」` : ''}。見どころ、写真、手紙、風鈴めぐり、やわらかい着陸で点数がふえ、機体の色が選べるようになります。</p>`;
  for (const c of COURSES) {
    const lap = save.laps[c.id], n = c.spots.filter((s) => save.spots[c.id + ':' + s.id]).length; box.append(el('h3', '', `${c.name} <small>見どころ ${n}/6 ・ 手紙 ${save.letters[c.id] || 0}/3${lap ? ` ・ 風鈴めぐり ${ms(lap.t)}(${CRAFTS.find((q) => q.id === lap.craft)?.name})` : ''}</small>`)); const g = el('div', 'stamps');
    for (const s of c.spots) { const q = save.spots[c.id + ':' + s.id], e = el('div', 'sp' + (q ? ' on' : ''), `<div class="ring">${q ? `<span>${esc(s.name.replace(/[「」]/g, ''))}<br>${q.d}</span>` : '?'}</div>${q ? (q.p ? '写真も撮った' : '写真はまだ') : 'まだ見ぬ場所'}`); if (q) { e.title = s.text; e.style.cursor = 'pointer'; e.onclick = () => dialog.say(s.name, s.text); } g.append(e); } box.append(g);
    for (let i = 0; i < (save.letters[c.id] || 0); i++) { const l = c.letters[i]; box.append(el('div', 'let', `<small>${esc(l.from)} → ${esc(l.to)}</small><br>${esc(l.body).replace(/\n/g, '<br>')}`)); }
  }
  box.append(el('h3', '', `写真帖 <small>${save.photos.length}/24まい</small>`)); const ph = el('div', 'phs'); if (!save.photos.length) ph.append(el('p', '', '飛んでいるときに Z で写真がとれます。')); [...save.photos].reverse().forEach((q) => { const f = el('figure', '', `<img alt="${esc(q.c)}" src="${q.i}"><figcaption><span>${esc(q.c)}<br>${q.d}</span><span><a download="hikouki-${q.t}.jpg" href="${q.i}">保存</a></span></figcaption>`); const x = el('button', '', '捨てる'); x.style.cssText = 'font-size:12px;color:#6b6a72;padding:0 0 0 8px'; x.onclick = () => { save.photos.splice(save.photos.indexOf(q), 1); persist(); f.remove(); }; f.querySelector('figcaption').lastChild.append(x); ph.append(f); }); box.append(ph); sheet(box, { close: back });
}
const K = (s) => s.split(' ').map((q) => `<kbd>${q}</kbd>`).join(' ');
export function help(back) {
  sheet(`<h2>操縦の手引き</h2><p>はじめてなら「ひばり」を選び、<b>手順書</b>(右上の紙)の上から順に、光っているスイッチをさわってください。こまかいスイッチは整備士がすませます(設定の「手順のこまかさ」で、すべて自分でやる「本格」にもできます)。むずかしい所は ${K('I')} で整備士のゲンさんが、離陸したあとは ${K('V')} で相棒が、かわってくれます。</p>
  <h3>スイッチとレバー</h3><table><tr><th>スイッチ・ボタン</th><td>クリック。始動ボタンなどは、押しているあいだだけ働きます</td></tr><tr><th>まわすつまみ</th><td>右半分をクリックで右へ、左半分で左へ。ホイールでも回ります</td></tr><tr><th>レバー・ノブ</th><td>つかんで上下に動かす。クリックだけで、はしからはしへ。2本ならんだレバーはいっしょに動き、${K('Alt')} を押しながらだと片方だけ</td></tr><tr><th>操縦桿</th><td>つかんで動かすと操縦。クリックでしまう(${K('U')})</td></tr><tr><th>まわりを見る</th><td>何もない所をつかんで動かす。${K('1 2 3 4 5')} で 前・計器・左・右・手もと。ホイールで近づく</td></tr></table>
  <h3>キーボード</h3><table><tr><th>${K('↑ ↓ ← →')}</th><td>操縦桿(${K('W A S D')} でも)。↓ で引く=機首が上がる(設定で逆にできます)</td></tr><tr><th>${K('Q E')}</th><td>ペダル。地上で向きをかえる、機体のすべりを直す</td></tr><tr><th>${K('R F')}</th><td>出力を 上げる・下げる(グライダーは エアブレーキを しまう・出す)</td></tr><tr><th>${K('T G')}</th><td>フラップを 下げる・上げる</td></tr><tr><th>${K('Y H')}</th><td>トリム 機首上げ・機首下げ</td></tr><tr><th>${K('L')} ${K('B')}</th><td>着陸脚 / ブレーキ。${K('Space')} は押しているあいだブレーキ</td></tr><tr><th>${K('P')}</th><td>自動操縦(いまの向きと高さを保つ。ある機体だけ)</td></tr><tr><th>${K('M N')}</th><td>ラジオ 電源 / 次の放送局</td></tr><tr><th>${K('Z X C')}</th><td>写真 / 地図 / 視点</td></tr><tr><th>${K('K J O')}</th><td>手順書をたたむ / 手帖 / 音を消す</td></tr><tr><th>${K('Esc')}</th><td>ひとやすみ</td></tr><tr><th>気球</th><td>${K('Space')} バーナー、${K('F')} 熱をぬく、${K('Q E')} かごを回す</td></tr></table>
  <h3>コントローラー(PS4・PS5 など)</h3><table><tr><th>右スティック</th><td>あたりを見まわす。どの視点でも、格納庫でも使えます。${K('R3')}(押しこむ)で正面へもどる</td></tr><tr><th>左スティック</th><td>操縦桿</td></tr><tr><th>${K('R2 L2')}</th><td>出力を 上げる・下げる(気球は バーナー・熱をぬく)</td></tr><tr><th>${K('L1 R1')}</th><td>ペダル</td></tr><tr><th>${K('✕')}</th><td>右スティックでスイッチを画面のまん中の丸に入れて ✕ で、そのスイッチをさわる。ふだんはブレーキ、会話のつづき</td></tr><tr><th>${K('○ △ □')}</th><td>着陸脚 / 視点 / 写真</td></tr><tr><th>十字キー</th><td>上下でフラップ、左で手順書、右で相棒にまかせる</td></tr><tr><th>${K('L3')}</th><td>整備士にまかせる</td></tr><tr><th>${K('SHARE OPTIONS')}</th><td>地図 / ひとやすみ</td></tr></table>
  <h3>覚えておくと楽しいこと</h3><p><b>失速</b>:速度がおちすぎると、つばさが空気をつかめなくなります。桿を前にゆるめて、速度をもどします。<br><b>気化器の氷</b>:しめった空の中で出力をしぼると、エンジンの喉に氷がつきます。音がにごったら「気化器温」を引きます。<br><b>混合気</b>:高い所は空気がうすいので、燃料も少しうすくすると元気がもどります。<br><b>上昇気流</b>:光る綿毛が立ちのぼる所。グライダーはここで高さをかせぎます。<br><b>気球</b>:高さによって風の向きがちがいます。上がったり下がったりして、行きたい方の風をさがします。<br><b>ぶつけたら</b>:すぐには終わりません。つばさの先が折れたら、反対へ桿を当ててささえます。静かに止まれば、ゲンさんがその場で直してくれます。<br><b>風鈴</b>:続けて鳴らすと、音が階段をのぼっていきます。</p>`, { close: back });
}
export function settings(app, back) {
  const box = el('div', '', '<h2>設定</h2>'), S = save.set; const row = (t, sub, opts, key, f) => { const r = el('div', 'row', `<div>${t}<small>${sub}</small></div>`), g = el('div', 'seg'); opts.forEach((o, i) => { const b = el('button', S[key] === i ? 'sel' : '', o); b.onclick = () => { S[key] = i; persist(); [...g.children].forEach((q, j) => q.classList.toggle('sel', j === i)); f?.(i); app.audio.ui(1 + i * 0.12); }; g.append(b); }); r.append(g); box.append(r); };
  row('操縦のたすけ', '「やさしい」は、すべりや傾きを自動で直します', ['本物', 'やさしい'], 'easy', (v) => { if (app.S) app.S.easy = !!v; });
  row('手順のこまかさ', '「ふつう」は見せ場だけ自分の手で。「本格」はすべてのスイッチを順番どおりに', ['おまかせ', 'ふつう', '本格'], 'steps', () => { if (app.mode === 'fly') app.setPhase(app.phase); });
  row('↓キー・Sキーは', '本物の飛行機は、手前に引くと機首が上がります', ['機首を下げる', '引く(機首を上げる)'], 'realPitch');
  row('かじの効き', 'キーを押したときの動きの大きさ', ['おだやか', 'ふつう', 'するどい'], 'sens');
  row('画面のきれいさ', 'カクカクするときは「軽い」へ', ['軽い', 'ふつう', 'きれい'], 'quality', (v) => { app.auto = false; app.R.sc = 1; app.tstop = app.ms0 = 0; app.tmax = undefined; app.R.setQuality(v); if (app.SC) app.SC.opt.quality = v; app.resize(); });
  row('エンジンの煙', '排気管から出る煙の濃さ', ['ひかえめ', 'ふつう', 'もくもく'], 'smoke');
  row('音', '', ['消す', '出す'], 'sound', (v) => app.audio.setOn(!!v));
  row('エンジンの音', 'えらぶと、ためしにひと吹かしします', ['小さめ', 'ふつう', '大きめ'], 'engv', (v) => { app.audio.lv = ENGV[v]; if (app.mode === 'menu') app.hangar.rev(); });
  const d = el('div', 'row', '<div>記録を消す<small>手帖・写真・記録をすべて消して、はじめから</small></div>'), b = el('button', '', '消す'); b.style.cssText = 'background:#e9dfbf;border-radius:10px;padding:6px 16px'; b.onclick = () => { if (b.dataset.s) { localStorage.clear(); save.photos = []; location.reload(); } else { b.dataset.s = 1; b.textContent = 'ほんとうに消す'; } }; d.append(b); box.append(d); sheet(box, { close: back });
}

// ---------- 手順書 ----------
export const ENGV = [0.5, 1, 1.45];
export const clip = {
  build(phase, steps, onPick) { this.steps = steps; $('#clipT').textContent = PHASES[phase]; const L = $('#clipL'); L.replaceChildren(...steps.map((s, i) => { const li = el('li', '', `${esc(s.t)}${s.s ? `<small>${esc(s.s)}</small>` : ''}`); li.onclick = () => onPick(i); return li; })); this.mark([], 0); },
  // slow:整備士の仕事に時間がかかっているときだけ、その行も見せる
  mark(done, cur, slow) { const L = $('#clipL').children, V = this.steps.map((s, i) => i).filter((i) => !this.steps[i].auto || (slow && i === cur)); let c = V.findIndex((i) => i >= cur); if (c < 0) c = V.length; for (let i = 0; i < L.length; i++) { const n = V.indexOf(i); L[i].className = (done[i] ? 'ok' : n === c ? 'now' : '') + (this.steps[i].auto ? ' gen' : '') + (n < 0 || n > c + 3 || (done[i] && n < c - 2) ? ' hidden' : ''); } },
  shut(v) { $('#clip').classList.toggle('shut', v); }, get isShut() { return $('#clip').classList.contains('shut'); },
};

// ---------- 格納庫のメニュー ----------
const MODES = [['冷えた機体から', 'スイッチをひとつずつ。いちばんのおすすめ'], ['エンジン始動ずみ', '滑走路のはしで、準備はできている'], ['空のうえから', 'もう飛んでいる。のんびり散歩']];
export function menu(app) {
  const L = save.last, C = $('#crafts'), P = $('#paint'), Q = $('#courses'), T = $('#times'), M = $('#modes'); const bars = (n) => '●'.repeat(n) + '○'.repeat(5 - n);
  const refresh = (what) => {
    const sp = CRAFTS.find((c) => c.id === L.craft), pt = points(); [...C.children].forEach((b) => b.classList.toggle('sel', b.dataset.id === L.craft)); [...Q.children].forEach((b) => b.classList.toggle('sel', b.dataset.id === L.course)); [...T.children].forEach((b) => b.classList.toggle('sel', b.dataset.id === L.time)); [...M.children].forEach((b, i) => b.classList.toggle('sel', i === L.mode));
    $('#mT').textContent = `${sp.name} — ${sp.kind}`; $('#plate').innerHTML = `<small>えらんでいる機体</small><b>${sp.name}</b><i>${sp.kind}</i>`; $('#goT').textContent = `「${sp.name}」で出発`; $('#mP').textContent = sp.desc; $('#mS').innerHTML = `<span>${sp.len}</span><span>むずかしさ <b>${bars(sp.hard)}</b></span><span>巡航 <b>${sp.balloon ? '風まかせ' : Math.round(sp.cruise * 3.6) + 'km/h'}</b></span>`;
    if (what !== 'world') { P.replaceChildren(...LIVERY.map((l) => { const c = l.c || sp.col, b = el('button', ((save.paint[sp.id] || 'std') === l.id ? 'sel' : '') + (pt < l.need ? ' lock' : '')); b.style.background = `linear-gradient(135deg,${c[0]} 50%,${c[1]} 50%)`; b.title = b.ariaLabel = pt < l.need ? `${l.name}(手帖の点数 ${l.need}点で使える。いま${pt}点)` : l.name; b.onclick = () => { if (pt < l.need) { app.audio.ui(0.7); $('#mP').textContent = `この色「${l.name}」は、旅の手帖が ${l.need}点になると使えます。いまは ${pt}点。`; return; } save.paint[sp.id] = l.id; persist(); app.audio.ui(1.2); app.hangar.setCraft(sp.id, l.id); refresh(); }; return b; })); }
  };
  // 機体をえらぶ:先に画面の文字を変え、つぎのコマで模型を入れかえる(返事を速くする)
  const pick = (id) => { L.craft = id; persist(); refresh(); const pl = $('#plate'); pl.classList.remove('in'); void pl.offsetWidth; pl.classList.add('in'); C.querySelector('.sel')?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }); app.audio.pick(CRAFTS.findIndex((c) => c.id === id)); clearTimeout(app.pickT); app.pickT = setTimeout(() => { if (app.mode === 'menu' && L.craft === id) { app.hangar.setCraft(id, save.paint[id] || 'std', true); app.audio.setCraft(app.hangar.spec); if (app.hangar.spec.balloon) app.audio.whoosh(); } }, 40); };
  if (!C.children.length) {
    for (const c of CRAFTS) { const b = el('button', 'cr', `<img alt="" src="img/craft_${c.id}.png"><span><b>${c.name}</b><small>${c.kind}</small></span><em>✓</em>`); b.dataset.id = c.id; b.title = c.len; b.onclick = () => pick(c.id); C.append(b); }
    for (const c of COURSES) { const b = el('button', 'co', `<img alt="" src="img/${c.id}.jpg"><span><b>${c.name}</b><small></small></span>`); b.dataset.id = c.id; b.title = c.desc; b.onclick = () => { L.course = c.id; L.time = c.time; persist(); app.audio.ui(1.1); app.hangar.setCourse(c, L.time); refresh('world'); $('#mT').textContent = c.name; $('#mP').textContent = c.desc; }; Q.append(b); }
    for (const [id, t] of Object.entries(TIMES)) { const b = el('button', '', t.name); b.dataset.id = id; b.onclick = () => { L.time = id; persist(); app.audio.ui(1.2); app.hangar.setCourse(COURSES.find((c) => c.id === L.course), id); refresh('world'); }; T.append(b); }
    MODES.forEach(([t, s], i) => { const b = el('button', '', `${t}<small>${s}</small>`); b.onclick = () => { L.mode = i; persist(); app.audio.ui(1.05); refresh('world'); }; M.append(b); });
    requestAnimationFrame(() => { const q = C.querySelector('.sel'); if (q) { C.scrollLeft = q.offsetLeft - (C.clientWidth - q.offsetWidth) / 2; C.scrollTop = q.offsetTop - (C.clientHeight - q.offsetHeight) / 2; } }); // 開いた時も、えらんだ札が見えるように
    $('#go').onclick = () => app.start(); app.pickCraft = (id) => { if (id !== L.craft) pick(id); }; const step = (d) => { const i = CRAFTS.findIndex((c) => c.id === L.craft); pick(CRAFTS[(i + d + CRAFTS.length) % CRAFTS.length].id); }; app.menuStep = step; 
    $('#menu').addEventListener('click', (e) => { const m = e.target.closest('[data-m]')?.dataset.m; if (m === 'prev') step(-1); if (m === 'next') step(1); if (m === 'journal') journal(); if (m === 'help') help(); if (m === 'set') settings(app); });
  }
  [...Q.children].forEach((b, i) => { const c = COURSES[i]; b.querySelector('small').textContent = `見どころ ${c.spots.filter((s) => save.spots[c.id + ':' + s.id]).length}/6 ・ 手紙 ${save.letters[c.id] || 0}/3`; }); refresh();
}
export { show, dirName, esc };
