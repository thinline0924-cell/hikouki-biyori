// 手順書:機体ごとの「始動・離陸・巡航・着陸・とめ方」
// 1手順 = { t:文, s:補足, key:光らせるスイッチ, ok:(S)=>できたか, act:(H,経過秒)=>整備士がかわりにやること }
// H.set(名前,値) … スイッチを動かす / H.hold(名前,押す?) … 押しつづける / H.prime(名前) … プライマーをひと押し
const step = (t, s, key, ok, act) => ({ t, s, key, ok, act });
const on = (key, t, s, v = 1) => step(t, s, key, (S) => S.sw[key] === v, (H) => H.set(key, v));
const kmh = (v) => Math.round(v * 3.6 / 5) * 5;
const run = (S, i) => !!S.en[i]?.run;

const START = {
  hibari: () => [
    on('brake', '駐機ブレーキを かける', '計器盤の右はし'),
    on('fuel', '燃料コックを「両方」へ', '足もとの赤いつまみ', 3),
    on('bat', '主電源を 入れる', '赤いスイッチ。計器が目をさます'),
    on('bcn', '点滅灯を つける', 'まわりの人への合図'),
    step('混合気を いっぱいに押す', '赤いノブ。燃料が濃くなる', 'mix', (S) => S.sw.mix > 0.9, (H) => H.set('mix', 1)),
    step('プライマーを 2〜3回', '冷えたエンジンに、燃料をひと吹き', 'prime', (S) => S.en[0].prim > 0.7 || run(S, 0), (H) => H.prime('prime')),
    step('スロットルを ほんの少し押す', '1〜2センチだけ', 'thr', (S) => (S.sw.thr > 0.04 && S.sw.thr < 0.4) || run(S, 0), (H) => H.set('thr', 0.12)),
    step('マグネトーを「始」で 押さえる', 'かかったら手をはなす(「両」へもどる)', 'mag', (S) => run(S, 0) && S.sw.mag === 3, (H, t, S) => { if (S.en[0].prim < 0.62 && !run(S, 0)) H.prime('prime'); H.set('mag', run(S, 0) ? 3 : 4); }),
    on('alt', '発電機を 入れる', '電流計の針が、右へふれる'),
    step('油圧が 緑に入るのを待つ', 'エンジンの血のめぐり', null, (S) => S.en[0].oilP > 2.4),
  ],
  tonbo: () => [
    on('brake', '駐機ブレーキを かける', ''),
    on('fuel', '燃料コックを「両」へ', '右のわき', 3),
    step('混合を いっぱい前へ', '左の赤いレバー', 'mix', (S) => S.sw.mix > 0.9, (H) => H.set('mix', 1)),
    step('カウルを ひらく', '引くとひらく。星型は熱がこもりやすい', 'cowl', (S) => S.sw.cowl > 0.7, (H) => H.set('cowl', 1)),
    step('プライマーを 2〜3回', '', 'prime', (S) => S.en[0].prim > 0.7 || run(S, 0), (H) => H.prime('prime')),
    step('出力を ほんの少し前へ', '', 'thr', (S) => (S.sw.thr > 0.04 && S.sw.thr < 0.4) || run(S, 0), (H) => H.set('thr', 0.14)),
    on('mag', 'マグネトーを「両」へ', '', 3),
    step('はずみ車を 押しつづける', '「ヒューン」と高く鳴るまで', 'iner', (S) => S.en[0].fly > 0.9 || run(S, 0), (H, t, S) => H.hold('iner', S.en[0].fly < 0.95)),
    step('「接続」を 押しつづける', '勢いをエンジンへ。かかるまで', 'eng', (S) => run(S, 0), (H, t, S) => { if (S.en[0].prim < 0.62) H.prime('prime'); if (S.en[0].fly < 0.12) { H.hold('eng', false); H.hold('iner', true); } else if (S.en[0].fly > 0.9 || !S.sw.iner) { H.hold('iner', false); H.hold('eng', true); } }),
    step('油圧が 緑に入るのを待つ', '', null, (S) => S.en[0].oilP > 1.8),
  ],
  umineko: () => [
    on('bat', '主電源を 入れる', '赤いスイッチ'), on('bcn', '点滅灯を つける', ''),
    on('fuel', '燃料コックを「両」へ', '中央の台の右', 3), on('pump', '燃料ポンプを 入れる', '「ブーン」と鳴る。燃圧の針が立つ'),
    step('混合を いっぱい前へ', '赤いレバー', 'mix', (S) => S.sw.mix > 0.9, (H) => H.set('mix', 1)),
    step('ピッチを いっぱい前へ', '青いレバー。羽根を浅く', 'prop', (S) => S.sw.prop > 0.9, (H) => H.set('prop', 1)),
    step('プライマーを 2〜3回', '', 'prime', (S) => S.en[0].prim > 0.7 || run(S, 0), (H) => H.prime('prime')),
    step('出力を ほんの少し前へ', '', 'thr', (S) => (S.sw.thr > 0.04 && S.sw.thr < 0.4) || run(S, 0), (H) => H.set('thr', 0.13)),
    on('mag', 'マグネトーを「両」へ', '', 3),
    step('始動ボタンを 押しつづける', 'かかるまで', 'start', (S) => run(S, 0), (H, t, S) => { if (S.en[0].prim < 0.62) H.prime('prime'); H.hold('start', true); }),
    on('alt', '発電機を 入れる', ''), step('油圧が 緑に入るのを待つ', '', null, (S) => S.en[0].oilP > 2),
  ],
  hakucho: () => [
    on('brake', '駐機ブレーキを かける', ''), on('bat', '主電源を 入れる', ''), on('bcn', '点滅灯を つける', ''),
    on('fuel', '燃料コックを「両」へ', '中央の台の右', 3), on('pump', '燃料ポンプを 入れる', ''),
    step('混合の2本を いっぱい前へ', '赤いレバー', 'mix1', (S) => S.sw.mix1 > 0.9 && S.sw.mix2 > 0.9, (H) => { H.set('mix1', 1); H.set('mix2', 1); }),
    step('ピッチの2本を いっぱい前へ', '黒いレバー', 'prop1', (S) => S.sw.prop1 > 0.9 && S.sw.prop2 > 0.9, (H) => { H.set('prop1', 1); H.set('prop2', 1); }),
    step('出力の2本を ほんの少し前へ', '白いレバー', 'thr1', (S) => (S.sw.thr1 > 0.04 && S.sw.thr2 > 0.04) || (run(S, 0) && run(S, 1)), (H) => { H.set('thr1', 0.13); H.set('thr2', 0.13); }),
    ...[1, 2].flatMap((n) => { const L = n === 1 ? '左' : '右', i = n - 1; return [
      step(`${L}のプライマーを 2〜3回`, '頭の上の盤', 'prime' + n, (S) => S.en[i].prim > 0.7 || run(S, i), (H) => H.prime('prime' + n)),
      on('mag' + n, `${L}のマグネトーを「両」へ`, '頭の上の盤', 3),
      step(`${L}の始動ボタンを 押しつづける`, 'かかるまで', 'start' + n, (S) => run(S, i), (H, t, S) => { if (S.en[i].prim < 0.62) H.prime('prime' + n); H.hold('start' + n, true); }),
    ]; }),
    on('alt', '発電機を 入れる', ''), step('油圧が 緑に入るのを待つ', '', null, (S) => S.en.every((e) => e.oilP > 2)),
  ],
  tsubame: () => [
    on('brake', '駐機ブレーキを かける', '右わきの盤'), on('bat', '主電源を 入れる', ''), on('bcn', '点滅灯を つける', ''),
    on('fuel', '燃料元弁を ひらく', '右わきの盤'), on('pump', '燃料ポンプを 入れる', ''), on('ign', '点火器を 入れる', 'カチカチと火花がとぶ'),
    ...[1, 2].flatMap((n) => { const L = n === 1 ? '左' : '右', i = n - 1; return [
      step(`${L}の始動スイッチを 入れる`, '風車がまわりはじめる', 'start' + n, (S) => S.sw['start' + n] || S.en[i].lit, (H) => H.set('start' + n, 1)),
      step(`N1が 15%をこえたら ${L}の燃料を ひらく`, '早すぎると、熱くなりすぎる', 'cut' + n, (S) => S.en[i].lit, (H, t, S) => { if (S.en[i].n1 > 0.155) H.set('cut' + n, 1); }),
      step(`${L}の回転が 50%まで 上がるのを待つ`, '', null, (S) => S.en[i].n1 > 0.48),
    ]; }),
    on('alt', '発電機を 入れる', ''), on('ign', '点火器を 切る', 'もう自分で燃えている', 0),
  ],
  kamome: () => [
    on('bat', '電池を 入れる', '姿勢儀と上昇気流計が動きだす'), on('canopy', '小窓を とじる', '', 0),
    step('エアブレーキを しまう', '左の青いレバーを前へ', 'spoil', (S) => S.sw.spoil < 0.05, (H) => H.set('spoil', 0)),
    on('hook', '曳航索を かける', '黄色いノブを引く'),
  ],
  tanpopo: () => [
    on('brake', '係留索が かかっているか 見る', ''), on('tk', 'ガスを「一番」へ', ''), on('pilot', '種火の栓を ひらく', 'シューと音がする'),
    step('点火ボタンを 押す', '青い種火がともる', 'ign', (S) => S.pilotLit, (H, t) => H.hold('ign', t < 0.7)),
    step('バーナーで 球皮を あたためる', '95℃まで。頭の上の赤いとって(スペースキー)', 'b1', (S) => S.envT > 95, (H, t, S) => { H.hold('b1', S.envT < 96); H.hold('b2', S.envT < 88); }),
  ],
};

const TAKEOFF = (sp) => {
  const thr = sp.eng?.n > 1 ? 'thr1' : 'thr', full = (S) => (sp.eng.n > 1 ? Math.min(S.sw.thr1, S.sw.thr2) : S.sw.thr) > 0.92, air = (S) => S.airT > 2.5, V = kmh(sp.vs * (sp.eng?.jet ? 1.2 : 1.12));
  if (sp.balloon) return [
    step('係留索を はずす', '', 'brake', (S) => !S.sw.brake, (H) => H.set('brake', 0)),
    step('バーナーを ひと吹き', '返事は10秒おくれてくる。あわてない', 'b1', air),
    step('100mまで 上がる', '高さをかえると、風の向きがかわる', null, (S) => S.agl > 90),
  ];
  if (sp.glider) return [
    step('駐機ブレーキを はずす', '「車輪止め」', 'brake', (S) => !S.sw.brake, (H) => H.set('brake', 0)),
    step('「出発の合図」を 押す', 'ウインチが、いっきに引っぱる', 'ready', (S) => S.winch > 0 || air(S)),
    step(`${V}km/hで 桿をそっと引く`, '凧のように、ぐんぐん上がる', 'yoke', (S) => S.agl > 60),
    step('索が はずれるまで 上がりつづける', '頂上で「カチン」と自動ではずれる', 'hook', (S) => !S.sw.hook && S.airT > 3),
  ];
  const a = [];
  if (sp.eng.carb) a.push(step('気化器温を 切る', '', 'cheat', (S) => S.sw.cheat < 0.3, (H) => H.set('cheat', 0)));
  if (sp.water) a.push(step('水かじを 上げる', 'まっすぐ走るときは、じゃまになる', 'wrud', (S) => !S.sw.wrud, (H) => H.set('wrud', 0)));
  if (sp.clf) a.push(step(`フラップを ${sp.water ? '½' : '¼'}へ`, '', 'flap', (S) => S.sw.flap > 0.2 && S.sw.flap < 0.7, (H) => H.set('flap', sp.water ? 0.5 : 0.25)));
  if (!sp.water) a.push(step('駐機ブレーキを はずす', '', 'brake', (S) => !S.sw.brake, (H) => H.set('brake', 0)));
  a.push(step('出力を ゆっくり 全開へ', 'Rキーを押しつづけてもよい', thr, (S) => full(S) || air(S)));
  a.push(step(sp.water ? `まっすぐ走り、${V}km/hで 桿を引く` : `ペダルで まっすぐ。${V}km/hで 桿を引く`, 'Q・E がペダル、↓ で引く', 'yoke', air));
  if (sp.retract) a.push(step('着陸脚を 上げる', '三つの緑が消えるまで', 'gear', (S) => S.gear < 0.05, (H, t, S) => { if (S.agl > 15) H.set('gear', 0); }));
  a.push(step('まっすぐ 高さ120mまで', '機首を上げすぎないように', null, (S) => S.agl > 110));
  return a;
};
const CRUISE = (sp) => {
  if (sp.balloon) return [step('音楽でもかけて、景色を見よう', '頭上の綱を引くと、熱がぬけて下がる', 'rad', (S) => S.airT > 60)];
  if (sp.glider) return [step('上昇気流を さがす', '光る綿毛の柱が目じるし。計器が「ピピピ」と鳴ったら…', null, (S) => S.netto > 1.2), step('その場で くるくる 回る', '針が緑にいるあいだ、上がりつづける', null, (S) => S.agl > 420)];
  const n = sp.eng.n > 1, t = n ? 'thr1' : 'thr', a = []; const setT = (H, k, v) => (n ? (H.set(k + '1', v), H.set(k + '2', v)) : H.set(k, v)), get = (S, k) => (n ? (S.sw[k + '1'] + S.sw[k + '2']) / 2 : S.sw[k]);
  if (sp.clf) a.push(step('フラップを 上げる', '', 'flap', (S) => S.sw.flap < 0.05, (H) => H.set('flap', 0)));
  a.push(step('出力を 7割に おとす', 'エンジンも、耳も、ひと息', t, (S) => get(S, 'thr') < 0.82, (H) => setT(H, 'thr', 0.7)));
  if (sp.eng.cs) a.push(step('ピッチを 少し手前へ', '回転がおちて、静かになる', n ? 'prop1' : 'prop', (S) => get(S, 'prop') < 0.8, (H) => setT(H, 'prop', 0.6)));
  if (sp.eng.radial) a.push(step('カウルを 半分とじる', '冷やしすぎないように', 'cowl', (S) => S.sw.cowl < 0.7, (H) => H.set('cowl', 0.4)));
  a.push(step('トリムで 手をはなせるように', '機首が上がるなら下げ、下がるなら上げ(Y・H)', 'trim', (S) => S.copilot || Math.abs(S.vs) < 1.2 && Math.abs(S.in.el) < 0.05 && S.airT > 20, (H, d, S) => H.set('trim', Math.max(-1, Math.min(1, S.sw.trim - S.vs * 0.012)))));
  return a;
};
const LAND = (sp) => {
  if (sp.balloon) return [step('広くて平らな所を えらぶ', '低いほど風は弱い', null, (S) => S.agl < 120), step('毎秒1m くらいで おりる', '地面が近づいたら、ちょん、と吹いて受けとめる', 'b1', (S) => S.onG && S.airT > 0), step('排気弁を 引いて しぼませる', '', 'vent', (S) => S.stopT > 1 || !S.flew)];
  const V = kmh(sp.vs * 1.35), n = sp.eng?.n > 1, a = [];
  if (sp.glider) return [step('滑走路の横を 高さ200mで', '', null, (S) => S.agl < 240), step(`${V}km/hで 進入、エアブレーキ`, 'F で出す、R でしまう', 'spoil', (S) => S.sw.spoil > 0.3 || S.onG), step('5mで 桿をそっと引いて 接地', '', 'yoke', (S) => S.onG), step('ブレーキ(B)で 止まる', '', 'brake', (S) => S.stopT > 0.5 || !S.flew)];
  a.push(step('滑走路の まっすぐ手前へ まわりこむ', '3kmくらい手前から。地図は X', null, (S) => S.agl < 260));
  if (sp.eng.carb) a.push(step('気化器温を 引く', 'しぼると氷がつきやすい', 'cheat', (S) => S.sw.cheat > 0.5 || S.onG, (H) => H.set('cheat', 1)));
  a.push(step(`出力をしぼって ${kmh(sp.vs * 1.7)}km/hへ`, '', n ? 'thr1' : 'thr', (S) => S.ias < sp.vs * 1.8 || S.onG));
  if (sp.retract) a.push(step('着陸脚を 下げる', '三つの緑をたしかめる', 'gear', (S) => S.gear > 0.98, (H) => H.set('gear', 1)));
  if (sp.clf) a.push(step('フラップを 全開へ', '', 'flap', (S) => S.sw.flap > 0.7 || S.onG, (H) => H.set('flap', 1)));
  if (sp.eng.cs) a.push(step('ピッチを いっぱい前へ', 'やりなおしに備えて', n ? 'prop1' : 'prop', (S) => (n ? S.sw.prop1 : S.sw.prop) > 0.9 || S.onG, (H) => { for (const k of n ? ['prop1', 'prop2'] : ['prop']) H.set(k, 1); }));
  a.push(step(`${V}km/hを 保って おりる`, '横の灯りが 赤2つ・白2つなら ぴったり', null, (S) => S.agl < 8 || S.onG));
  a.push(step('出力を 切り、そっと桿を引いて 接地', sp.water ? '水面はやわらかく見えて、かたい' : '遠くを見るのがこつ', 'yoke', (S) => S.onG));
  a.push(step(sp.water ? 'そのまま 止まるのを待つ' : 'ブレーキ(B)で 止まる', '', sp.water ? null : 'brake', (S) => S.stopT > 0.5 || !S.flew));
  return a;
};
const STOP = (sp) => {
  if (sp.balloon) return [step('ガスを「切」へ', '', 'tk', (S) => !S.sw.tk, (H) => H.set('tk', 0)), step('種火の栓を とじる', '', 'pilot', (S) => !S.sw.pilot, (H) => H.set('pilot', 0))];
  if (sp.glider) return [step('車輪止めを かける', '', 'brake', (S) => S.sw.brake, (H) => H.set('brake', 1)), step('電池を 切る', '', 'bat', (S) => !S.sw.bat, (H) => H.set('bat', 0))];
  const n = sp.eng.n > 1, a = []; if (!sp.water) a.push(step('駐機ブレーキを かける', '', 'brake', (S) => S.sw.brake, (H) => H.set('brake', 1)));
  a.push(step('出力を しぼりきる', '', n ? 'thr1' : 'thr', (S) => (n ? Math.max(S.sw.thr1, S.sw.thr2) : S.sw.thr) < 0.05, (H) => { for (const k of n ? ['thr1', 'thr2'] : ['thr']) H.set(k, 0); }));
  if (sp.eng.jet) a.push(step('左右の燃料を とじる', '長い息をはいて、眠りにつく', 'cut1', (S) => !S.sw.cut1 && !S.sw.cut2, (H) => { H.set('cut1', 0); H.set('cut2', 0); }));
  else { a.push(step('混合気を 切る', '燃料を使いきって、止まる', n ? 'mix1' : 'mix', (S) => S.en.every((e) => !e.run), (H) => { for (const k of n ? ['mix1', 'mix2'] : ['mix']) H.set(k, 0); })); a.push(step('マグネトーを「切」へ', '', n ? 'mag1' : 'mag', (S) => (n ? !S.sw.mag1 && !S.sw.mag2 : !S.sw.mag), (H) => { for (const k of n ? ['mag1', 'mag2'] : ['mag']) H.set(k, 0); })); }
  if (!sp.noElec) a.push(step('発電機と 主電源を 切る', '風の音だけが のこる', 'bat', (S) => !S.sw.bat, (H) => { H.set('alt', 0); H.set('bat', 0); }));
  return a;
};
export const PHASES = { start: '始動の手順', takeoff: '離陸の手順', cruise: '巡航の手順', land: '着陸の手順', stop: 'とめ方の手順' };
// 手順のこまかさ(設定)0:おまかせ 1:ふつう 2:本格。下の表は「自分の手でやる」スイッチ。のこりは整備士がすばやくすませる(auto)
const KEEP = {
  start: { hibari: ['bat', 'fuel', 'mag'], tonbo: ['fuel', 'mag', 'iner', 'eng'], kamome: ['bat', 'hook'], umineko: ['bat', 'fuel', 'start'], hakucho: ['bat', 'fuel', 'start1', 'start2'], tsubame: ['bat', 'start1', 'start2'], tanpopo: ['pilot', 'ign', 'b1'] },
  takeoff: ['brake', 'gear'], cruise: ['thr', 'thr1'], land: ['gear', 'flap'], stop: ['brake', 'mix', 'mix1', 'cut1', 'tk', 'pilot'],
};
export const listFor = (sp, phase, lv = 2) => {
  const L = ({ start: () => START[sp.id](), takeoff: () => TAKEOFF(sp), cruise: () => CRUISE(sp), land: () => LAND(sp), stop: () => STOP(sp) })[phase](); if (lv > 1) return L;
  const k = phase === 'start' ? KEEP.start[sp.id] : KEEP[phase], mine = (s) => (lv || phase === 'stop' ? k.includes(s.key) : sp.balloon && phase === 'takeoff');
  return L.filter((s) => s.key !== 'trim' && !/^油圧が/.test(s.t)).map((s) => ({ ...s, auto: phase === 'start' ? !mine(s) : !!s.act && !mine(s) }));
};
