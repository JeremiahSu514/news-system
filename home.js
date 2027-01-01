// 總覽：左邊是情境日期和正在發言，右邊是地圖；下面是現在要處理的事。
const mapHtml = () => '<div class="mapwrap" id="warmap"></div><ul class="legend" id="warlegend"></ul>' + (Store.staff ? '<div class="row mapdo"><button data-act="warNew">標戰況</button></div>' : ''); // 內容由 warDraw 畫

/* ---------- 地圖上的戰況 ---------- */
// 戰況存在新聞裡（data.wars）。地圖照刊出的順序累積，新聞刪掉或改掉，地圖就跟著還原。
const cleanWars = l => (Array.isArray(l) ? l : []).slice(0, 12).filter(e => e && WarMap.KIND[e.kind] && WarMap.LAND[e.b] && [e.a, e.c].every(n => !n || WarMap.LAND[n] || WarMap.OUT[n])).map(e => {
  const o = { kind: e.kind, a: e.a, b: e.b, c: e.c, f: Math.min(1, Math.max(.1, Number(e.f) || .4)) };
  if ([0, 1, 2, 3].includes(e.dmg)) o.dmg = e.dmg;
  const at = Object.keys(WarMap.CITY[e.b]).filter(c => e.places?.includes(c)); if (at.length) o.places = at;
  return o;
});
const warsOf = p => cleanWars(p.data.wars), warNews = () => news().filter(p => warsOf(p).length), warKey = p => p.id + JSON.stringify(warsOf(p));
const warState = list => list.reduce((S, p) => WarMap.afterAll(S, warsOf(p)), WarMap.fresh(new Set(lands())));
const warLine = p => { const l = warsOf(p); return l.length ? `<p class="mute">地圖：${esc(l.map(WarMap.say).join('；'))}</p>` : ''; };
let warSeen = new Set(), warLive = null; // 這台電腦已經播過的
const warStart = () => { warSeen = new Set(warNews().map(warKey)); }; // 進來以前的戰況直接看結果
function warPaint() {
  const s = Store.staff, me = myLand(), a = current(), inRoom = new Set(lands());
  const moved = new Set(a ? publicActions(a.id).flatMap(e => e.data.from.split('、')) : []);
  const todo = new Set(s ? orders().filter(o => ['queue', 'reply'].includes(o.data.status)).flatMap(o => o.who) : []);
  const state = n => todo.has(n) ? 'todo' : moved.has(n) ? 'moved' : inRoom.has(n) ? 'here' : '', word = { todo: '有行動待處理', moved: '本議程有公開行動', here: '出席' };
  return { state, word, look: n => state(n) + (n === me ? ' mine' : ''), attr: n => s ? ` data-act="landOrders" data-n="${esc(n)}" role="button" tabindex="0"` : '', tip: n => esc(n) + (state(n) ? `：${word[state(n)]}` : '') };
}
function warLegend(S, { state, word }) {
  const { HURT, short } = WarMap, li = (c, t) => `<li class="${c}">${esc(t)}</li>`, on = Object.keys(WarMap.LAND).filter(n => !S.gone.has(n)), names = l => l.map(short).join('、'), hurt = Object.keys(S.hurt), used = k => on.some(n => state(n) === k);
  return [used('todo') && li('todo', word.todo), used('moved') && li('moved', word.moved), li('here', `出席 ${lands().filter(n => !S.gone.has(n)).length} 國`), COUNTRIES.some(n => !S.gone.has(n) && !state(n)) && li('away', '沒出席'),
    S.war.length && li('dots', '交戰中'), Object.keys(S.occ).length && li('hatch', '佔領區'), S.truce.size && li('dash', '停火線'), Object.keys(S.block).length && li('dots', `封鎖：${names(Object.keys(S.block))}`),
    ...(hurt.length < 4 ? hurt.map(n => li('burn', `${short(n)}受損${HURT[S.hurt[n].lv]}：${S.hurt[n].places.join('、')}`)) : [3, 2, 1].map(v => [v, hurt.filter(n => S.hurt[n].lv === v)]).filter(q => q[1].length).map(([v, l]) => li('burn', `受損${HURT[v]}：${names(l)}`))),
    S.gone.size && li('away', `已消失：${names([...S.gone])}`)].filter(Boolean).join('');
}
function warDraw() {
  const box = $('#warmap'); if (!box) return;
  const all = warNews(), wait = all.filter(p => !warSeen.has(warKey(p)));
  while (wait.length > 3) warSeen.add(warKey(wait.shift())); // 離開很久才回來，只播最近三則
  const S = warState(all.filter(p => warSeen.has(warKey(p)))), paint = warPaint();
  box.innerHTML = WarMap.mapSvg(S, paint); $('#warlegend').innerHTML = warLegend(S, paint);
  const p = wait[0]; if (!p) return;
  const end = () => { warSeen.add(warKey(p)); warLive = null; warDraw(); };
  if (!WarMap.valid(S, warsOf(p)).length) return end();
  warLive = WarMap.play(box, S, warsOf(p), { seed: p.id.charCodeAt(0) * 97 + p.id.charCodeAt(1), paint, done: end });
  warLive.start();
}

/* ---------- 寫新聞時填戰況 ---------- */
const WAR_HINT = [['fall', /滅亡|亡國|併吞|消失/], ['truce', /停火|停戰/], ['leave', /撤軍|撤離|撤出/], ['retake', /收復|奪回/], ['civil', /內戰|叛軍|反抗軍/], ['block', /封鎖/], ['full', /佔領全|占領全/], ['part', /佔領|占領|入侵|攻入|攻佔|攻占/], ['shield', /攔截/], ['strike', /空襲|轟炸|襲擊|飛彈|導彈/], ['duel', /開戰|宣戰|戰爭|交戰|砲擊|炮擊|交火|開火/]];
const warGuess = t => WAR_HINT.find(([, r]) => r.test(t))?.[0];
const warNames = t => [...Object.keys(WarMap.LAND), ...Object.keys(WarMap.OUT)].map(n => [n, Math.min(...[n, WarMap.short(n)].map(x => t.indexOf(x)).map(i => i < 0 ? 1e9 : i))]).filter(q => q[1] < 1e9).sort((x, y) => x[1] - y[1]).map(q => q[0]);
function warRow(e, i, S) {
  const { KIND, LAND, OUT, CITY } = WarMap, map = Object.keys(LAND).filter(n => !S.gone.has(n)), here = lands().filter(n => map.includes(n)), sel = (k, label, body) => `<select data-w="${k}" aria-label="${label}">${body}</select>`, group = (t, l, v) => l.length ? `<optgroup label="${t}">${opts(l, v)}</optgroup>` : '';
  const pick = (k, label, out) => sel(k, label, group('出席', here, e[k]) + group('其他國家', [...map.filter(n => !here.includes(n)), ...(out ? Object.keys(OUT) : [])], e[k])), two = !['civil', 'fix'].includes(e.kind);
  return `<div class="warrow" data-i="${i}"><div>${sel('kind', '戰況', ['攻擊', '佔領', '結束'].map(g => group(g, Object.keys(KIND).filter(k => KIND[k][1] === g).map(k => [k, KIND[k][0]]), e.kind)).join(''))}${two ? pick('a', '甲國', true) + '<span>對</span>' : ''}${pick('b', '乙國', false)}${e.kind === 'carve' ? '<span>和</span>' + pick('c', '另一個佔領國', true) : ''}${['part', 'swap', 'carve', 'civil'].includes(e.kind) ? sel('f', '佔領多少', opts([['0.25', '佔四分之一'], ['0.4', '佔四成'], ['0.6', '佔六成'], ['0.8', '佔八成']], String(e.f))) : ''}</div>
    ${['truce', 'leave', 'fix', 'block', 'fall', 'fall2'].includes(e.kind) ? '' : `<div>${sel('dmg', '受損', opts([['', '受損由系統推算'], ['0', '沒有受損'], ['1', '輕微受損'], ['2', '中度受損'], ['3', '嚴重受損']], String(e.dmg ?? '')))}<div class="landpick">${Object.keys(CITY[e.b]).map(c => `<label><input type="checkbox" data-w="place" value="${c}"${e.places?.includes(c) ? ' checked' : ''}><span>${c}</span></label>`).join('')}</div></div>`}
    <div><b>${esc(WarMap.say(e))}</b><button type="button" class="link red" data-act="warDrop" data-i="${i}">拿掉</button></div></div>`;
}
const warInput = el => el.closest('form').elements.wars, warList = el => JSON.parse(warInput(el).value || '[]');
const warRows = (l, id) => { const S = warState(warNews().filter(p => p.id !== id)); return l.map((e, i) => warRow(e, i, S)).join(''); };
// 從地圖按「標戰況」進來時，標題和內文跟著戰況自動寫好，改過就不再動
const warWords = (f, l) => { if (f.dataset.quick === undefined) return; const t = l.map(WarMap.say).join('；'); for (const [k, v] of [['title', t.slice(0, 120)], ['body', t && t + '。']]) if (!f.elements[k].value || f.elements[k].value === f.elements[k].dataset.auto) f.elements[k].value = f.elements[k].dataset.auto = v; };
ACTIONS.warNew = async () => { openSheet('write', '', { quick: true }); return ACTIONS.warAdd($('#sheet [data-act=warAdd]')); };
const warSet = (el, l) => { const f = el.closest('form'); warWords(f, l); f.elements.wars.value = l.length ? JSON.stringify(l) : ''; f.querySelector('[data-rows]').innerHTML = warRows(l, f.dataset.id); };
const warForm = p => { const l = p ? warsOf(p) : []; return `<label>地圖戰況<small>會改變總覽地圖並播放動畫</small></label><div class="warset"><input type="text" name="wars" hidden value="${l.length ? esc(JSON.stringify(l)) : ''}"><div data-rows style="display:contents">${warRows(l, p?.id)}</div><div class="row"><button type="button" data-act="warAdd">加一場戰況</button><span class="mute" data-hint></span></div></div>`; };
ACTIONS.warAdd = async el => {
  const f = el.closest('form'), t = `${f.elements.title.value} ${f.elements.body.value}`, l = warList(el), S = warState(warNews().filter(p => p.id !== f.dataset.id)), on = n => !S.gone.has(n), all = Object.keys(WarMap.LAND).filter(on), here = lands().filter(n => all.includes(n)), said = warNames(t).filter(on), kind = warGuess(t) || 'duel';
  const solo = ['civil', 'fix'].includes(kind), b = (solo ? said : said.slice(1)).find(n => WarMap.LAND[n]) || [...here, ...all].find(n => n !== said[0]), a = said.find(n => n !== b) || [...here, ...all].find(n => n !== b), c = [...said, ...here, ...all].find(n => n !== a && n !== b);
  if (l.length >= 12) throw new Error('一則新聞最多 12 場');
  warSet(el, [...l, { kind, a, b, c, f: .4 }]); f.querySelector('[data-hint]').textContent = ''; return 'still';
};
ACTIONS.warDrop = async el => { const l = warList(el); l.splice(+el.dataset.i, 1); warSet(el, l); return 'still'; };
document.addEventListener('change', ev => {
  const el = ev.target, k = el.dataset?.w; if (!k) return;
  const l = warList(el), row = el.closest('.warrow'), e = l[+row.dataset.i], was = e[k];
  if (k === 'place') { e.places = [...row.querySelectorAll('[data-w=place]:checked')].map(x => x.value); if (!e.places.length) delete e.places; }
  else if (k === 'dmg') el.value === '' ? delete e.dmg : e.dmg = +el.value;
  else { e[k] = k === 'f' ? +el.value : el.value; if (k === 'b') delete e.places; for (const o of ['a', 'b', 'c']) if (['a', 'b', 'c'].includes(k) && o !== k && e[o] === e[k]) { e[o] = was; if (o === 'b' && !WarMap.LAND[was]) e.b = Object.keys(WarMap.LAND).find(n => n !== e.a && n !== e.c); if (o === 'b') delete e.places; } }
  warSet(el, l); row.isConnected || document.querySelector(`.warrow[data-i="${row.dataset.i}"] [data-w="${k}"]`)?.focus();
});
// 內文寫到戰爭，提醒一下可以標到地圖上；要不要標由發布的人決定
document.addEventListener('input', ev => { const f = ev.target.closest?.('form[data-form=news]'), h = f?.querySelector('[data-hint]'); if (h) h.textContent = !f.elements.wars.value && warGuess(`${f.elements.title.value} ${f.elements.body.value}`) ? '內文寫到戰事，要標到地圖上就按這裡' : ''; });
// 發布前檢查填得對不對
function warCheck(form) {
  const l = cleanWars(JSON.parse(form.elements.wars?.value || '[]')), bad = warBad(l, warState(warNews().filter(p => p.id !== form.dataset.id)));
  if (bad) throw new Error(bad);
  return l;
}
// 和地圖對不上就回一句原因，沒問題回空字串
function warBad(l, S) {
  const { short, LAND, KIND } = WarMap;
  for (const e of l) {
    const bad = [['civil', 'fix'].includes(e.kind) ? e.b : e.a, e.b, e.kind === 'carve' ? e.c : e.b].find(n => S.gone.has(n)), both = (S.occ[e.b] || []).some(o => o.by === e.a), also = l.some(x => x !== e && x.b === e.b);
    if (bad) return `${short(bad)}已經從地圖上消失`;
    if (e.a === e.b && !['civil', 'fix'].includes(e.kind)) return '交戰的兩國不能相同';
    if (!LAND[e.a] && ['swap', 'fall2'].includes(e.kind)) return `${e.a}不在地圖上，不能選「${KIND[e.kind][0]}」`;
    if (e.kind === 'carve' && (!e.c || e.c === e.a || e.c === e.b)) return '兩國瓜分要選兩個不同的佔領國';
    if (also) continue;
    if (e.kind === 'retake' && !S.occ[e.b]) return `${short(e.b)}目前沒有被佔領`;
    if (e.kind === 'leave' && !both && S.block[e.b] !== e.a) return `${short(e.a)}目前沒有佔領或封鎖${short(e.b)}`;
    if (e.kind === 'fix' && !S.hurt[e.b]) return `${short(e.b)}目前沒有受損`;
    if (e.kind === 'truce' && !both && !(S.occ[e.a] || []).some(o => o.by === e.b) && !S.war.some(w => w.includes(e.a) && w.includes(e.b))) return `${short(e.a)}和${short(e.b)}目前沒有交戰`;
  }
  return '';
}
ACTIONS.landOrders = async el => { filter = { q: el.dataset.n, own: false }; orderPage = 'list'; tab = 'orders'; scrollTo(0, 0); };
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('.land')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); } });

// 要處理的事，等最久的排最前面
function todoList() {
  const row = (k, t, sub, at, go) => ({ k, t, sub, at, go });
  const open = (s, id) => `data-act="sheet" data-s="${s}" data-id="${esc(id)}"`, to = t => `data-tab="${t}"`, l = [];
  for (const p of drafts()) if (p.data.status === 'submitted') l.push(row('feed', p.data.title, `新聞待審　${credit(p)}`, p.created_at, open('write', p.id)));
  for (const o of orders()) {
    const d = o.data;
    if (d.status === 'queue') l.push(row('orders', d.title, `國家行動待處理　${o.who.join('、')}`, o.created_at, open('order', o.id)));
    if (d.status === 'claimed' && isMine(o)) l.push(row('orders', d.title, `你在處理，還沒回覆　${o.who.join('、')}`, o.created_at, open('order', o.id)));
    if (d.status === 'reply' && (isMine(o) || isDir())) l.push(row('orders', d.title, `代表回話　${o.who.join('、')}`, o.updated_at, open('order', o.id)));
  }
  for (const x of by('doc')) if (x.data.status === 'submitted') l.push(row('docs', x.data.title, `文件待審　${x.data.country}`, x.created_at, to('docs')));
  if (Store.chair) for (const s of pendingSpeech()) l.push(row('speak', speechName(s), '登記發言', s.created_at, to('speak')));
  const a = agenda();
  if (a && !current() && !states(a.id).length) l.push(row('sim', `推演議程 ${agendaNo(a)}`, '議程已結束，還沒有推演', a.data.at || a.created_at, `data-act="toSim" data-id="${esc(a.id)}"`));
  return l.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}
const todoRows = l => `<ul class="todo">${l.map(x => `<li><button ${x.go}>${icon(x.k)}<span><b>${esc(x.t)}</b><small>${esc(x.sub)}</small></span><small class="num">${ago(x.at)}</small></button></li>`).join('')}</ul>`;
VIEWS.home = () => {
  const c = conf(), s = Store.staff, me = myLand(), a = agenda(), sp = a && spanOf(a.id);
  const hero = `<section class="stagehero card"><div class="herotext"><div><small>情境日期</small><b class="figure">${Timeline.full(today())}</b><p>${agendaLine()}</p>${current() ? `<p class="mute">這個議程推演到 ${Timeline.full(sp.to)}</p>` : ''}</div>
    <div class="nowbox"><small>正在發言</small><div data-live="speaker">${speakerTile()}</div><button data-tab="speak">${s ? '看發言名單' : '登記發言'}</button></div>
    ${isDir() && CD.state === 'ok' ? `<div class="controls"><label class="switch">開放國家行動<input type="checkbox" data-set="open"${c.open ? ' checked' : ''}></label><button data-act="writeNews">寫新聞</button><button data-tab="sim">AI 推演</button></div>` : c.open ? '' : '<p><span class="tag orange">國家行動目前關閉</span></p>'}</div>
    <div class="heromap">${mapHtml()}</div></section>`;
  const paper = `<section class="card"><div class="row"><small>最新消息</small>${more('feed')}</div>${news().slice(-4).reverse().map(p => `<button class="headline" data-act="sheet" data-s="news" data-id="${esc(p.id)}"><small>${esc(dayOf(p))}${credit(p) ? `　${esc(credit(p))}供稿` : ''}</small>${esc(p.data.title)}</button>`).join('') || '<p class="mute">還沒有新聞。</p>'}</section>`;
  const files = by('doc').filter(x => x.data.status === 'approved' && isChairDoc(x)).slice(-4).reverse();
  const papers = `<section class="card"><div class="row"><small>主席團文件</small>${more('docs')}</div>${files.map(x => `<button class="headline" data-act="readDoc" data-id="${esc(x.id)}"><small>${esc(x.data.type)}</small>${esc(x.data.title)}</button>`).join('') || '<p class="mute">還沒有文件。</p>'}</section>`;
  if (s) {
    const l = todoList();
    $('#view').innerHTML = hero + `<div class="duo"><section class="card"><div class="row"><h3>現在要處理</h3><b class="num push">${l.length || ''}</b></div>${l.length ? todoRows(l.slice(0, 9)) + (l.length > 9 ? `<p class="mute">另外還有 ${l.length - 9} 件。</p>` : '') : '<p class="mute">都處理完了。</p>'}</section><div class="stack">${paper}${papers}</div></div>`;
    return;
  }
  const own = [...drafts().map(p => ({ k: 'feed', t: p.data.title, sub: `新聞　${DRAFT[p.data.status][0]}`, at: p.created_at, go: `data-act="sheet" data-s="write" data-id="${esc(p.id)}"` })),
    ...news().filter(p => Store.own(p)).map(p => ({ k: 'feed', t: p.data.title, sub: '新聞　已刊出', at: pubAt(p), go: `data-act="sheet" data-s="news" data-id="${esc(p.id)}"` })),
    ...orders().filter(o => o.who.includes(me)).map(o => ({ k: 'orders', t: o.data.title, sub: `國家行動　${STEP[o.data.status][0]}${o.data.verdict ? `　${VERDICT[o.data.verdict][0]}` : ''}`, at: o.updated_at, go: `data-act="sheet" data-s="order" data-id="${esc(o.id)}"` }))].sort((x, y) => Date.parse(y.at) - Date.parse(x.at));
  $('#view').innerHTML = hero + `<div class="duo"><div class="stack"><section class="card"><h3>${esc(me)}</h3><div class="row gap"><button class="primary" data-act="writeNews">寫新聞</button><button data-act="toOrders">送國家行動</button></div></section>
      <section class="card"><div class="row"><h3>我送出的</h3>${more('orders', '全部')}</div>${own.length ? todoRows(own.slice(0, 6)) : '<p class="mute">還沒有送過東西。</p>'}</section></div><div class="stack">${papers}${paper}</div></div>`;
};
// 動畫播到一半時頁面重畫，把正在播的那塊搬過來接著播
const homePage = VIEWS.home;
VIEWS.home = () => {
  const box = warLive && $('#warmap'), key = warLive && $('#warlegend');
  homePage();
  if (box) { $('#warmap').replaceWith(box); $('#warlegend').replaceWith(key); } else if (warLive) warLive.finish(); else warDraw();
};
ACTIONS.toOrders = async () => { orderPage = 'list'; tab = 'orders'; scrollTo(0, 0); };
