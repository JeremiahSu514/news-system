// 總覽：左邊是情境日期和正在發言，右邊是地圖；下面是現在要處理的事。
function mapHtml() {
  const s = Store.staff, me = myLand(), a = current(), inRoom = new Set(lands());
  const moved = new Set(a ? publicActions(a.id).flatMap(e => e.data.from.split('、')) : []);
  const todo = new Set(s ? orders().filter(o => ['queue', 'reply'].includes(o.data.status)).flatMap(o => o.who) : []);
  const state = n => todo.has(n) ? 'todo' : moved.has(n) ? 'moved' : inRoom.has(n) ? 'here' : '';
  const word = { todo: '有行動待處理', moved: '本議程有公開行動', here: '已進場' }, used = new Set();
  const shape = ([n, d, x, y, size]) => { const k = state(n); if (k) used.add(k); const far = n === '葛摩';
    const act_ = s ? `data-act="landOrders" data-n="${esc(n)}"` : '';
    return `<g class="land ${k}${n === me ? ' mine' : ''}" ${act_}${s ? ' role="button" tabindex="0"' : ''}><title>${esc(n)}${k ? `：${word[k]}` : ''}</title>${far ? '<circle cx="1130" cy="500" r="15"/>' : `<path d="${d}"/>${size < 500 ? `<circle cx="${x}" cy="${y}" r="9"/>` : ''}`}</g>`; };
  const SEA = { 巴勒斯坦: [-50, 2], 黎巴嫩: [-42, 0] }; // 國土太小，名字寫在海上
  const label = ([n, , x, y, size]) => { const k = state(n); if (!k && size < 9000) return ''; const far = n === '葛摩', o = SEA[n]; return `<text x="${far ? 1130 : o ? x + o[0] : x}" y="${far ? 532 : o ? y + o[1] : size < 500 ? y - 14 : y + 5}" class="${k}">${esc(n === '阿拉伯聯合大公國' ? '阿聯' : n === '沙烏地阿拉伯' ? '沙烏地' : n)}</text>`; };
  const shapes = MAP.land.map(shape).join('');
  // 標籤放在同一層最上面；太擠的小國靠著顏色和提示辨認
  const taken = [], labels = [...MAP.land].sort((p, q) => !!state(q[0]) - !!state(p[0]) || q[4] - p[4]).filter(l => { if (SEA[l[0]]) return true; const x = l[0] === '葛摩' ? 1130 : l[2], y = l[0] === '葛摩' ? 532 : l[3]; if (taken.some(([a, b]) => Math.abs(a - x) < 74 && Math.abs(b - y) < 24)) return false; taken.push([x, y]); return true; }).map(label).join('');
  return `<svg class="map" viewBox="0 0 ${MAP.w} 660" role="group" aria-label="阿拉伯國家聯盟地圖"><defs><filter id="edgeblur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="34"/></filter><mask id="edge" maskUnits="userSpaceOnUse" x="0" y="0" width="${MAP.w}" height="660"><rect x="76" y="70" width="${MAP.w - 152}" height="520" fill="#fff" filter="url(#edgeblur)"/></mask></defs><g mask="url(#edge)"><path class="rest" d="${MAP.rest}"/></g><g class="lands">${shapes}</g><g class="names" aria-hidden="true">${labels}</g></svg>
    <ul class="legend">${['todo', 'moved', 'here'].filter(k => used.has(k)).map(k => `<li class="${k}">${word[k]}</li>`).join('')}</ul>`;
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
ACTIONS.toOrders = async () => { orderPage = 'list'; tab = 'orders'; scrollTo(0, 0); };
