// コースの設計図:地形の形・色・空気・見どころ・手紙
// 座標は x=東(+)/西(-)、z=南(+)/北(-)。海や湖の水面は高さ 0。
import { clamp, smooth, lerp, hex, mixc } from './util.js';

const H = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, hex(v)]));
const hyp = Math.hypot;

// ===== 1. 火の島々 =====
const K1 = H({ sand: '#e2cf9e', wet: '#b39c70', grass: '#6f9a45', grass2: '#94ad50', dry: '#b5a45c', forest: '#3f6b3a', rock: '#6d5a50', dark: '#3a3133', red: '#8d4636', bed: '#7fae9a', deep: '#1d4a58', ash: '#4b4446' });
const kazan = {
  id: 'kazan', seed: 11, name: '火の島々', kana: 'ひのしまじま', time: 'yuu', sunAz: 262, wind: [5, 1.2],
  desc: '煙をはく大きな火山と、サンゴの海にうかぶ島々。夕なぎの時間がいちばんきれい。',
  fog: [0.000055, 0.0026, 0.000012], clouds: [900, 1900, 74, 1], water: { shallow: '#58c9b8', deep: '#0a4560', clear: 11, wave: 1 }, erode: { drops: 95000, power: 0.8 },
  height(x, z, n) {
    let h = -46 + n.fbm(x / 2600, z / 2600, 3) * 26;
    const w = n.fbm(x / 1900 + 4, z / 1900, 4) * 0.42;
    { // 火山
      const d = hyp(x - 1900, z + 2500) / 4200 + w * 0.55, t = clamp(1 - d);
      if (t > 0) {
        let v = 1720 * Math.pow(t, 2.15) + 130 * smooth(0, 0.35, t);
        v += (n.ridge(x / 1100, z / 1100, 4) - 0.4) * 330 * smooth(0.02, 0.4, t) * smooth(1, 0.72, t);
        const r = hyp(x - 1900, z + 2500); if (r < 640) v = Math.min(v, 1130 + n.n(x / 160, z / 160) * 70) - Math.max(0, 470 - r) * 0.85;
        h = Math.max(h, h + 50 + v * 1 - 20 * (1 - smooth(0, 0.1, t)));
      }
    }
    const isle = (cx, cz, R, top, p, o) => { const d = hyp(x - cx, z - cz) / R + w * 1.15 + o * n.n(x / 700 + cx, z / 700) * 0.25, t = clamp(1 - d); if (t > 0) h = Math.max(h, h + 40 + top * Math.pow(t, p) * (0.75 + 0.6 * n.ridge(x / 900 + 3, z / 900, 4)) * smooth(0, 0.16, t)); };
    isle(-2700, 2900, 2500, 330, 0.9, 1); isle(4600, 3900, 2100, 560, 1.15, 1); isle(-5600, -900, 1500, 420, 0.8, 1); isle(800, 5700, 1300, 260, 0.8, 1); isle(-1200, -6300, 1500, 480, 1, 1);
    { // 環礁(わっかの島)
      const dx = x + 3900, dz = z + 3300, d = hyp(dx, dz), a = Math.atan2(dz, dx), rr = 1050 + n.n(Math.cos(a) * 2, Math.sin(a) * 2) * 190, q = Math.abs(d - rr);
      const ring = 19 * smooth(300, 40, q) * smooth(-0.35, 0.1, n.n(a * 1.3 + 5, 3) + 0.28); h = Math.max(h, -46 + smooth(620, 150, q) * 42 + ring); if (d < rr) h = Math.max(h, -13 + n.n(x / 300, z / 300) * 5);
    }
    const st = n.n(x / 330 + 40, z / 330); if (st > 0.5 && h < 0 && hyp(x + 800, z - 400) < 2600) h = lerp(h, 170, smooth(0.5, 0.72, st)); // 海からつき出た岩
    return h;
  },
  paint(o) {
    const { h, s, n, m, x, z } = o; if (h < -1) return mixc(mixc(K1.wet, K1.bed, 0.5), K1.deep, smooth(-3, -34, h));
    let c = mixc(K1.grass, K1.grass2, clamp(0.5 + n * 1.6 + m * 0.3)); c = mixc(c, K1.forest, smooth(0.0, 0.25, n + o.c * -0.12) * 0.75);
    const v = hyp(x - 1900, z + 2500), hot = smooth(2700, 1300, v + n * 900) * smooth(260, 620, h);
    c = mixc(c, mixc(K1.dry, K1.red, clamp(0.3 + m)), smooth(300, 640, h) * 0.7); c = mixc(c, mixc(K1.ash, K1.dark, clamp(0.5 + m * 0.8)), hot);
    c = mixc(c, mixc(K1.red, K1.dark, clamp(0.5 + n * 2)), smooth(780, 1100, h) * 0.75);
    c = mixc(c, mixc(K1.rock, K1.red, clamp(0.2 + n)), smooth(0.55, 0.95, s)); return mixc(K1.sand, c, smooth(2.5, 9 + n * 6, h));
  },
  strips: [{ id: 'home', name: 'なぎさ飛行場', x: -2500, z: 3100, ang: 62, len: 900, kind: 'grass' }, { id: 'away', name: 'みさき分校前', x: 4300, z: 4500, ang: 105, len: 760, kind: 'dirt' }],
  docks: [[-900, 1700], [3300, 2200]],
  towns: [{ by: 0, n: 22, style: 'isle', plots: 8, hedge: 1 }, { by: 1, n: 14, style: 'isle', plots: 5 }], road: '#b89c6c',
  trees: [{ k: 'palm', d: 1.8, lo: 2, hi: 40, sl: 0.4 }, { k: 'broad', d: 3.4, lo: 12, hi: 520, sl: 0.62, n: -0.04 }, { k: 'bush', d: 0.8, lo: 5, hi: 700, sl: 0.7 }, { k: 'rock', d: 0.28, lo: -4, hi: 1500, sl: 2 }],
  route: [[-1500, 2500, 60], [600, 2300, 50], [2600, 1700, 70], [4700, 500, 120], [4300, -2600, 200], [1900, -4700, 260], [-900, -4600, 140], [-3000, -3900, 50], [-4300, -2600, 50], [-5000, -300, 150], [-4600, 1700, 90], [-3300, 3300, 80]],
  spots: [
    { id: 'crater', name: '火の山の火口', at: [1900, -2500], make: 'volcano', r: 620, text: '地面の下で、星がまだ生まれている。\n風よけの帽子をおさえて、赤い池をのぞいた。' },
    { id: 'light', name: '一本松の灯台', at: [-600, 1500], on: 'coast', make: 'lighthouse', r: 330, text: '灯台守のおじいさんは、飛行機が通るたびに\n白いハンカチをふってくれる。' },
    { id: 'atoll', name: 'わすれ環礁', at: [-3900, -3300], on: 'any', make: 'sail', r: 620, text: '海にうかんだ、まるい首かざり。\n内がわの水だけ、いつも朝の色をしている。' },
    { id: 'wreck', name: 'ねむる貨物船', at: [-4400, 700], on: 'shoal', make: 'wreck', r: 330, text: '船首に名前が残っている。「第三ゆうひ丸」。\nいまは魚たちの団地。' },
    { id: 'whale', name: 'くじらの通り道', at: [1500, 2700], on: 'water', make: 'whale', r: 420, text: '大きな背中がゆっくり上がって、\nしお吹きに小さな虹がかかった。' },
    { id: 'torii', name: '沖の鳥居', at: [3300, 2900], on: 'shoal', make: 'torii', r: 300, text: '潮がひくと、歩いて渡れるという。\n空から行くのは、ずるいだろうか。' },
  ],
  letters: [
    { from: '灯台守の徳さん', to: '分校の子どもたち', body: '先週は、流れ星を十七こ数えました。\nきみたちの方が目がよいので、きっともっと見つけたでしょう。' },
    { from: 'パン屋のみどり', to: '分校の先生', body: 'パンの耳を、たっぷり入れておきました。\nカモメにあげる分と、先生のおやつの分です。' },
    { from: '第三ゆうひ丸の元船長', to: '海を見ているだれか', body: '船は沈みましたが、わたしは元気です。\n夕日のよい場所を、いくつか知っています。' },
  ],
};

// ===== 2. 大峡谷 =====
const K2 = H({ top: '#b98d56', top2: '#8f8a4e', r1: '#c26b42', r2: '#a34f35', r3: '#d99a68', r4: '#8a4031', r5: '#e3b98a', sand: '#d8b98a', grn: '#6f8a45', bed: '#6f8f7a', deep: '#255a5c' });
const strata = [K2.r2, K2.r1, K2.r3, K2.r1, K2.r4, K2.r5, K2.r1, K2.r2, K2.r3, K2.r4, K2.r1, K2.r5, K2.r2];
const river = (z) => 1500 * Math.sin(z / 2300) + 620 * Math.sin(z / 980 + 1);
const kyokoku = {
  id: 'kyokoku', seed: 23, name: '千尺の大峡谷', kana: 'せんじゃくのだいきょうこく', time: 'asa', sunAz: 118, wind: [3, -2],
  desc: '赤い地層がどこまでも続く谷。滝のしぶきと、谷風にのって。',
  fog: [0.00006, 0.0022, 0.00001], clouds: [1500, 2500, 60, 1], water: { shallow: '#6fb7a0', deep: '#1c5f66', clear: 6, wave: 0.7 }, erode: { drops: 60000, power: 0.55 }, sunnyRock: true,
  height(x, z, n) {
    const w = n.fbm(x / 1500, z / 1500, 4), top = 560 + n.fbm(x / 3600 + 9, z / 3600, 3) * 170 + n.fbm(x / 500, z / 500, 3) * 26;
    let d = Math.abs(x - river(z)); for (const [cx, cz, R] of [[river(4300), 4300, 620], [river(-3900), -3900, 700]]) d = Math.min(d, Math.max(0, hyp(x - cx, z - cz) - R + 150));
    const side = n.ridge(x / 2300 + 3, z / 2300 + 7, 3); // 枝わかれした谷
    let t = smooth(150, 1750, d + w * 900 - Math.max(0, side - 0.62) * 2300); const wall = smooth(130, 300, d + w * 60);
    const q = t * 5, f = Math.floor(q), e = smooth(0.35, 0.8, q - f); t = (f + e) / 5; // 階段のような地層
    let h = lerp(-14, top, t) * wall + (wall - 1) * 14 + wall * 16;
    const m = n.fbm(x / 1250 + 30, z / 1250, 3); if (m > 0.16) h += 330 * smooth(0.16, 0.24, m) * smooth(0.75, 1, t); // 卓上の山
    const sp = n.n(x / 210 + 9, z / 210 + 4); if (sp > 0.42 && t > 0.08 && t < 0.62) h += 210 * smooth(0.42, 0.6, sp); // 塔のような岩
    return h;
  },
  paint(o) {
    const { h, s, n, m } = o; if (h < -0.5) return mixc(K2.bed, K2.deep, smooth(-1, -12, h));
    const y = (h + n * 46 + m * 8) / 47, i = Math.floor(y), a = strata[((i % 13) + 13) % 13], b = strata[(((i + 1) % 13) + 13) % 13]; let c = mixc(a, b, smooth(0.72, 1, y - i));
    const f = smooth(0.5, 0.24, s); c = mixc(c, mixc(K2.top, K2.sand, clamp(0.4 + n * 1.4)), f * 0.8); c = mixc(c, K2.top2, f * smooth(430, 560, h) * clamp(0.5 + n * 2 + m * 0.4) * 0.85);
    return mixc(c, K2.grn, smooth(46, 12, h) * f * 0.85);
  },
  strips: [{ id: 'home', name: '崖の上飛行場', x: -3300, z: 2300, ang: 12, len: 950, kind: 'dirt' }, { id: 'away', name: '観測所の原っぱ', x: 3900, z: -3300, ang: 155, len: 800, kind: 'grass' }],
  docks: [[river(4300), 4300], [river(-3900), -3900]],
  towns: [{ by: 0, n: 16, style: 'isle', plots: 4, crops: ['#8f8a4e', '#b7a058', '#9a6a44'] }], roads: [['strip1', 'obs']], road: '#bd8f60',
  trees: [{ k: 'pine', d: 0.9, lo: 380, hi: 1100, sl: 0.42, n: 0.02 }, { k: 'bush', d: 1.3, lo: 6, hi: 1000, sl: 0.5 }, { k: 'broad', d: 1.2, lo: 1.5, hi: 60, sl: 0.5 }, { k: 'rock', d: 0.6, lo: 0, hi: 1100, sl: 1.4, col: '#b06a48' }],
  route: [[-2200, 1500, 50], [river(600), 600, 110], [river(-700), -700, 95], [river(-2000), -2000, 95], [river(-3400), -3400, 90], [river(-4900), -4900, 110], [900, -6200, 80], [3300, -5400, 80], [4200, -2600, 60], [3600, 0, 80], [2600, 2600, 70], [river(4300), 4500, 100], [-1500, 5000, 70], [-3700, 3600, 60]],
  falls: [[-0.1, -2900, -1], [0, 1500, 1], [0, -5200, 1]],
  spots: [
    { id: 'falls', name: '大瀑布「しらぎぬ」', at: [river(1500), 1500], make: 'none', fall: 1, r: 520, text: '水が落ちるのに、七つ数えるほどかかる。\nしぶきの中を通ると、つばさが洗われた。' },
    { id: 'arch', name: '天の橋', at: [2500, -900], on: 'high', make: 'arch', r: 380, text: '風が何万年もかけて、くぐり穴をあけた。\nくぐれるのは、鳥と、あなたくらい。' },
    { id: 'bridge', name: '廃線の鉄橋', at: [river(-1300), -1300], on: 'any', make: 'bridge', r: 420, text: '最後の汽車が通ったのは、三十年前。\nいまもときどき、枕木が鳴るそうだ。' },
    { id: 'spire', name: 'きょうだい岩', at: [-1500, -600], on: 'high', make: 'spire', r: 360, text: '背の順にならんだ三つの岩。\n末っ子の上には、ワシの巣がある。' },
    { id: 'obs', name: '星見の観測所', at: [4600, -2700], on: 'flat', make: 'dome', r: 330, text: '昼間はドームをとじて、ねむっている。\n「夜勤明けにつき、お静かに」の札。' },
    { id: 'ball', name: '風待ちの気球たち', at: [-3000, -3700], on: 'flat', make: 'balloons', r: 420, text: '朝の風がおさまるのを待って、\n色とりどりの気球が、ふくらみはじめる。' },
  ],
  letters: [
    { from: '売店のハナさん', to: '観測所の夜番さん', body: 'こおった星、というお菓子を作りました。\nただの金平糖ですが、名前をつけるとおいしいのです。' },
    { from: '元・機関士', to: '鉄橋の見えるひと', body: '橋の三番目の橋げたに、\nむかし妻の名前を小さく書きました。まだありますか。' },
    { from: '地質学の先生', to: '観測所の台長', body: 'きみは上を見て百億年、わたしは下を見て二億年。\nたまには間をとって、お茶でも飲みましょう。' },
  ],
};

// ===== 3. 雪の峰と入り江 =====
const K3 = H({ snow: '#f1f5fa', snow2: '#d3e0ee', rock: '#6b6a70', rock2: '#8b8782', grass: '#7d9150', grass2: '#a39f5c', forest: '#33513f', shore: '#8f8b80', bed: '#4c7a80', deep: '#123a4c', ice: '#a9d5e8' });
const fj = (z) => 1100 * Math.sin(z / 2500 + 0.6) + 420 * Math.sin(z / 1050) - 400;
const setsurei = {
  id: 'setsurei', seed: 37, valley: true, name: '雪の峰と入り江', kana: 'ゆきのみねといりえ', time: 'hiru', sunAz: 208, wind: [4, 3],
  desc: '海からいっきにそびえる雪山と、深い入り江。山はだの上昇気流が強い。',
  fog: [0.00005, 0.003, 0.00001], clouds: [1100, 2300, 72, 1], water: { shallow: '#4fa3a0', deep: '#0b3a50', clear: 10, wave: 0.65 }, erode: { drops: 120000, power: 0.75 },
  height(x, z, n) {
    const w = n.fbm(x / 1700, z / 1700, 4), d = Math.min(Math.abs(x - fj(z)), hyp(x + 4300, z - 3600) * 0.62, Math.abs(z - 900 - 500 * Math.sin(x / 1300)) + smooth(-200, -3000, x) * -200 + (x > -300 ? 2600 : 0) * smooth(-900, -100, x));
    const m = smooth(260, 3000, d + w * 700); let h = lerp(-55, 60, smooth(210, 460, d + w * 240));
    const r = n.ridge(x / 4300 + 1.7, z / 4300 + 6.1, 5), mount = Math.pow(m, 0.9) * (220 + 2350 * Math.pow(r, 1.5)); h += mount;
    const p = hyp(x - 3400, z + 2600) / 2600; if (p < 1) h += 900 * Math.pow(1 - p, 1.6) * (0.7 + 0.5 * n.ridge(x / 800, z / 800, 4));
    return h;
  },
  paint(o) {
    const { h, s, n, m, c: cv } = o; if (h < -0.5) return mixc(K3.bed, K3.deep, smooth(-1, -26, h));
    let c = mixc(K3.grass, K3.grass2, clamp(0.45 + n * 1.7 + m * 0.3)); c = mixc(c, K3.forest, smooth(-0.05, 0.12, n) * smooth(620, 420, h) * 0.8);
    const rk = mixc(K3.rock, K3.rock2, clamp(0.5 + m * 0.8 + n)); c = mixc(c, rk, clamp(smooth(480, 860, h + n * 260) + smooth(0.62, 1.0, s)));
    const sn = smooth(520, 800, h + n * 300 - s * 230 + cv * -30); c = mixc(c, mixc(K3.snow, K3.snow2, clamp(0.4 + m * 0.5 - cv * 0.2)), sn * smooth(1.9, 1.25, s)); return mixc(K3.shore, c, smooth(1.5, 8, h));
  },
  strips: [{ id: 'home', name: '入り江の飛行場', x: -4900, z: 1900, ang: 100, len: 900, kind: 'grass', min: 12 }, { id: 'away', name: '氷河口の仮設滑走路', x: fj(-4700) + 900, z: -4700, ang: 170, len: 780, kind: 'dirt', min: 14 }],
  docks: [[-4000, 930], [fj(-3700), -3700]],
  towns: [{ by: 0, spot: 'village', n: 30, style: 'nord', R: 380, steep: 5.2, plots: 6 }], road: '#a89a80',
  trees: [{ k: 'fir', d: 3.4, lo: 6, hi: 640, sl: 0.72, n: -0.1 }, { k: 'snowfir', d: 1.0, lo: 560, hi: 900, sl: 0.7 }, { k: 'bush', d: 0.5, lo: 4, hi: 500, sl: 0.5 }, { k: 'rock', d: 0.7, lo: 0, hi: 2200, sl: 1.5 }],
  route: [[-3700, 1500, 60], [-1900, 1200, 70], [fj(0), 0, 80], [fj(-1500), -1500, 70], [fj(-2700), -2700, 80], [900, -3200, 90], [1900, -2700, 90], [2300, -600, 90], [2100, 1300, 90], [1900, 3000, 90], [fj(4200), 4300, 90], [-2300, 4600, 90], [-4300, 3500, 60]],
  spots: [
    { id: 'peak', name: '主峰「しろがね」', at: [3400, -2600], on: 'peak', make: 'flag', r: 560, text: 'てっぺんの小さな旗は、だれが立てたのだろう。\nここから先は、空しかない。' },
    { id: 'lodge', name: '峠のランプ小屋', at: [-1900, -2300], on: 'flat', make: 'lodge', r: 320, text: 'えんとつの煙が、まっすぐ上がっていたら晴れ。\nシチューの匂いが、ここまで届く気がする。' },
    { id: 'ice', name: '青い氷河', at: [2100, -4600], on: 'high', make: 'glacier', r: 520, text: '一日に、つめの幅ほどだけ動く川。\n急いでいるのは、いつもこちらの方だ。' },
    { id: 'village', name: '赤い屋根の漁村', at: [-3600, 2400], on: 'coast', make: 'village', r: 420, text: '船のエンジンと、カモメと、だれかの鼻歌。\n屋根の赤は、吹雪の日に家を見つけるため。' },
    { id: 'fallN', name: '七つ下がりの滝', at: [fj(2600), 2600], make: 'none', fall: 0, r: 480, text: '雪どけ水が、七回休んでから海に入る。\n急がば休め、ということらしい。' },
    { id: 'steam', name: '郵便船「かもめ丸」', at: [fj(-2300), -2300], on: 'water', make: 'ferry', r: 380, text: '空の郵便屋と、海の郵便屋。\nすれちがう時は、おたがいに汽笛とつばさで挨拶。' },
  ],
  falls: [[0, 2600, 1], [0, -1200, -1], [0, 4900, -1]], fallPath: fj,
  letters: [
    { from: '漁村の編みもの屋', to: '氷河口の調査隊', body: '手ぶくろを五つ入れました。ふたりなのに五つなのは、\nひとつは必ず、なくすからです。' },
    { from: '小学二年のリク', to: 'ひょうがの はかせ', body: 'こおりの中に マンモスは いますか。\nいたら、起こさないで そっとしておいてください。' },
    { from: '郵便船の船長', to: '空の郵便屋さん', body: '宛先は、あなたです。\n毎日おなじ海の上を通ってくれて、ありがとう。' },
  ],
};

// ===== 4. 里山と霊峰 =====
const K4 = H({ g1: '#7f9f48', g2: '#a7b559', g3: '#c3bd66', forest: '#446b36', forest2: '#5e7f3a', rock: '#7d6b62', scoria: '#6a4f52', snow: '#f4f4f6', path: '#c9ab78', pad: '#8fae5c', padw: '#7d95a0', shore: '#b9a77c', bed: '#6b8a72', deep: '#24505a' });
const satoyama = {
  id: 'satoyama', seed: 58, name: '里山と霊峰', kana: 'さとやまとれいほう', time: 'yuu', sunAz: 286, wind: [2.5, 1],
  desc: '棚田と桜と、単線の汽車。夕焼けこやけが聞こえてきそうな、なつかしい里。',
  fog: [0.000085, 0.0042, 0.000012], clouds: [1000, 1700, 58, 0.9], water: { shallow: '#7fae98', deep: '#214f60', clear: 7, wave: 0.35 }, erode: { drops: 60000, power: 0.6 }, ambience: 'cicada', tint: { yuu: { el: 11, hemi: ['#a3a0c8', '#96705a', 1.25] } },
  height(x, z, n) {
    const w = n.fbm(x / 1500, z / 1500, 4); let h = 52 + w * 60;
    const hill = n.ridge(x / 2100 + 2, z / 2100 + 8, 5); h += 360 * Math.pow(hill, 1.5) * smooth(300, 2600, hyp(x + 900, z - 1300) + w * 700);
    const f = hyp(x - 3600, z + 4000); const c = 2550 * Math.exp(-f / 1950) * (1 + 0.05 * n.fbm(x / 500, z / 500, 3)); h = lerp(h, 40, smooth(4200, 1500, f)) + Math.min(c, 2190 + n.n(x / 130, z / 130) * 34) - Math.max(0, 240 - f) * 0.7;
    const l = Math.min(hyp(x - 900, z + 300) / 1250, hyp(x + 100, z + 900) / 950) + w * 0.5; h = lerp(-24, h, smooth(0.72, 1.12, l));
    const l2 = hyp(x + 5100, z + 3900) / 900 + w * 0.5; h = lerp(-18, h, smooth(0.7, 1.1, l2));
    // 棚田:なだらかな斜面を段々に
    const t = smooth(0.02, 0.14, n.fbm(x / 1100 + 20, z / 1100, 2) + 0.05) * smooth(8, 26, h) * smooth(260, 170, h); if (t > 0) { const q = h / 7, i = Math.floor(q); h = lerp(h, (i + smooth(0.55, 0.95, q - i)) * 7, t); }
    return h;
  },
  paint(o) {
    const { h, s, n, m, x, z } = o; if (h < -0.5) return mixc(K4.bed, K4.deep, smooth(-1, -16, h));
    let c = mixc(K4.g1, K4.g2, clamp(0.5 + n * 1.5 + m * 0.5)); c = mixc(c, K4.g3, smooth(0.15, 0.5, m) * 0.6);
    c = mixc(c, mixc(K4.forest, K4.forest2, clamp(0.5 + m)), smooth(0.2, 0.42, s + n * 0.35) * smooth(1250, 850, h));
    const f = smooth(5200, 2600, hyp(x - 3600, z + 4000)); c = mixc(c, mixc(K4.scoria, K4.rock, clamp(0.5 + m * 0.7 + n)), f * smooth(760, 1180, h + n * 260)); c = mixc(c, K4.snow, f * smooth(1420, 1640, h + m * 130 + n * 420 + o.c * -40));
    return mixc(K4.shore, c, smooth(1, 6, h));
  },
  strips: [{ id: 'home', name: 'すすき野飛行場', x: -2600, z: 2100, ang: 48, len: 880, kind: 'grass' }, { id: 'away', name: '湖北の河川敷', x: -1900, z: -3500, ang: 95, len: 760, kind: 'grass' }],
  towns: [{ by: 0, n: 26, style: ['jp', 'jp', 'jp', 'kaya'], hedge: 1, plots: 14 }, { by: 1, n: 12, style: ['kaya', 'jp'], hedge: 1, plots: 8 }], roads: [['strip0', 'school'], ['school', 'station'], ['strip0', 'sakura'], ['sakura', 'mill']],
  flats: [[-900, 1500, 620, 34], [-4300, 3500, 420, 52]], paddies: [[-900, 1500, 560], [-4300, 3500, 380]], train: true,
  docks: [[900, -300], [0, -1000]],
  trees: [{ k: 'sugi', d: 4.6, lo: 30, hi: 1050, sl: 0.85, n: 0.03 }, { k: 'broad', d: 1.5, lo: 8, hi: 700, sl: 0.6 }, { k: 'sakura', d: 1.2, lo: 3, hi: 240, sl: 0.4, n: -0.02 }, { k: 'bush', d: 0.6, lo: 3, hi: 900, sl: 0.6 }, { k: 'rock', d: 0.1, lo: 0, hi: 2200, sl: 1 }],
  route: [[-1500, 1400, 50], [-300, 1000, 45], [900, 500, 45], [1700, -900, 60], [3600, -900, 80], [6400, -2300, 90], [6900, -5300, 90], [4300, -7000, 90], [1300, -6300, 80], [200, -4600, 70], [-900, -2600, 60], [-3300, -3300, 80], [-5100, -3500, 60], [-5300, -900, 70], [-4700, 1700, 60], [-4000, 3500, 50], [-2700, 3100, 60]],
  spots: [
    { id: 'peak', name: '霊峰の頂', at: [3600, -4000], make: 'shrine', r: 640, text: '頂上の小さな社に、五円玉がひとつ。\n「ごえんが ありますように」。' },
    { id: 'torii', name: '湖の大鳥居', at: [300, -100], on: 'shoal', make: 'torii', r: 320, text: '夕方になると、鳥居の影がまっすぐ岸まで届く。\n神さまが帰ってくる道だという。' },
    { id: 'sakura', name: '千年ざくら', at: [-3500, 900], on: 'flat', make: 'bigsakura', r: 320, text: 'おじいちゃんのおじいちゃんも、\nこの木の下でお弁当を食べた。' },
    { id: 'school', name: '木造の分校', at: [-1500, 2500], on: 'flat', make: 'school', r: 320, text: '五時のチャイムが鳴って、校庭のブランコが\nまだすこし揺れている。' },
    { id: 'mill', name: '丘の風車', at: [-5000, 1100], on: 'high', make: 'windmill', r: 330, text: 'ギイ、ゴトン。ギイ、ゴトン。\n目をとじると、時間の歯車の音に聞こえる。' },
    { id: 'station', name: '単線の駅', at: [-300, 2300], on: 'flat', make: 'station', r: 360, text: '一時間に一本。乗りおくれても、\nベンチとラムネと、赤とんぼがある。' },
  ],
  letters: [
    { from: 'たばこ屋のおばあちゃん', to: '湖北の孫のユキちゃん', body: '夏休みはいつから来ますか。\nすいかを三つ、井戸に冷やす用意があります。' },
    { from: '分校の五年生', to: '湖のむこうの五年生', body: 'たこあげ大会の挑戦状です。\n負けたほうが、ラムネをおごること。' },
    { from: '駅長', to: '忘れものの持ちぬし様', body: '麦わらぼうしを、三十年あずかっています。\nもう小さいかもしれませんが、取りに来てください。' },
  ],
};

// ===== 5. 北の氷海 =====
const K5 = H({ snow: '#e4edf6', snow2: '#b9cde2', rock: '#474c5a', rock2: '#5f6370', moss: '#5a6450', ice: '#8fc3dc', bed: '#3a6478', deep: '#0c2a3e', shore: '#59606a', geo: '#b98a4e' });
const aurora = {
  id: 'aurora', seed: 71, valley: true, name: '北の氷海', kana: 'きたのひょうかい', time: 'yoru', sunAz: 152, wind: [-4, 2],
  desc: '流氷のきしむ音と、空いっぱいのオーロラ。夜光塗料の計器がたよりです。',
  fog: [0.00004, 0.0032, 0.000008], clouds: [1300, 2100, 34, 0.9], cirrus: 0.25, aurora: 1.25, water: { shallow: '#4d93a8', deep: '#082a3e', clear: 12, wave: 0.6, ice: 0.95 }, erode: { drops: 95000, power: 1.0 }, icebergs: 46,
  height(x, z, n) {
    const w = n.fbm(x / 2400, z / 2400, 4), a = n.fbm(x / 5200 + 7, z / 5200 + 2, 3);
    let l = a * 1.6 + w * 0.6 + smooth(1800, 6200, hyp(x - 400, z + 300)) * 0.62 - 0.2; for (const [cx, cz, R] of [[-3300, 2500, 1900], [3500, -3000, 1700], [-800, -900, 700]]) l = Math.max(l, 0.42 * (1.15 - hyp(x - cx, z - cz) / R) + w * 0.4);
    let h = lerp(-45, 26, smooth(-0.04, 0.1, l)); const m = smooth(0.12, 0.6, l); h += m * (60 + 1500 * Math.pow(n.ridge(x / 2700 + 5, z / 2700, 6), 1.45)); return h + n.n(x / 260, z / 260) * 5;
  },
  paint(o) {
    const { h, s, n, m, x, z } = o; if (h < -0.5) return mixc(K5.bed, K5.deep, smooth(-1, -26, h));
    let c = mixc(K5.snow, K5.snow2, clamp(0.4 + m * 0.6 + n * 0.8 - o.c * 0.2)); c = mixc(c, mixc(K5.moss, K5.shore, clamp(0.5 + m)), smooth(0.08, 0.3, n + m * 0.25) * smooth(180, 30, h) * 0.75);
    c = mixc(c, mixc(K5.rock, K5.rock2, clamp(0.5 + m + n)), smooth(0.6, 0.95, s + n * 0.2)); return mixc(K5.shore, c, smooth(0.5, 5, h));
  },
  strips: [{ id: 'home', name: '北端基地', x: -3300, z: 2500, ang: 75, len: 950, kind: 'snow', min: 12 }, { id: 'away', name: '越冬観測小屋', x: 3500, z: -3100, ang: 130, len: 800, kind: 'snow', min: 12 }],
  docks: [[-1000, 2300], [1900, -1900]],
  towns: [{ by: 0, n: 9, style: 'nord' }], roads: [['strip1', 'base']], road: '#a9b3bd',
  trees: [{ k: 'snowfir', d: 1.5, lo: 6, hi: 420, sl: 0.5, n: 0.06 }, { k: 'rock', d: 0.6, lo: 0, hi: 1500, sl: 1.4 }],
  route: [[-2000, 2000, 60], [-700, 1300, 45], [700, 700, 45], [2100, 200, 60], [3600, -900, 90], [4400, -2900, 90], [3300, -4700, 100], [1200, -4300, 70], [-300, -2700, 60], [-1900, -1700, 60], [-3700, -1100, 90], [-4700, 700, 90], [-4300, 2500, 80]],
  spots: [
    { id: 'berg', name: '氷の門', at: [900, 1000], on: 'water', make: 'icearch', r: 380, text: '一万年前の雪が、門の形になってうかんでいる。\n来年には、もうちがう形。' },
    { id: 'base', name: '越冬隊のドーム', at: [3000, -2500], on: 'flat', make: 'dome', r: 330, text: '窓の明かりがひとつ。\n今夜の当番は、レコードをかけて起きている。' },
    { id: 'geyser', name: '間欠泉の原', at: [-800, -900], on: 'any', make: 'geyser', r: 380, text: '地球のため息は、白くてあたたかい。\nだいたい三十秒に一回。' },
    { id: 'ship', name: '氷にとざされた帆船', at: [1700, -1900], on: 'water', make: 'iceship', r: 340, text: '船長の日誌の最後のページ。\n「星がきれいなので、もうすこしここにいる」。' },
    { id: 'whale', name: '一角の群れ', at: [-900, 3200], on: 'water', make: 'whale', r: 420, text: '氷の割れ目から、つぎつぎに顔を出す。\n白い息が、オーロラの色に染まる。' },
    { id: 'light', name: '最果ての灯', at: [-2200, 700], on: 'coast', make: 'lighthouse', r: 330, text: 'ここより北に、もう灯りはない。\nだから、とびきり明るくしてある。' },
  ],
  letters: [
    { from: '基地の炊事係', to: '越冬小屋の三人', body: 'カレーの缶を送ります。ふくじん漬けも入れました。\nこれで、あと百日は戦えます。' },
    { from: 'むすめより', to: 'お父さん', body: 'こっちの桜が咲きました。写真を入れます。\nそっちは、ずっと夜って本当ですか。' },
    { from: '天文台の新人', to: '灯台を守るひと', body: 'あなたの灯りを、はじめは新しい星だと思って\n名前をつけてしまいました。いまも、そう呼んでいます。' },
  ],
};
export const COURSES = [satoyama, kazan, kyokoku, setsurei, aurora];
