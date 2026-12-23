// 記録:このブラウザの中だけに保存する(外へは送らない)
const KEY = 'hikouki-biyori-2';
const init = { spots: {}, photos: [], letters: {}, laps: {}, bells: 0, bestChain: 0, hours: 0, dist: 0, landings: 0, softest: null, feather: 0, crafts: {}, paint: {}, last: { craft: 'hibari', course: 'satoyama', time: 'yuu', mode: 0 }, set: { easy: 0, steps: 1, realPitch: 1, quality: 1, sound: 1, sens: 1, smoke: 1, engv: 1 }, seen: {} };
let d; try { d = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { d = {}; }
export const save = { ...structuredClone(init), ...d, last: { ...init.last, ...d.last }, set: { ...init.set, ...d.set } };
export function persist() { for (;;) { try { localStorage.setItem(KEY, JSON.stringify(save)); return true; } catch { if (!save.photos.length) return false; save.photos.shift(); } } } // いっぱいになったら古い写真から消す
export function points() { return Object.keys(save.spots).length * 2 + Object.values(save.spots).filter((s) => s.p).length + Object.values(save.letters).reduce((a, b) => a + b, 0) * 3 + Object.keys(save.laps).length * 3 + Math.min(10, save.feather) + Object.keys(save.crafts).length + Math.min(10, Math.floor(save.hours / 600)); }
export const RANKS = [[0, '見習い'], [6, '操縦士補'], [14, '遊覧操縦士'], [28, '郵便飛行士'], [46, '空の機関手'], [70, '風の名人']];
export const rank = () => RANKS.filter((r) => points() >= r[0]).pop();
