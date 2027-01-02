// 投影「場上狀況」：戰況地圖、各地局勢、正在發言的國家放在同一頁；主持台上方多一排按鈕，直接選投影畫面。
// 只在 chair.html 使用，需要的函式由它在 Field.start 交過來。戰況的規則和總覽地圖相同（home.js 的 cleanWars、warState）。
window.Field = (() => {
  document.head.insertAdjacentHTML("beforeend", `<style>
.pwar{height:100%;min-height:0;display:flex;flex-direction:column;gap:1.4vh;color-scheme:dark;--ink:#f6f2ec;--mute:#aca397}
.pwar .phd{flex:none}
.pwg{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,2.2fr) minmax(0,1fr);gap:2vw}
.pwg.solo{grid-template-columns:minmax(0,1fr)}.pwg.solo aside{display:none}
.pwm{container-type:size;display:grid;place-items:center;min-height:0}
.pwm .mapwrap{width:min(100cqw,141.5cqh);position:relative;overflow:hidden;-webkit-mask:linear-gradient(90deg,transparent,#000 var(--m,0%),#000 calc(100% - var(--m,0%)),transparent),linear-gradient(transparent,#000 var(--m,0%),#000 calc(100% - var(--m,0%)),transparent);-webkit-mask-composite:source-in;mask-composite:intersect}
.pwar canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.pwar .map{display:block;width:100%;height:auto}.pwar .map .rest{fill:#ffffff0d}
.pwar .land :is(path,circle){fill:#ffffff21;stroke:#ffffff4d;stroke-width:1.1;vector-effect:non-scaling-stroke}
.pwar .land.here :is(path,circle){fill:#e4b6734d}
.pwar .names text{text-anchor:middle;font-size:calc(23px*var(--z,1));font-weight:600;fill:var(--ink);opacity:.6;paint-order:stroke;stroke:#000a;stroke-width:calc(3.5px*var(--z,1));stroke-linejoin:round}
.pwar .names text.here{opacity:1}.pwar .names .far text{font-size:21px;stroke-width:3.5px}
.pwar .names .sub{font-size:.86em;font-weight:500}.pwar .names .zonename{font-size:calc(19px*var(--z,1))}
.pwar .names .lead{fill:none;stroke:var(--ink);stroke-width:1;opacity:.45;vector-effect:non-scaling-stroke}
.pwar .zone{stroke:none}.pwar .occs .tint{fill:#ffffff14}.pwar pattern .tint{fill:#ffffff1c}.pwar pattern .ink{fill:#f1ece38c}
.pwar .front{fill:none;stroke:#f1ece3;stroke-width:2.6;stroke-linejoin:round;vector-effect:non-scaling-stroke}.pwar .truce .front{stroke-dasharray:7 6}
.pwar :is(.warline,.blockade){fill:none;stroke:#d8d4cd;stroke-linecap:round;stroke-dasharray:0 7;stroke-width:3;vector-effect:non-scaling-stroke;opacity:.8}.pwar .blockade{stroke-width:3.6;stroke-dasharray:0 8}
.pwar .hurt .ash{fill:url(#burn)}.pwar .b0{stop-color:#070504;stop-opacity:.95}.pwar .b1{stop-color:#1a100a;stop-opacity:.72}.pwar .b2{stop-color:#1a100a;stop-opacity:.08}
.pwar .hurt .char{fill:#05040380;stroke:#e0905073;stroke-width:1;vector-effect:non-scaling-stroke}
.pwar .place{text-anchor:middle;font-size:calc(18px*var(--z,1));font-weight:500;fill:var(--ink);paint-order:stroke;stroke:#000c;stroke-width:calc(3px*var(--z,1));stroke-linejoin:round}
.pwar .close :is(.land,clipPath) path+circle{display:none}.pwar .occ.flip{filter:invert(1)}
.pwl{flex:none;list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;justify-content:center;gap:.3em 1.5em;font-size:clamp(13px,1.35vw,26px);font-weight:500}
.pwl li::before{content:"";display:inline-block;width:.8em;height:.8em;margin-right:.5em;border-radius:.25em;background:var(--p)}
.pwl .here{--p:#8a6f48}.pwl .away{--p:#4d4a46}.pwl .burn{--p:#050403}.pwl .burn::before{box-shadow:0 0 0 1px #e0905080}
.pwl .hatch{--p:repeating-linear-gradient(45deg,var(--mute) 0 2px,transparent 2px 5px)}
.pwl :is(.dots,.dash)::before{width:1.7em;height:3px;margin-bottom:.25em;border-radius:0;background:radial-gradient(circle,var(--mute) 1.5px,transparent 1.7px) 0 0/6px 3px}.pwl .dash::before{background:repeating-linear-gradient(90deg,var(--mute) 0 6px,transparent 6px 10px)}
.pws .prow{font-size:.8em}.pws h3{margin:0 0 .6em;font:600 .62em var(--font);color:#a1a1a6}
@media(orientation:portrait){.pwg{grid-template-columns:minmax(0,1fr);grid-template-rows:66vw minmax(0,1fr)}}
.pwk{flex:none;border-top:1px solid #ffffff2e;padding-top:1.2vh}.pwk:empty{display:none}
#pjSel{position:static;flex-wrap:nowrap;overflow-x:auto}#pjSel[hidden]{display:none}#pjSel>*{flex:none}#pjSel span{font-size:14px;color:var(--mut)}
body.pjv #pjSel{display:none}
</style>`);

  let C, esc, sorted, feedOf, pubNews, stateAt, dayOf, agendaNow, setHtml, pjMini, pjFit, pjTick; // chair.html 交過來的；會變的值從 C 讀
  /* ---------- 戰況 ---------- */
  const clean = l => (Array.isArray(l) ? l : []).slice(0, 12).filter(e => e && WarMap.KIND[e.kind] && WarMap.LAND[e.b] && [e.a, e.c].every(n => !n || WarMap.LAND[n] || WarMap.OUT[n])).map(e => {
    const o = { kind: e.kind, a: e.a, b: e.b, c: e.c, f: Math.min(1, Math.max(.1, Number(e.f) || .4)) };
    if ([0, 1, 2, 3].includes(e.dmg)) o.dmg = e.dmg;
    const at = Object.keys(WarMap.CITY[e.b]).filter(c => e.places?.includes(c)); if (at.length) o.places = at;
    return o;
  });
  const wars = () => pubNews().map(p => ({ id: p.id, l: clean(p.data.wars) })).filter(p => p.l.length).map(p => ({ ...p, key: p.id + JSON.stringify(p.l) }));
  const here = () => { const all = sorted(), on = all.filter(m => m.present); return (on.length ? on : all).map(m => m.name).filter(n => WarMap.LAND[n]); };
  const state = l => l.reduce((S, p) => WarMap.afterAll(S, p.l), WarMap.fresh(new Set(here())));
  function legend(S) {
    const { HURT, short } = WarMap, li = (c, t) => `<li class="${c}">${esc(t)}</li>`, names = l => l.map(short).join("、"), hurt = Object.keys(S.hurt), block = Object.keys(S.block), on = here().filter(n => !S.gone.has(n));
    return [li("here", `出席 ${on.length} 國`), li("away", "沒出席"), S.war.length && li("dots", "交戰中"), Object.keys(S.occ).length && li("hatch", "佔領區"), S.truce.size && li("dash", "停火線"), block.length && li("dots", `封鎖：${names(block)}`),
      ...[3, 2, 1].map(v => [v, hurt.filter(n => S.hurt[n].lv === v)]).filter(q => q[1].length).map(([v, l]) => li("burn", `受損${HURT[v]}：${names(l)}`)), S.gone.size && li("away", `已消失：${names([...S.gone])}`)].filter(Boolean).join("");
  }
  let seen = null, live = null; // seen：這個視窗播過的戰況。打開以前的直接看結果
  function map(r) {
    if (live) return;
    const all = wars(), wait = all.filter(p => !seen.has(p.key)), box = r.querySelector(".mapwrap");
    while (wait.length > 3) seen.add(wait.shift().key);
    const done = all.filter(p => seen.has(p.key)), S = state(done), k = JSON.stringify([done.map(p => p.key), here()]);
    if (box.dataset.k !== k) { box.dataset.k = k; box.innerHTML = WarMap.mapSvg(S); }
    setHtml(r.querySelector(".pwl"), legend(S));
    const p = wait[0]; if (!p) return;
    let me = null;
    const end = () => { seen.add(p.key); if (live === me) live = null; if (r.isConnected) { delete box.dataset.k; map(r); } };
    if (!WarMap.valid(S, p.l).length) return end();
    // 動畫依網頁的深淺色配色，投影固定是深色
    const root = document.documentElement.style, was = root.colorScheme; root.colorScheme = "dark";
    try { me = live = WarMap.play(box, S, p.l, { seed: p.id.charCodeAt(0) * 97 + p.id.charCodeAt(1), done: end }); } finally { root.colorScheme = was; }
    me.start();
  }

  /* ---------- 整頁 ---------- */
  // 每個地點取最近一次的狀況；還沒有推演就改列最近的新聞
  function side() {
    const m = new Map();
    for (const e of feedOf("event").filter(e => e.data.type === "state").sort((a, b) => stateAt(b) - stateAt(a))) for (const x of e.data.rows || []) if (!m.has(x.place)) m.set(x.place, x);
    const rows = [...m.values()].slice(0, 6), news = pubNews().slice(-4).reverse();
    if (rows.length) return `<h3>各地局勢</h3><ul class="prow">${rows.map(x => `<li><i class="t${({ 升溫: "h", 降溫: "c" })[x.trend] || "f"}">${esc(x.trend)}</i><div><b>${esc(x.place)}</b><span>${esc(x.now)}</span></div></li>`).join("")}</ul>`;
    return news.length ? `<h3>最近的新聞</h3><ul class="prow">${news.map(p => `<li><div><b>${esc(p.data.title)}</b><span>${esc(dayOf(p.data.date, p.data.at || p.created_at))}</span></div></li>`).join("")}</ul>` : "";
  }
  function draw(main) {
    let r = main.querySelector(".pwar");
    if (!r) { live = null; main.innerHTML = `<div class="pwar"><div class="phd"></div><div class="pwg"><div class="pwm"><div class="mapwrap"></div></div><aside class="pws pfit"></aside></div><ul class="pwl"></ul><div class="pwk"></div></div>`; r = main.firstChild; }
    if (!seen) seen = new Set(wars().map(p => p.key));
    const a = agendaNow(), s = side(), no = a && Timeline.list(C.feed).find(x => x.id === a.id)?.no;
    setHtml(r.querySelector(".phd"), `<span class="lab">場上狀況【模擬】</span><span class="sub">${a ? `議程 ${String(no).padStart(2, "0")}　${esc(a.data.title)}` : ""}</span>`);
    r.querySelector(".pwg").classList.toggle("solo", !s);
    setHtml(r.querySelector(".pws"), s); setHtml(r.querySelector(".pwk"), pjMini("spk"));
    map(r); pjFit(); pjTick();
  }

  /* ---------- 主持台上方的選單 ---------- */
  const LIST = [["", "自動"], ["@war", "場上狀況"], ["@agenda", "議程"], ["@spk", "發言"], ["@mot", "動議"], ["@att", "出席"], ["@news", "最新新聞"], ["@sim", "推演結果"]];
  const bar = document.createElement("div");
  bar.className = "pjctl"; bar.id = "pjSel"; bar.hidden = true;
  bar.innerHTML = `<b>投影畫面</b><div class="seg">${LIST.map(([v, t]) => `<button type="button" data-v="${v}">${t}</button>`).join("")}</div><span></span>`;
  document.querySelector("header").after(bar);
  bar.addEventListener("click", async e => {
    const b = e.target.closest("button"); if (!b) return;
    try { // now：正在跳出的新聞先讓開，按了就換
      const old = feedOf("floor").at(-1), d = { show: b.dataset.v, at: C.nowMs(), now: true };
      await (old ? parent.Store.update(old.id, d) : parent.Store.add("floor", d));
    } catch (x) { C.toast(x.message); }
    look();
  });
  function look() {
    if (!seen && C.read) seen = new Set(wars().map(p => p.key));
    const show = !!(C.desk && parent !== window && parent.Store?.staff);
    if (bar.hidden === show) bar.hidden = !show;
    if (!show) return;
    const man = C.pjManual(), on = man ? "@" + man : C.pjPinned() ? null : "";
    for (const b of bar.querySelectorAll("button")) { b.classList.toggle("on", b.dataset.v === on); b.setAttribute("aria-pressed", b.dataset.v === on); }
    const now = parent.document.querySelector("#mon .montext b")?.textContent || "", t = now ? `現在投影：${now}` : "", s = bar.querySelector("span");
    if (s.textContent !== t) s.textContent = t;
  }
  function start(c) {
    C = c; ({ esc, sorted, feedOf, pubNews, stateAt, dayOf, agendaNow, setHtml, pjMini, pjFit, pjTick } = c);
    setInterval(look, 400);
  }
  return { start, draw };
})();
