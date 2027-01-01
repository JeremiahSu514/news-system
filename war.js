// 總覽地圖的戰況：佔領區、停火線、封鎖、受損，和交戰動畫。只管畫，戰況從哪來見 home.js。
// 伊朗、土耳其、以色列的國界同 map.js，取自 Natural Earth 1:10m（公有領域）。
window.WarMap = (() => {
const EXTRA = {"伊朗": ["M949.7 -7.1L954.9 -0.2L957.2 -0L959.1 3.2L969.6 5.4L973.2 4.4L975.3 5.1L980.6 0.5L982.9 0.1L984.1 -1.8L996.9 -8.2L1002.6 -2.9L999.2 -1.1L1002.1 2.9L998.4 4.1L997.8 6.1L1000.9 7.7L1002.2 9.7L1003.8 9.4L1006.7 13L1010.7 12.4L1011.7 21L1014.5 25.5L1019.2 27.6L1026.6 27.9L1030.5 29.3L1032.4 33.1L1034.7 35L1043.9 39.8L1056.2 42.3L1087.7 36.3L1081.7 37.6L1085.9 38.9L1088.1 38.1L1086.3 30L1090.7 30.3L1097.4 28.5L1099.4 27.1L1100.4 23.3L1109.3 18L1120.8 18.3L1122.3 18L1122.1 16.5L1124.1 15.3L1128.5 15L1133.1 16.4L1135.3 14.9L1137.7 18.1L1137.8 19.9L1149.9 22.8L1150.7 24.6L1152.9 25.3L1159.6 24.3L1165.7 27.2L1167.2 27L1169.5 32.2L1177.8 35.2L1182.7 41.5L1195 41.5L1194.8 46L1195.9 49.8L1194.5 52.2L1196.2 53.5L1196.6 57.9L1195.4 63.1L1194.1 63.8L1194.8 66.3L1193.5 70.9L1191.8 73.8L1188.1 75.8L1190.9 79L1187.2 79.2L1185 81.9L1185.2 90L1191.4 92L1186.1 97.9L1186 99.4L1190 112.5L1189.2 116L1189.9 124.7L1202.9 126.6L1205 132.4L1204.6 135.1L1190.2 151.1L1197.6 159L1201.1 167.1L1206 172.4L1213 174.4L1216.2 177.5L1219 177.2L1219.8 189.4L1218.7 193.1L1220.9 193.9L1225.2 193.2L1227.4 195.5L1226 196.3L1226.5 199.5L1225.4 199.9L1224.7 203.4L1218.9 203.1L1213.8 204.5L1211.9 205.4L1211.5 207.7L1209.4 207.5L1205.1 209.9L1203.9 216.5L1202.5 217.3L1201.4 226.5L1200.7 225.7L1198.7 228.8L1187.1 225.3L1185.8 222.5L1183.5 223.6L1184.6 225L1181.9 223.6L1180.6 223.7L1180.7 224.6L1176.1 224.4L1169.4 222.3L1163.2 223.3L1159.8 220.6L1153.8 219.8L1150.1 220.9L1148.3 220.4L1147 218.5L1144.1 219.5L1143.9 217.7L1137.5 217.2L1135.1 212.2L1135.8 210.9L1133.8 206.8L1132.9 199.8L1131.4 198.1L1132.2 197.3L1130.5 197.2L1129.7 195.1L1122.9 194.1L1119.4 194.8L1116.6 196.9L1112.5 197.4L1110.4 200.9L1106.6 200.7L1099.4 205.5L1093.4 203.8L1092.2 202L1083.3 202.1L1079.9 199.7L1079.2 197.8L1073 195.7L1066.6 191.7L1067.6 190.1L1064.5 187.1L1057.7 183.9L1052.8 183.9L1048.6 182.3L1043.8 172.6L1043.4 169.3L1039.6 166.1L1039.9 165.1L1041 165.8L1041.5 164.1L1040.2 162.7L1037.2 162.7L1037.4 157.7L1029.7 149.8L1028.7 145.7L1026.3 145.5L1020.5 148.5L1019.8 146.3L1016.2 146.3L1015.9 144.6L1015 145.2L1011.4 142.7L1013.5 142.2L1015.6 143.2L1016.5 141.6L1015.7 140.6L1012.3 140.5L1011.7 141.1L1013.1 141.8L1010.5 143.2L1011.6 145.4L1011.3 148.2L1007.2 147.9L1007.3 149.2L1005.5 149.5L1002.1 143.8L997.8 141.3L997.7 132.8L992.7 132.7L992.7 126.1L995.1 119.6L989.9 114.1L988.7 110.1L986.5 108.6L983.9 108.8L974.7 102L969 101L969.4 99.3L968 98.6L970.1 97.6L969.9 96.1L967.2 92.4L965.3 92.3L966.5 91.4L965.8 90.1L963.6 90.9L959.8 85.1L958.3 84.5L960.7 81.9L960.9 79.1L959.5 78.6L958.8 76.9L960.1 76.1L960.1 74.5L963.1 75.2L962 72.5L962.6 71.1L963.9 69.4L965.3 69.4L966.3 66.5L969.8 66.1L969.4 62.8L967 59.9L967.6 57L971.1 56.4L972.5 54.9L968.5 54.1L963.8 54.8L960.7 51.9L957.4 51.9L956.1 45.2L953.8 45.1L952.4 43.1L953.2 41L950 38.9L950.9 35.3L949.1 33.3L949.6 30.8L946 28.3L946.5 24L940.6 21.1L944.4 13.9L941.9 13.2L941.7 5.8L939.8 3.8L940.4 0.9L938.7 -0L937.8 -2.8L943.4 -3.5L944.5 -8.1L946 -9.2ZM1106.7 203L1114.2 200.7L1113.9 198.1L1116 198.9L1120.7 197.3L1121.9 198.1L1116.8 202.3L1115.7 201.5L1107 204.8Z", 37878], "土耳其": ["M929.2 -30.9L933.4 -25.3L933.2 -22.9L931 -20.7L933.4 -15.7L932.5 -14.7L938 -13.1L942.4 -13.5L949.2 -8.1L949.7 -7.1L946 -9.2L944.5 -8.1L943.4 -3.5L937.8 -2.8L938.7 -0L940.4 0.9L939.8 3.8L941.7 5.8L941.9 13.2L944.4 13.9L940.6 21.1L946.5 24L946 28.3L949.6 30.8L949.1 33.3L946.7 32.7L941.8 36.1L940.3 34.2L941.1 31.8L938.9 30.5L934.7 32.4L924.3 29.6L921.6 30.4L919.3 29.5L916 33.2L912.9 33.8L912.8 31.7L910.7 30.3L907.7 32.7L899.8 34.4L888.2 34L874 39.8L866.2 41.1L858.4 40.5L854.8 37.9L850.9 37.1L839.3 41.5L833.4 41.7L832 39.6L827.2 38.4L825.5 44L827.5 48.1L823.2 48.1L822.9 51.9L820.5 52.5L819.9 54.6L816.2 53.1L817.2 51.5L814.4 46.6L820.8 41.1L820.4 38.8L817.9 36.8L814.6 39.2L811.7 39.8L811.3 40.7L813.2 40.1L811.9 40.7L813 40.3L811.9 42L807.8 43L798 38.6L791.7 42.3L786.9 48.3L785.6 46.7L782.9 49.5L782.3 48.6L780.8 49.7L774.9 49.5L769.6 51.3L763 48.9L757.8 42.9L747.7 38.7L737.9 37.3L736.1 39.1L736.1 43.2L734 48.1L729.9 46.9L722.6 49.8L721.9 48.5L717.8 48L714 45.4L714.3 42.8L712.8 42.9L714 41L711.6 39.6L710 42L708.8 40.5L706.9 40.4L706.7 38.6L704.9 38.8L704.3 37.5L703.2 37.9L703.5 39L701.4 38.1L702 40.1L698.1 42.6L696.9 42L698.9 41.3L697.1 40.6L699.3 40.1L699.2 38.8L693.4 39.5L692.6 41.1L688.1 40.8L692.2 38.7L698 39.1L698.2 36.6L700 37L702.5 35L691 36L688.2 35.1L686.5 36.2L686.4 33.6L691 33.5L690.5 32.5L691.7 32.4L691.8 31.1L689.5 31.5L689.9 30.3L688.5 30.4L688.7 28.9L685.4 29.8L685.7 25.9L682.7 24.8L686.3 23.5L686.1 19.6L680.7 18.8L679 15.9L677.1 16.1L676.5 17.7L673.4 15.2L671.1 15L672 13.4L673.3 14.2L675.3 12.4L673.4 12.1L672.8 9.1L673.6 8.4L677 11L676.4 12.6L677.7 14.4L678.1 12.4L679.5 13.6L685 12.1L681.6 12.4L679.8 10.6L680.9 11.2L680.3 9.7L678.3 8.8L678.3 7.7L681.1 7.5L681 6.2L683.5 5.1L683.2 4.2L679.7 4L680.7 1.8L678.3 -1L676.7 -1.2L681.5 -4.7L681.6 -6.1L668.7 -4.5L670.4 -13L672.2 -13.3L673.7 -16.1L678.6 -19.5L682.4 -19.2L686.9 -20.5L689.3 -18.2L694.4 -18.1L695.8 -19.2L692.8 -21L694 -21.6L698.1 -20.6L696.1 -19.4L696.7 -18.9L713.3 -18.9L714.8 -20L714.2 -20.5L709.2 -21.4L712.1 -23.3L726.6 -24.8L716.4 -26.1L716.5 -27L712.7 -29.6L715.1 -32.9L729.6 -31.5L731.8 -32.6L740.1 -30.4L746 -30.6L748.5 -32.2L748.6 -34.3L760 -39L761.5 -40.8L777.4 -45.6L798 -44.4L802.9 -46.8L805.8 -45.7L804.3 -45.4L803.9 -44.2L807 -40.7L811.2 -39.3L816.9 -41L816.3 -39.6L817.2 -40.9L818.2 -40.5L819.6 -38.8L819.6 -36.6L823.5 -33.3L825.3 -33.4L826.9 -35.2L828.9 -35.1L832.3 -33.9L834.6 -31.5L840.4 -29.7L842.9 -31.4L844.3 -31.1L846 -28.8L852.5 -27.8L869 -31L872 -29.3L879.7 -27.9L898.4 -35.3L900.4 -37.5L904.8 -36L906.8 -37.3L914.5 -36.1L916.3 -38.5L919.6 -38.5L919.1 -37.3L925.3 -34L924.1 -33.2L926 -31.9L928.3 -32.2ZM697.8 -44.9L698.2 -43.5L697.1 -42.4L701.1 -37.5L714.2 -32.9L712.4 -29.2L706.9 -28.6L705.8 -30.4L705.7 -29L700 -30.5L696.7 -28.7L690.4 -29L686.9 -24.3L677.8 -20.3L670.2 -13.8L671.6 -16.7L670.8 -18.3L680 -22.7L679.4 -23.6L668.9 -22.8L668.2 -24.9L672.9 -28.6L672.4 -33.1L677 -34.9L676.5 -39L672.6 -40.7L672.6 -41.9L675.5 -42.5L676.6 -44.8L681.6 -45.3L683.3 -46.7L686.7 -46.8L690.8 -43.7L694.8 -44.5L694.7 -45.2ZM662.5 -15.1L666.4 -16.9L667.7 -15.7L664 -14.5ZM690.5 -23.3L693.6 -23.1L691.6 -22.3Z", 19714], "以色列": ["M791.3 129.2L795.9 123.9L794.8 123.2L798.2 117.3L801.8 103.3L803.5 102.6L804.1 98.9L809.8 98.9L810.8 95.8L811.6 96.4L814.9 93.7L814.1 95.9L815.9 101.2L813.9 104.4L811 106.1L811 110.3L805.7 107.7L803.5 109L801.9 113.5L803.1 118L802.2 119.2L805.4 119.6L805.9 118.4L806.5 120.5L802.2 122.5L800.6 126.2L801.5 127.1L805 126.8L809.4 124.7L808.5 128.5L809.1 131L804.7 141.9L804.7 146.8L801.9 156L800.9 157.1Z", 521]};
const LAND = {};
for (const [n, d, x, y, size] of MAP.land) LAND[n] = n === '葛摩' ? { d: '', x: 1130, y: 500, size: 700, c: [1130, 500, 15] } : { d, x, y, size, c: size < 500 ? [x, y, 9] : null };
for (const n in EXTRA) LAND[n] = { d: EXTRA[n][0], size: EXTRA[n][1], extra: true, ...{ 伊朗: { x: 1085, y: 80 }, 土耳其: { x: 800, y: 4 }, 以色列: { x: 806, y: 128 } }[n] };
// 不在地圖上的國家：只記方向，砲彈從那一邊飛進來
const OUT = { 美國: [-500, 60], 英國: [230, -400], 法國: [330, -300], 俄羅斯: [900, -400], 衣索比亞: [862, 488] };
const REBEL = '反抗軍';
// 小國的名字拉到旁邊寫；後兩個數字是細線指到的地方
const AT = { 突尼西亞: [516, 60, 446, 80], 吉布地: [846, 470, 908, 449], 葛摩: [1130, 534], 阿拉伯聯合大公國: [1090, 257], 卡達: [1087, 216, 1052, 222], 巴林: [1073, 194, 1043, 209], 科威特: [1040, 160, 999, 159], 黎巴嫩: [752, 84, 807, 85], 巴勒斯坦: [736, 110, 797, 117], 約旦: [838, 138], 以色列: [742, 58, 802, 112] };
const SHORT = { 阿拉伯聯合大公國: '阿聯', 沙烏地阿拉伯: '沙烏地' }, short = n => SHORT[n] || n;
const at = n => AT[n] || [LAND[n].x, LAND[n].y + 5];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = x => x < .5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const hash = s => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0;
const memo = f => { const m = new Map(); return (...a) => { const k = a.join('|'); if (!m.has(k)) m.set(k, f(...a)); return m.get(k); }; };
const hitCtx = document.createElement('canvas').getContext('2d');

/* ---------- 國土 ---------- */
// real：拉近看小國時用真正的國土形狀，不用圓點
const geo = memo((n, real) => {
  const { d, c: dot, size } = LAND[n], c = real && d ? null : dot, p = new Path2D(d), edge = [], box = [1e9, 1e9, -1e9, -1e9];
  for (const part of d.split('M').slice(1)) { const v = part.match(/-?[\d.]+/g).map(Number), q = []; for (let i = 0; i < v.length; i += 2) q.push([v[i], v[i + 1]]);
    q.forEach((b, i) => { const a = q.at(i - 1), k = Math.ceil(dist(a, b) / 5) || 1; for (let j = 1; j <= k; j++) edge.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]); }); }
  if (c) { p.moveTo(c[0] + c[2], c[1]); p.arc(c[0], c[1], c[2], 0, 7); for (let i = 0; i < 24; i++) edge.push([c[0] + c[2] * Math.cos(i / 3.82), c[1] + c[2] * Math.sin(i / 3.82)]); }
  for (const [x, y] of edge) { box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y); }
  return { n, p, edge, box, area: Math.max(size, c ? 3.1 * c[2] ** 2 : 0), has: (x, y) => hitCtx.isPointInPath(p, x, y) };
});
// 把範圍切成格子；pad 是往外多留的距離
const grid = memo((n, real, pad) => {
  const g = geo(n, real), [x0, y0, x1, y1] = g.box, s = Math.max(x1 - x0 + 2 * pad, y1 - y0 + 2 * pad) / 56, w = Math.ceil((x1 - x0 + 2 * pad) / s) + 5, h = Math.ceil((y1 - y0 + 2 * pad) / s) + 5, pts = [], inn = [];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const p = [x0 - pad + (i - 2) * s, y0 - pad + (j - 2) * s]; if (g.has(...p)) inn.push(pts.length); pts.push(p); }
  return { g, s, w, h, pts, inn };
});
// 從哪裡打進來：有共同邊界就沿邊界推進，隔著海就從最近的海岸登陸
const reach = memo((n, by, real) => {
  const G = grid(n, real, 0), R = rng(hash(n + by)), size = Math.sqrt(G.g.area); let src;
  if (by === REBEL) { const [x0, , x1] = G.g.box, e = G.g.edge; src = [e.reduce((a, b) => (x1 - x0 > 60 ? b[0] - b[1] * .5 > a[0] - a[1] * .5 : b[1] > a[1]) ? b : a)]; }
  else { const e = LAND[by] ? geo(by, real).edge : [OUT[by]], near = G.g.edge.map(q => [q, Math.min(...e.map(p => dist(p, q)))]), gap = Math.min(...near.map(q => q[1])); src = gap < 9 ? near.filter(q => q[1] < 9).map(q => q[0]) : [near.find(q => q[1] === gap)[0]]; }
  const a = [R() * 6, R() * 6, R() * 6], k = 5.5 / size, D = G.pts.map(p => Math.min(...src.map(q => dist(p, q))) + size * .055 * (Math.sin(p[0] * k + a[0]) + Math.sin(p[1] * k * 1.3 + a[1]) + Math.sin((p[0] + p[1]) * k * 2.1 + a[2])));
  const order = [...G.inn].sort((i, j) => D[i] - D[j]);
  return { D, order, level: f => f <= 0 ? -1e6 : f >= .995 ? 1e6 : D[order[Math.floor(f * order.length)]] };
});
// 數值小於零的範圍 → 平滑的輪廓線
function contour(G, val) {
  const { w, h, s, pts } = G, next = new Map(), where = new Map(), V = (i, j) => i < 1 || j < 1 || i >= w - 1 || j >= h - 1 ? s : clamp(val[j * w + i], -4 * s, 4 * s);
  for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) {
    const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], v = c.map(q => V(...q)); if (v.every(q => q < 0) || v.every(q => q >= 0)) continue;
    const cross = []; for (let k = 0; k < 4; k++) { const m = (k + 1) % 4; if (v[k] < 0 === v[m] < 0) continue; const [a, b] = [c[k], c[m]], id = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), a[1] === b[1] ? 0 : 1].join(), t = v[k] / (v[k] - v[m]), p = pts[a[1] * w + a[0]], q = pts[b[1] * w + b[0]]; where.set(id, [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); cross.push([id, v[k] < 0]); }
    cross.forEach(([id, out], k) => { if (out) next.set(id, cross[(k + 1) % cross.length][0]); });
  }
  const loops = []; while (next.size) { let id = next.keys().next().value; const l = []; while (next.has(id)) { l.push(where.get(id)); const to = next.get(id); next.delete(id); id = to; } if (l.length > 3) loops.push(l); }
  return loops;
}
const F = v => v.toFixed(1), curve = l => { const m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], s = m(l.at(-1), l[0]); return `M${F(s[0])} ${F(s[1])}` + l.map((p, i) => { const q = m(p, l[(i + 1) % l.length]); return `Q${F(p[0])} ${F(p[1])} ${F(q[0])} ${F(q[1])}`; }).join('') + 'Z'; };
// 一國被幾方佔領：每一方的範圍
function zones(n, occ, real) {
  const G = grid(n, real, 0), full = occ.reduce((s, o) => s + o.f, 0) > .97 && occ.length > 1 && occ.every(o => o.f > .02), g = occ.map(o => { const r = reach(n, o.by, real), L = r.level(o.f); return r.D.map(d => d - L); });
  return occ.map((o, i) => { const val = g[i].map((v, k) => { let m = full ? -1e6 : v; for (let j = 0; j < g.length; j++) if (j !== i) m = Math.max(m, v - g[j][k]); return m; }); return { by: o.by, f: o.f, val, d: o.f <= 0 ? '' : contour(G, val).map(curve).join('') }; });
}
// 封鎖：沿著海岸外圍畫點線，碰到陸地的部分不畫
const blockade = memo(n => {
  const g = geo(n), pad = 15, G = grid(n, false, pad + 6), val = G.pts.map(p => g.has(...p) ? -pad : Math.min(...g.edge.map(q => dist(p, q))) - pad), rest = new Path2D(MAP.rest), others = Object.keys(LAND).filter(k => k !== n).map(k => geo(k));
  let d = ''; for (const l of contour(G, val)) { const sea = l.map(p => !hitCtx.isPointInPath(rest, ...p) && !others.some(o => o.has(...p))), from = Math.max(0, sea.indexOf(false)); let on = false; for (let i = 0; i <= l.length; i++) { const k = (from + i) % l.length, p = l[k]; if (i < l.length || sea.every(Boolean)) { if (sea[k]) d += `${on ? 'L' : 'M'}${F(p[0])} ${F(p[1])}`; on = sea[k]; } } }
  return d;
});

/* ---------- 受損 ---------- */
// 各國主要城市、港口、油氣設施（經度、緯度），受損時標在這裡
const CITY = { 摩洛哥: { 拉巴特: [-6.84, 34.02], 卡薩布蘭卡: [-7.59, 33.57], 馬拉喀什: [-8, 31.63] }, 茅利塔尼亞: { 諾克少: [-15.98, 18.08], 諾瓦迪布: [-17.04, 20.93] }, 阿爾及利亞: { 阿爾及爾: [3.06, 36.75], 奧蘭: [-.64, 35.7], 哈西邁薩烏德: [6.05, 31.68] }, 突尼西亞: { 突尼斯: [10.18, 36.8], 斯法克斯: [10.76, 34.74] }, 利比亞: { 的黎波里: [13.19, 32.89], 班加西: [20.07, 32.12], 米蘇拉塔: [15.09, 32.38], 塞卜哈: [14.43, 27.04] }, 埃及: { 開羅: [31.24, 30.04], 亞歷山大: [29.92, 31.2], 亞斯文: [32.9, 24.09] }, 蘇丹: { 喀土穆: [32.53, 15.5], 蘇丹港: [37.22, 19.62], 法希爾: [25.35, 13.63] }, 吉布地: { 吉布地市: [43.15, 11.59] }, 索馬利亞: { 摩加迪休: [45.32, 2.05], 柏培拉: [45.01, 10.44], 基斯馬尤: [42.54, -.36] }, 葛摩: { 莫洛尼: null }, 葉門: { 沙那: [44.21, 15.35], 亞丁: [45.03, 12.79], 荷台達: [42.95, 14.8] }, 沙烏地阿拉伯: { 利雅德: [46.72, 24.69], 吉達: [39.19, 21.49], 達曼: [50.1, 26.43] }, 阿曼: { 馬斯喀特: [58.41, 23.59], 薩拉拉: [54.09, 17.02] }, 阿拉伯聯合大公國: { 阿布達比: [54.37, 24.45], 杜拜: [55.27, 25.2] }, 卡達: { 杜哈: [51.53, 25.29], 拉斯拉凡: [51.55, 25.9] }, 巴林: { 麥納瑪: [50.58, 26.23] }, 科威特: { 科威特市: [47.98, 29.38] }, 伊拉克: { 巴格達: [44.37, 33.31], 巴斯拉: [47.78, 30.51], 摩蘇爾: [43.12, 36.34] }, 敘利亞: { 大馬士革: [36.29, 33.51], 阿勒坡: [37.16, 36.2], 荷姆斯: [36.72, 34.73] }, 黎巴嫩: { 貝魯特: [35.5, 33.89], 泰爾: [35.2, 33.27] }, 巴勒斯坦: { 加薩: [34.47, 31.5], 拉馬拉: [35.2, 31.9] }, 約旦: { 安曼: [35.93, 31.95], 阿卡巴: [35.01, 29.53] }, 伊朗: { 德黑蘭: [51.39, 35.69], 伊斯法罕: [51.67, 32.65], 阿巴斯港: [56.27, 27.18] }, 土耳其: { 安卡拉: [32.86, 39.93], 阿達納: [35.32, 37] }, 以色列: { 特拉維夫: [34.78, 32.08], 海法: [34.99, 32.79] } };
const HURT = ['', '輕微', '中度', '嚴重'];
const spot = memo((n, name, lv, real) => { // 一處焦痕；城市落在簡化海岸線外時，移到最近的陸地
  const G = grid(n, real, 0), R = rng(hash(n + name)), inn = G.inn.length ? G.inn.map(i => G.pts[i]) : [[LAND[n].x, LAND[n].y]], ll = CITY[n][name]; let c = ll ? [15 * ll[0] + 277.56, 634.219 - 16.1794 * ll[1]] : inn[Math.floor(R() * inn.length)];
  if (!G.g.has(...c)) c = inn.reduce((a, b) => dist(b, c) < dist(a, c) ? b : a);
  const r = clamp(Math.sqrt(G.g.area) * (real ? .07 : .055), real ? .5 : 2.6, 9) * (.62 + .24 * lv) * (ll === undefined ? .65 : 1), ring = k => curve(Array.from({ length: 14 }, (_, i) => { const q = r * k * (.66 + R() * .62); return [c[0] + Math.cos(i * .4488) * q, c[1] + Math.sin(i * .4488) * q]; }));
  return { c, r, name: ll === undefined ? '' : name, d: [ring(1.7), ring(1)] };
});
const spotsOf = (n, h, real) => h ? [...h.places, ...Array.from({ length: [0, 0, 2, 5][h.lv] }, (_, i) => `#${i}`)].map(k => ({ k, ...spot(n, k, h.lv, real) })) : [];
// 系統自己推算：哪一種戰況、誰受損多重
const TOLL = { duel: [2, 2], strike: [0, 2], shield: [0, 1], part: [1, 2], full: [1, 3], swap: [2, 2], carve: [1, 3, 1], civil: [0, 2], retake: [1, 2], fall: [1, 3], fall2: [3, 3] };

/* ---------- 戰況 ---------- */
// hurt 受損 {國:{lv,places}}；ev.dmg、ev.places 是記者團指定的受損，沒填就由系統推算
// S：here 出席、gone 已消失、occ 佔領 {國:[{by,f}]}、war 交戰 [[甲,乙]]、truce 停火線、block 封鎖 {國:誰}
const fresh = here => ({ here, gone: new Set(), occ: {}, war: [], truce: new Set(), block: {}, hurt: {} });
function after(S, { kind, a, b, c, f = .4, dmg, places }) {
  const N = { here: S.here, gone: new Set(S.gone), occ: Object.fromEntries(Object.entries(S.occ).map(([n, l]) => [n, l.map(o => ({ ...o }))])), war: [...S.war], truce: new Set(S.truce), block: { ...S.block }, hurt: { ...S.hurt } };
  const fight = (x, y) => { if (!N.war.some(w => w.includes(x) && w.includes(y))) N.war.push([x, y]); }, peace = (x, y) => { N.war = N.war.filter(w => !(w.includes(x) && (!y || w.includes(y)))); };
  const take = (n, by, k) => { if (!LAND[n]) return; let l = (N.occ[n] || []).filter(o => o.by !== by); const s = l.reduce((t, o) => t + o.f, 0); if (s + k > 1) l = l.map(o => ({ ...o, f: o.f * (1 - k) / s })).filter(o => o.f > .04); N.occ[n] = [...l, { by, f: k }]; N.truce.delete(n); };
  const leave = (n, by) => { const l = (N.occ[n] || []).filter(o => by && o.by !== by); l.length ? N.occ[n] = l : (delete N.occ[n], N.truce.delete(n)); };
  const fall = n => { if (!LAND[n]) return; N.gone.add(n); leave(n); delete N.block[n]; delete N.hurt[n]; peace(n); for (const k of Object.keys(N.occ)) leave(k, n); for (const k in N.block) if (N.block[k] === n) delete N.block[k]; };
  ({
    duel: () => fight(a, b), strike: () => fight(a, b), shield: () => fight(a, b),
    part: () => { take(b, a, f); fight(a, b); }, full: () => { take(b, a, 1); peace(b); },
    swap: () => { take(b, a, f); take(a, b, f); fight(a, b); }, carve: () => { delete N.occ[b]; take(b, a, f / 2); take(b, c, f / 2); f < .97 ? (fight(a, b), fight(c, b)) : peace(b); },
    civil: () => take(b, REBEL, f), block: () => { N.block[b] = a; },
    retake: () => { leave(b); fight(a, b); }, truce: () => { peace(a, b); for (const n of [a, b]) if (N.occ[n]) N.truce.add(n); },
    leave: () => { leave(b, a); peace(a, b); if (N.block[b] === a) delete N.block[b]; }, fix: () => { delete N.hurt[b]; }, fall: () => fall(b), fall2: () => { fall(a); fall(b); },
  })[kind]();
  const toll = TOLL[kind] || [], harm = (n, lv, pick) => { if (!lv || !LAND[n] || N.gone.has(n)) return; const o = S.hurt[n], all = Object.keys(CITY[n]), R = rng(hash(n + kind)), k = Math.max(1, Math.round(all.length * lv / 3)), mix = [...all].sort((p, q) => hash(p + kind) - hash(q + kind));
    N.hurt[n] = { lv: pick ? lv : Math.min(3, Math.max(lv, o ? o.lv + 1 : 0)), places: [...new Set([...(o?.places || []), ...(pick?.length ? pick : mix.slice(0, k))])] }; };
  harm(a, toll[0]); harm(c, toll[2]); dmg === undefined ? harm(b, toll[1], places?.length ? places : undefined) : harm(b, dmg, places || []);
  return N;
}

const TURN = { retake: 0, truce: 0, leave: 0, fix: 0, fall: 2, fall2: 2 };
// 牽涉到已消失國家的場次不算
const valid = (S, evs) => evs.filter(e => { const l = ['civil', 'fix'].includes(e.kind) ? [e.b] : e.kind === 'carve' ? [e.a, e.b, e.c] : [e.a, e.b]; return KIND[e.kind] && LAND[e.b] && new Set(l).size === l.length && !l.some(n => S.gone.has(n) || !(LAND[n] || OUT[n])); });
const afterAll = (S, evs) => valid(S, evs).map((e, i) => [e, TURN[e.kind] ?? 1, i]).sort((x, y) => x[1] - y[1] || x[2] - y[2]).reduce((N, [e]) => after(N, e), S);

// 戰況的名稱和一句話說明；第二格是分類
const KIND = { duel: ['互相攻擊', '攻擊', (a, b) => `${a}與${b}互相砲擊`], strike: ['單方攻擊', '攻擊', (a, b) => `${a}攻擊${b}`], shield: ['防空攔截', '攻擊', (a, b) => `${b}攔下${a}的多數飛彈`], civil: ['內戰', '攻擊', (a, b) => `${b}爆發內戰`], block: ['封鎖海岸', '攻擊', (a, b) => `${a}封鎖${b}海岸`],
  part: ['佔領一部分', '佔領', (a, b) => `${a}佔領${b}部分領土`], full: ['佔領全國', '佔領', (a, b) => `${a}佔領${b}全境`], swap: ['互相佔領', '佔領', (a, b) => `${a}與${b}互相佔領對方領土`], carve: ['兩國瓜分', '佔領', (a, b, c) => `${a}和${c}瓜分${b}`],
  retake: ['收復失土', '結束', (a, b) => `${b}收復被${a}佔領的領土`], truce: ['停火', '結束', (a, b) => `${a}與${b}停火`], leave: ['撤軍', '結束', (a, b) => `${a}從${b}撤軍`], fix: ['重建', '結束', (a, b) => `${b}完成重建`], fall: ['國家滅亡', '結束', (a, b) => `${b}滅亡，從地圖上消失`], fall2: ['兩國都滅亡', '結束', (a, b) => `${a}與${b}同時滅亡`] };
const say = e => KIND[e.kind][2](short(e.a), short(e.b), short(e.c || ''));

/* ---------- 畫地圖 ---------- */
const view = (S, more = []) => [...S.here, ...more].some(n => LAND[n]?.extra && !S.gone.has(n)) ? [0, -20, 1240, 680] : [0, 0, MAP.w, 660];
const arc = (p, q, k = .24) => { const L = dist(p, q) || 1; let nx = (q[1] - p[1]) / L, ny = -(q[0] - p[0]) / L; if (ny > 0 || (Math.abs(ny) < .2 && nx < 0)) nx = -nx, ny = -ny; return [(p[0] + q[0]) / 2 + nx * L * k, (p[1] + q[1]) / 2 + ny * L * k]; };
const textW = s => s.length * 8.7 + 4;
function tagFor(S, n, real) { // 佔領區的字：放得進去就寫在裡面，放不下就寫在國名下面
  const sub = [], out = [], occ = S.occ[n] || [];
  if (occ.length) { const G = grid(n, real, 0), names = Object.keys(LAND).filter(k => !S.gone.has(k)).map(k => { const [x, y] = at(k); return [x, y, textW(short(k))]; }), Z = zones(n, occ, real);
    for (const z of Z) { const who = short(z.by), verb = z.by === REBEL ? '控制' : '佔領', ok = (x, y) => { const i = Math.round((x - G.pts[0][0]) / G.s), j = Math.round((y - G.pts[0][1]) / G.s), k = j * G.w + i; return i >= 0 && j >= 0 && i < G.w && j < G.h && G.g.has(x, y) && z.val[k] < 0; };
      const mine = G.inn.filter(i => z.val[i] < 0).map(i => G.pts[i]), c = [0, 1].map(k => mine.reduce((s, p) => s + p[k], 0) / (mine.length || 1)); let best = null;
      if (z.f < .97 || occ.length > 1) for (const say of [[who + verb], [who, verb], ...(who.length > 3 ? [[who.slice(0, 3), who.slice(3), verb]] : [])]) { const w = Math.max(...say.map(textW)) * .92, h = say.length * 9; if (best) break;
        for (const [x, y] of mine) { if (![[-w, 0], [w, 0], [-w, -h], [w, -h], [-w, h], [w, h]].every(([i, j]) => ok(x + i, y + j)) || names.some(([i, j, p, q, k]) => Math.abs(i - x) < w + (k || p) && Math.abs(j + 2 - y) < h + 18)) continue; const s = dist([x, y], c); if (!best || s < best.s) best = { s, x, y: y + 5 - (say.length - 1) * 8, say }; } }
      best ? out.push(best) : sub.push(who + verb); } }
  if (S.block[n]) sub.push(`${short(S.block[n])}封鎖`);
  if (S.hurt[n] && !(AT[n]?.[2] && LAND[n].size < 900)) sub.push(`受損${HURT[S.hurt[n].lv]}`);
  return { sub, out };
}
function mapSvg(S, { focus = [], next = null, real = false, look = n => S.here.has(n) ? 'here' : '', attr = () => '', tip = n => n } = {}) {
  const on = new Set([...focus, ...Object.keys(S.occ), ...Object.values(S.occ).flat().map(o => o.by), ...S.war.flat(), ...Object.keys(S.block), ...Object.values(S.block), ...Object.keys(S.hurt)]);
  const all = Object.keys(LAND).filter(n => !S.gone.has(n) && (!LAND[n].extra || S.here.has(n) || on.has(n))), body = n => `${LAND[n].d ? `<path d="${LAND[n].d}"/>` : ''}${LAND[n].c ? `<circle cx="${LAND[n].c[0]}" cy="${LAND[n].c[1]}" r="${LAND[n].c[2]}"/>` : ''}`;
  const hit = [...new Set([...Object.keys(S.occ), ...(next ? Object.keys(next.occ) : [])])].filter(n => all.includes(n)), T = {}, T2 = {}; for (const n of all) { T[n] = tagFor(S, n); if (next && !next.gone.has(n)) T2[n] = tagFor(next, n); }
  const changed = n => next && JSON.stringify(T[n]) !== JSON.stringify(T2[n]);
  const shape = n => `<g class="land ${look(n)}" data-n="${n}"${attr(n)}><title>${tip(n)}</title>${body(n)}</g>`;
  const occ = n => { const l = [...(S.occ[n] || [])]; for (const o of next?.occ[n] || []) if (!l.some(q => q.by === o.by)) l.push({ by: o.by, f: 0 }); const i = all.indexOf(n); return `<g class="occ ${S.truce.has(n) ? 'truce' : ''} ${/moved/.test(look(n)) ? 'flip' : ''}" data-o="${n}" clip-path="url(#cut${i})">${zones(n, l, real).map((z, k) => `<path class="zone" data-by="${z.by}" d="${z.d}" fill="url(#hatch${k % 3})"/><path class="front" data-by="${z.by}" d="${z.d}"/>`).join('')}</g>`; };
  const burnt = [...new Set([...Object.keys(S.hurt), ...Object.keys(next?.hurt || {})])].filter(n => all.includes(n)), burn = n => { const old = spotsOf(n, S.hurt[n], real), to = next ? spotsOf(n, next.hurt[n], real) : old, new_ = to.filter(s => !old.some(o => o.k === s.k));
    return `<g class="hurt" data-h="${n}" clip-path="url(#cut${all.indexOf(n)})">${[...old.map(s => [s, next && !next.hurt[n] ? 'mend' : '']), ...new_.map(s => [s, 'hit'])].map(([s, k]) => `<g class="${k}" data-k="${s.k}"><path class="ash" d="${s.d[0]}"/><path class="char" d="${s.d[1]}"/></g>`).join('')}</g>${next ? to.filter(s => s.name && LAND[n].size > 900 && !(Math.abs(s.c[0] - LAND[n].x) < 42 && s.c[1] - LAND[n].y > -22 && s.c[1] - LAND[n].y < 26)).map(s => `<text class="place" data-p="${n}" x="${F(s.c[0])}" y="${F(s.c[1])}" dy="1.5em">${s.name}</text>`).join('') : ''}`; };
  const cuts = [...new Set([...hit, ...burnt])].map(n => `<clipPath id="cut${all.indexOf(n)}">${body(n)}</clipPath>`).join('');
  const name = n => { const big = LAND[n].size >= 9000; if (!big && !S.here.has(n) && !on.has(n)) return ''; const [x, y, lx, ly] = at(n), w = textW(short(n)), s = lx > x ? 1 : -1, side = lx && LAND[n].size < 900, tx = side ? x + s * w : x, pin = side ? ` style="text-anchor:${s > 0 ? 'end' : 'start'}"` : '', line = (l, k) => side ? (l.length ? `<tspan class="sub ${k}">${s > 0 ? l.join('、') + '　' : '　' + l.join('、')}</tspan>` : '') : l.map(t => `<tspan x="${x}" dy="1.2em" class="sub ${k}">${t}</tspan>`).join('');
    return `<g data-t="${n}"${lx ? ` class="far" data-at="${lx} ${ly}"` : ''}>${lx ? `<path class="lead" d="M${x + s * (w + 2)} ${y - 6}L${lx} ${ly}"/>` : ''}<text x="${tx}" y="${y}"${pin} class="${look(n) || (on.has(n) ? 'here' : '')}">${side && s > 0 ? line(T[n].sub, changed(n) ? 'old' : '') + short(n) : short(n) + line(T[n].sub, changed(n) ? 'old' : '')}</text>${changed(n) && T2[n]?.sub.length ? `<text x="${side ? x - s * (w + 2) : x}" y="${y}"${side ? ` style="text-anchor:${s > 0 ? 'end' : 'start'}"` : ''} class="here soon">${side ? '' : '<tspan class="ghost">​</tspan>'}${line(T2[n].sub, '')}</text>` : ''}</g>`; };
  const note = (n, t, k) => t.out.map(({ x, y, say }) => `<text x="${F(x)}" y="${F(y)}" class="here zonename ${k}" data-z="${n}">${say.map((s, i) => `<tspan x="${F(x)}" dy="${i * 1.15}em">${s}</tspan>`).join('')}</text>`).join('');
  const point = n => LAND[n] ? [LAND[n].x, LAND[n].y - 6] : OUT[n], wars = S.war.map(([a, b]) => { const p = point(a), q = point(b), m = arc(p, q); return `<path class="warline" data-w="${a}|${b}" d="M${p}Q${m.map(F)} ${q}"/>`; }).join('');
  const hatch = (i, r) => `<pattern id="hatch${i}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(${r})"><rect width="6" height="6" class="tint"/><rect width="1.5" height="6" class="ink"/></pattern>`;
  return `<svg class="map" viewBox="${view(S, focus).join(' ')}" role="group" aria-label="阿拉伯國家聯盟地圖"><defs><filter id="edgeblur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="34"/></filter><mask id="edge" maskUnits="userSpaceOnUse" x="0" y="0" width="${MAP.w}" height="660"><rect x="76" y="70" width="${MAP.w - 152}" height="520" fill="#fff" filter="url(#edgeblur)"/></mask>${hatch(0, 45)}${hatch(1, -45)}${hatch(2, 90)}<radialGradient id="burn"><stop offset=".1" class="b0"/><stop offset=".55" class="b1"/><stop offset="1" class="b2"/></radialGradient>${cuts}</defs><g mask="url(#edge)"><path class="rest" d="${MAP.rest}"/></g><g class="lands">${[...all].sort((a, b) => !!look(a) - !!look(b) || LAND[b].size - LAND[a].size).map(shape).join('')}</g><g class="occs">${hit.map(occ).join('')}</g><g class="hurts">${burnt.map(burn).join('')}</g><g class="blocks">${Object.keys(S.block).map(n => `<path class="blockade" data-b="${n}" d="${blockade(n)}"/>`).join('')}${next ? Object.keys(next.block).filter(n => !S.block[n]).map(n => `<path class="blockade soon" d="${blockade(n)}"/>`).join('') : ''}</g><g class="wars">${wars}</g><g class="names" aria-hidden="true">${all.map(name).join('')}${all.map(n => note(n, T[n], changed(n) ? 'old' : '') + (changed(n) && T2[n] ? note(n, T2[n], 'soon') : '')).join('')}</g></svg>`;
}

/* ---------- 動畫 ---------- */
const War = (() => {
  // 把國土切成碎片
  function shards(g, R, from) {
    const d = Math.sqrt(g.area / clamp(g.area / 300, 14, 90)), [x0, y0, x1, y1] = g.box, s = [];
    for (let y = y0 - d / 2; y < y1 + d; y += d) for (let x = x0 - d / 2; x < x1 + d; x += d) s.push([x + (R() - .5) * d * .9, y + (R() - .5) * d * .9]);
    return s.map(c => {
      let q = [[c[0] - 2 * d, c[1] - 2 * d], [c[0] + 2 * d, c[1] - 2 * d], [c[0] + 2 * d, c[1] + 2 * d], [c[0] - 2 * d, c[1] + 2 * d]];
      for (const o of s) { if (o === c || dist(o, c) > 4 * d) continue;
        const nx = o[0] - c[0], ny = o[1] - c[1], m = (o[0] ** 2 - c[0] ** 2 + o[1] ** 2 - c[1] ** 2) / 2, f = p => p[0] * nx + p[1] * ny - m, r = [];
        q.forEach((b, i) => { const a = q.at(i - 1), fa = f(a), fb = f(b); if (fa * fb < 0) { const t = fa / (fa - fb); r.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]); } if (fb <= 0) r.push(b); }); q = r; }
      const p = new Path2D(); q.forEach((a, i) => i ? p.lineTo(...a) : p.moveTo(...a)); p.closePath();
      return { c, p, far: dist(c, from), a: Math.atan2(c[1] - from[1], c[0] - from[0]), spin: (R() - .5) * 1.1, late: R() * .22, d };
    });
  }
  // 整場先排好：每一發何時、從哪到哪。畫面只看時間，任何一格都能單獨畫
  const inEv = ({ kind, a, b, c }) => [...(['civil', 'fix'].includes(kind) ? [] : [a]), b, ...(kind === 'carve' ? [c] : [])];
  function plan(S, N, evs, seed) {
    const many = evs.length, R = rng(seed), pick = l => l[Math.floor(R() * l.length)], all = [...new Set(evs.flatMap(inEv))], inMap = all.filter(n => LAND[n]), VB = view(S, all), r = VB[2] / VB[3];
    const wide = ns => { const q = ns.map(n => geo(n).box), u = [0, 1, 2, 3].map(i => (i < 2 ? Math.min : Math.max)(...q.map(o => o[i]))); if (all.includes('衣索比亞')) { u[1] = Math.min(u[1], 440); u[3] = Math.max(u[3], 510); u[0] = Math.min(u[0], 820); u[2] = Math.max(u[2], 900); } return u; }, u = wide(inMap), pad = inMap.length < 2 ? 1.9 : 1.4, w = Math.max((u[2] - u[0]) * pad, (u[3] - u[1]) * pad * r, VB[2] / 9), real = w < VB[2] / 4;
    let cam = VB; if (w < VB[2] * .86) { const h = w / r; cam = [clamp((u[0] + u[2] - w) / 2, VB[0], VB[0] + VB[2] - w), clamp((u[1] + u[3] - h) / 2, VB[1], VB[1] + VB[3] - h), w, h]; }
    const core = memo(n => { const G = grid(n, real, 0), l = G.inn.map(i => G.pts[i]), m = Math.min(8, Math.sqrt(G.g.area) * .07), k = l.filter(([x, y]) => G.g.has(x - m, y) && G.g.has(x + m, y) && G.g.has(x, y - m) && G.g.has(x, y + m)); return k.length > 5 ? k : l.length ? l : [[LAND[n].x, LAND[n].y]]; });
    const mid = n => LAND[n] ? [0, 1].map(i => core(n).reduce((s, p) => s + p[i], 0) / core(n).length) : OUT[n];
    const edge = (n, to) => { // 不在地圖上的國家：從畫面邊緣飛進來
      const o = OUT[n]; if (n === '衣索比亞') return o; const q = [o[0] + (R() - .5) * 240, o[1] + (R() - .5) * 120], m = 24; let t = 1; for (const i of [0, 1]) { const d = q[i] - to[i]; if (d < 0) t = Math.min(t, (cam[i] - m * cam[2] / VB[2] - to[i]) / d); if (d > 0) t = Math.min(t, (cam[i] + cam[i + 2] + m * cam[2] / VB[2] - to[i]) / d); } return [to[0] + (q[0] - to[0]) * t, to[1] + (q[1] - to[1]) * t]; };
    const sites = memo((n, to) => { const o = mid(to), l = [...core(n)].sort((p, q) => dist(p, o) - dist(q, o)).slice(0, Math.max(8, core(n).length * .45)), g = Math.sqrt(geo(n, real).area) * .16, k = []; for (const p of l) if (k.length < 5 && k.every(q => dist(p, q) > g)) k.push(p); return k; });
    const from = (n, to, q) => LAND[n] ? pick(sites(n, to)) : edge(n, q);
    // 佔領範圍怎麼變
    const moves = []; for (const n of new Set([...Object.keys(S.occ), ...Object.keys(N.occ)])) { if (N.gone.has(n)) continue; const o = S.occ[n] || [], e = N.occ[n] || []; for (const by of new Set([...o, ...e].map(q => q.by))) { const f0 = o.find(q => q.by === by)?.f || 0, f1 = e.find(q => q.by === by)?.f || 0; if (f0 !== f1) moves.push({ n, by, f0, f1, quiet: evs.some(e => e.kind === 'leave' && e.b === n && e.a === by) }); } }
    const held = (m, t, push = m.quiet ? [1.4, 4.2] : [2.1, 6.4]) => m.f0 + (m.f1 - m.f0) * ease(clamp((t - push[0]) / (push[1] - push[0])));
    const line = (n, by, t, lo, hi) => { const m = moves.find(q => q.n === n && q.by === by), G = grid(n, real, 0), o = reach(n, by, real).order, k = m ? held(m, t) : (S.occ[n] || []).find(q => q.by === by)?.f || 0; return G.pts[o[Math.floor(clamp(k + lo + R() * (hi - lo), 0, .999) * o.length)]]; };
    const shots = [], fire = (t, p, q, cut) => { const L = dist(p, q), m = arc(p, q, .2 + R() * .16); shots.push({ p, q, m, t, d: .75 + clamp(L / 700) * .75, cut }); };
    const marks = memo(y => { const o = spotsOf(y, S.hurt[y], real).map(s => s.k); return spotsOf(y, N.hurt[y], real).filter(s => !o.includes(s.k)); });
    const shoot = (x, y, t, cut) => { if (!LAND[y]) [x, y] = [y, x]; const m = !cut && R() < .5 && marks(y).length ? pick(marks(y)).c : null, q = m || (moves.some(m => m.n === y && m.by === x) && line(y, x, t, 0, .22)) || pick(core(y)); fire(t, from(x, y, q), q, cut); };
    const thin = many < 3 ? 1 + (many - 1) * .35 : many * .5, run = (t0, t1, gap, go) => { for (let t = t0 + R() * .3 * (many > 1); t < t1; t += gap * thin * (.75 + R() * .5)) go(t); }; // 場次多就每場少打幾發，總量不會塞爆畫面
    for (const { kind, a, b, c } of evs) ({
      duel: () => run(1.1, 6, .19, t => R() < .5 ? shoot(a, b, t) : LAND[a] ? shoot(b, a, t) : shoot(a, b, t)),
      strike: () => run(1.1, 6, .24, t => shoot(a, b, t)),
      shield: () => run(1.1, 6, .3, t => shoot(a, b, t, R() < .82 ? .58 + R() * .14 : 0)),
      part: () => run(1.1, 6.3, .2, t => R() < .74 || !LAND[a] ? shoot(a, b, t) : shoot(b, a, t)),
      full: () => run(1.1, 6.3, .17, t => R() < .86 || !LAND[a] ? shoot(a, b, t) : shoot(b, a, t)),
      swap: () => run(1.1, 6.3, .18, t => R() < .5 ? shoot(a, b, t) : shoot(b, a, t)),
      carve: () => run(1.1, 6.3, .17, t => { const k = R(); k < .42 ? shoot(a, b, t) : k < .84 ? shoot(c, b, t) : LAND[a] ? shoot(b, a, t) : shoot(a, b, t); }),
      civil: () => run(1.1, 6.3, .22, t => { const x = line(b, REBEL, t, -.5, -.02), y = line(b, REBEL, t, .05, .55); R() < .5 ? fire(t, x, y) : fire(t, y, x); }),
      retake: () => run(1.1, 6.2, .2, t => { const o = (S.occ[b] || [])[0]?.by || a, x = line(b, o, t, -.35, 0), y = line(b, o, t, .04, .5); R() < .78 ? fire(t, y, x) : fire(t, x, y); }),
      truce: () => run(1.1, 2.6, .26, t => R() < .5 || !LAND[a] ? shoot(a, b, t) : shoot(b, a, t)),
      block: () => {}, leave: () => {}, fix: () => {},
      fall: () => run(1.1, 6, .17, t => R() < (t < 3 ? .6 : .8) || !LAND[a] ? shoot(a, b, t) : shoot(b, a, t)),
      fall2: () => run(1.1, 6, .17, t => R() < .5 ? shoot(a, b, t) : LAND[a] ? shoot(b, a, t) : shoot(a, b, t)),
    })[kind]();
    const falls = [...N.gone].filter(n => !S.gone.has(n)).map(n => { const g = geo(n, real), at0 = pick(core(n)), e = evs.find(e => /^fall/.test(e.kind) && [e.a, e.b].includes(n)), by = n === e.a ? e.b : e.a; for (let k = 0; k < 6; k++) { const q = [at0[0] + (R() - .5) * 10 * cam[2] / VB[2], at0[1] + (R() - .5) * 10 * cam[2] / VB[2]]; fire(5.7 + k * .09, from(by, n, q), q); } const s = shards(g, R, at0); return { n, g, from: at0, s, max: Math.max(...s.filter(x => g.has(...x.c)).map(x => x.far), 1), t: 7.35 }; });
    const end = falls.length ? 10.4 : Math.max(...evs.map(e => ({ truce: 5.6, leave: 5.4, block: 4.8, fix: 4.8 })[e.kind] || 8.1));
    const scars = {}; for (const n of Object.keys(N.hurt)) marks(n).forEach((m, i) => { scars[n + m.k] = Math.min(...shots.filter(s => !s.cut && dist(s.q, m.c) < Math.max(m.r, 2)).map(s => s.t + s.d), 3.2 + i * .35); });
    return { scars, VB, cam, real, moves, held, shots, falls, end, total: end + 1.1, lands: inMap };
  }
  function play(box, S, ev, { seed = 7, done, paint = {} } = {}) { // ev 可以是一場，也可以是同時開打的好幾場
    const evs = valid(S, [].concat(ev)), N = afterAll(S, evs), W = plan(S, N, evs, seed), names = W.lands;
    box.innerHTML = mapSvg(S, { ...paint, focus: names, next: N, real: W.real }) + '<canvas></canvas>';
    const svg = box.querySelector('svg'), cv = box.querySelector('canvas'), x = cv.getContext('2d'), VB = W.VB, dark = getComputedStyle(document.documentElement).colorScheme.includes('dark');
    const C = dark ? { dot: '#d8d4cd', body: '#e9e5de', nose: '#8d8881', edge: '#26221d', fire: '255,170,90', line: '#f1ece3' } : { dot: '#6b665f', body: '#5c5751', nose: '#2f2b27', edge: '#ffffff', fire: '214,112,30', line: '#3a352f' };
    const el = n => svg.querySelector(`[data-n="${n}"]`), tx = n => svg.querySelector(`[data-t="${n}"]`), fill = n => getComputedStyle(el(n).querySelector('path,circle')).fill, fills = Object.fromEntries(W.falls.map(f => [f.n, fill(f.n)]));
    svg.classList.add('warring'); svg.classList.toggle('close', W.real);
    const near = [...svg.querySelectorAll('.far')].map(g => [g, g.dataset.at]), hatch = [...svg.querySelectorAll('pattern')].map(p => [p, p.getAttribute('patternTransform')]), soon = svg.querySelectorAll('.soon'), old = svg.querySelectorAll('.old'), dpr = Math.min(2, devicePixelRatio || 1);
    const moving = [...new Set(W.moves.map(m => m.n))].map(n => [n, svg.querySelector(`[data-o="${n}"]`), [...new Set([...(S.occ[n] || []), ...(N.occ[n] || [])].map(o => o.by))]]);
    const ended = [...svg.querySelectorAll('.warline')].filter(e => !N.war.some(w => w.join('|') === e.dataset.w)), places = svg.querySelectorAll('.place'), mend = svg.querySelectorAll('.mend'), hits = [...svg.querySelectorAll('.hit')].map(e => [e, W.scars[e.parentNode.dataset.h + e.dataset.k] ?? 3]);
    function frame(t) {
      const z = ease(clamp(t / 1)) * (1 - ease(clamp((t - W.end) / 1))), v = VB.map((q, i) => q + (W.cam[i] - q) * z), cw = svg.clientWidth, ch = svg.clientHeight, u = v[2] / cw, k = clamp(cw / 760, .62, 2.2), px = u * k, zf = (v[2] / VB[2]) ** .8; // px：一個螢幕像素等於多少地圖單位
      svg.setAttribute('viewBox', v.join(' ')); box.style.setProperty('--z', zf); box.style.setProperty('--m', `${(5 * z * (1 - W.cam[2] / VB[2])).toFixed(2)}%`);
      for (const [g, p] of near) g.setAttribute('transform', `translate(${p}) scale(${zf}) translate(${p.split(' ').map(q => -q).join(' ')})`); // 國名跟著靠近國土
      for (const [p, r] of hatch) p.setAttribute('patternTransform', `${r} scale(${zf})`);
      for (const [n, g, bys] of moving) { const l = bys.map(by => { const m = W.moves.find(q => q.n === n && q.by === by); return { by, f: m ? W.held(m, t) : S.occ[n].find(o => o.by === by).f }; }); zones(n, l, W.real).forEach(q => g.querySelectorAll(`[data-by="${q.by}"]`).forEach(e => e.setAttribute('d', q.d))); }
      const show = clamp((t - W.end + 1.6) / .6), fade = 1 - clamp((t - 1.2) / .6); soon.forEach(e => e.style.opacity = show); old.forEach(e => e.style.opacity = fade);
      const near_ = W.cam[2] < VB[2] * .72 ? clamp(z * 1.4 - .4) : 0; places.forEach(e => e.style.opacity = near_ * clamp((t - 4) / .6)); hits.forEach(([e, at]) => e.style.opacity = clamp((t - at) / .35)); mend.forEach(e => e.style.opacity = 1 - clamp((t - 1.6) / 2));
      if (t > 3.4) svg.querySelectorAll('.occ').forEach(g => N.truce.has(g.dataset.o) && g.classList.add('truce'));
      ended.forEach(e => e.style.opacity = fade * .8);
      if (cv.width !== Math.round(cw * dpr)) { cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr); }
      x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv.width, cv.height);
      const s0 = dpr / u; x.setTransform(s0, 0, 0, s0, -v[0] * s0, -v[1] * s0); x.lineCap = x.lineJoin = 'round';
      const on = clamp((t - .4) / .5) * (1 - clamp((t - W.end + .2) / .8));
      // 交戰國的國界亮一點
      for (const n of W.lands) { if (W.falls.some(f => f.n === n && t >= f.t - .35)) continue; x.strokeStyle = C.line; for (const [m, q] of [[6, .07], [1.3, .75]]) { x.globalAlpha = on * q; x.lineWidth = m * u; x.stroke(geo(n, W.real).p); } }
      // 國家碎掉
      for (const f of W.falls) { const gone = t >= f.t - .35; el(f.n).style.visibility = gone ? 'hidden' : ''; const o = svg.querySelector(`[data-o="${f.n}"]`); if (o) o.style.visibility = gone ? 'hidden' : ''; svg.querySelectorAll(`[data-h="${f.n}"],[data-p="${f.n}"]`).forEach(e => e.style.visibility = gone ? 'hidden' : ''); const nm = tx(f.n); if (nm) nm.style.opacity = 1 - clamp((t - f.t - .5) / .7); svg.querySelectorAll(`[data-z="${f.n}"]`).forEach(e => e.style.opacity = 1 - clamp((t - f.t + .3) / .4)); if (!gone) continue;
        const still = new Path2D(); for (const s of f.s) { s.e = t - f.t - s.far / f.max * 1.5 - s.late; if (s.e < 0) still.addPath(s.p); }
        x.save(); x.clip(still); x.globalAlpha = 1; x.fillStyle = fills[f.n]; x.fill(f.g.p); x.strokeStyle = C.line; x.lineWidth = 1.3 * u; x.stroke(f.g.p); x.restore();
        x.save(); x.clip(f.g.p); x.strokeStyle = C.line; x.lineWidth = .9 * u; for (const s of f.s) if (s.e < 0 && s.e > -.45) { x.globalAlpha = 1 + s.e / .45; x.stroke(s.p); } x.restore();
        for (const s of f.s) { const p = s.e / 1.05; if (p < 0 || p >= 1) continue; const go = s.d * 1.5;
          x.save(); x.translate(s.c[0] + Math.cos(s.a) * go * p, s.c[1] + Math.sin(s.a) * go * p + go * p * p * .9); x.rotate(s.spin * p); x.scale(1 - .45 * p, 1 - .45 * p); x.translate(-s.c[0], -s.c[1]);
          x.clip(s.p); x.clip(f.g.p); x.globalAlpha = (1 - p) ** 1.3; x.fillStyle = fills[f.n]; x.fill(f.g.p); x.fillStyle = `rgba(${C.fire},${.3 * (1 - p)})`; x.fill(f.g.p); x.globalAlpha = (1 - p) ** 1.5 * .8; x.strokeStyle = C.line; x.lineWidth = 1.4 * u; x.stroke(s.p); x.restore(); } }
      for (const s of W.shots) { const q = (t - s.t) / s.d; if (q < 0) continue; const stop = s.cut || 1, hit = s.t + s.d * stop, a = t - hit;
        const P = (w, S = s) => [(1 - w) ** 2 * S.p[0] + 2 * w * (1 - w) * S.m[0] + w * w * S.q[0], (1 - w) ** 2 * S.p[1] + 2 * w * (1 - w) * S.m[1] + w * w * S.q[1]];
        trail(P, dist(s.p, s.m) + dist(s.m, s.q), Math.min(q, stop), s, t, px);
        if (a < 0) { rocket(P, q, px, 1); }
        if (s.cut) { const h = P(stop), g = { p: s.q, q: h, m: arc(s.q, h, .12), t: hit - .55, d: .55 }, w = (t - g.t) / g.d, Q = e => P(e, g); if (w > 0) { trail(Q, dist(g.p, h) * 1.05, Math.min(1, w), g, t, px * .8); if (w < 1) rocket(Q, w, px * .75, 1); } if (a >= 0 && a < .8) burst(h, a, px, .7); continue; }
        if (a < 0) continue; if (a < 1) burst(s.q, a, px, 1);
        const f = W.falls.find(e => e.g.has(...s.q)), left = f ? 1 - clamp((t - f.t - dist(s.q, f.from) / f.max * 1.5) / .3) : 1, e = 3.2 * px; // 落點的叉叉；國土碎掉就一起消失
        x.globalAlpha = clamp(a / .15) * on * left * .7; x.strokeStyle = C.line; x.lineWidth = 1.1 * px; x.beginPath(); x.moveTo(s.q[0] - e, s.q[1] - e); x.lineTo(s.q[0] + e, s.q[1] + e); x.moveTo(s.q[0] + e, s.q[1] - e); x.lineTo(s.q[0] - e, s.q[1] + e); x.stroke(); }
      x.globalAlpha = 1;
    }
    // 灰色點狀拖尾：越靠近火箭越大越亮，落地後從尾端開始淡掉
    function trail(P, L, q, s, t, px) { const n = Math.max(6, Math.round(L / (5.6 * px))); x.fillStyle = C.dot; for (let i = 1; i < n; i++) { const w = i / n; if (w > q) break; const age = t - s.t - w * s.d, al = clamp(1 - age / 1.5); if (!al) continue; const c = P(w); x.globalAlpha = al * .9; x.beginPath(); x.arc(c[0], c[1], (.65 + 1.05 * al) * px, 0, 7); x.fill(); } }
    function rocket(P, q, px, al) { const c = P(q), e = P(Math.min(1, q + .01)), b = P(Math.max(0, q - .01)); x.save(); x.translate(...c); x.rotate(Math.atan2(e[1] - b[1], e[0] - b[0])); x.scale(px * 1.15, px * 1.15); x.globalAlpha = al;
      x.fillStyle = `rgba(${C.fire},.9)`; x.beginPath(); x.moveTo(-7, -1.5); x.lineTo(-12 - 2 * Math.sin(q * 90), 0); x.lineTo(-7, 1.5); x.fill();
      const fins = new Path2D('M-7-2L-10.5-5.2L-7.5-5.2L-2.5-2ZM-7 2L-10.5 5.2L-7.5 5.2L-2.5 2Z'), body = new Path2D('M-7.5-2.3H3.5Q8 -1.9 10.5 0Q8 1.9 3.5 2.3H-7.5Z'), nose = new Path2D('M3.5-2.3Q8-1.9 10.5 0Q8 1.9 3.5 2.3Z');
      x.strokeStyle = C.edge; x.lineWidth = 1.4; x.stroke(fins); x.stroke(body); x.fillStyle = C.nose; x.fill(fins); x.fillStyle = C.body; x.fill(body); x.fillStyle = C.nose; x.fill(nose); x.restore(); }
    function burst(c, a, px, k) { const al = (1 - a) ** 1.5, r = (6 + 15 * Math.sqrt(a)) * px * k, g = x.createRadialGradient(...c, 0, ...c, r); g.addColorStop(0, `rgba(${C.fire},${.85 * al})`); g.addColorStop(.4, `rgba(${C.fire},${.35 * al})`); g.addColorStop(1, `rgba(${C.fire},0)`); x.globalAlpha = 1; x.fillStyle = g; x.beginPath(); x.arc(...c, r, 0, 7); x.fill();
      x.fillStyle = C.dot; for (let i = 0; i < 8; i++) { const h = i * .785 + c[0], d = r * (.5 + .7 * a); x.globalAlpha = al * .8; x.beginPath(); x.arc(c[0] + Math.cos(h) * d, c[1] + Math.sin(h) * d, 1.1 * px * k, 0, 7); x.fill(); } }
    let last = null, t = 0, stop = false;
    const finish = () => { if (stop) return; stop = true; box.style.cssText = ''; done?.(N); };
    const tick = now => { if (stop) return; t += Math.min(.25, (now - (last ?? now)) / 1000); last = now; if (t >= W.total || !svg.clientWidth) return finish(); frame(t); requestAnimationFrame(tick); };
    return { W, N, frame, finish, start() { matchMedia('(prefers-reduced-motion:reduce)').matches ? finish() : requestAnimationFrame(tick); } };
  }
  return { play };
})();
return { LAND, OUT, CITY, HURT, KIND, short, say, fresh, afterAll, valid, mapSvg, play: War.play };
})();
