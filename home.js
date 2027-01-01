// 總覽：左邊是危機時鐘和正在發言，右邊是地圖；下面是現在要處理的事。
function mapHtml() {
  const s = Store.staff, me = myLand(), a = current(), inRoom = new Set(lands());
  const moved = new Set(a ? publicActions(a.id).flatMap(e => e.data.from.split('、')) : []);
  const todo = new Set(s ? orders().filter(o => ['queue', 'reply'].includes(o.data.status)).flatMap(o => o.who) : []);
  const war = new Set(CD.items('battle').filter(b => !b.data.done).flatMap(b => b.data.sides.flatMap(x => [x.lead, ...x.with])));
  const state = n => war.has(n) ? 'war' : todo.has(n) ? 'todo' : moved.has(n) ? 'moved' : inRoom.has(n) ? 'here' : '';
  const word = { war: '戰役中', todo: '有指令待處理', moved: '本議程有公開行動', here: '已進場' }, used = new Set();
  const shape = ([n, d, x, y, size]) => { const k = state(n); if (k) used.add(k); const far = n === '葛摩';
    const act_ = s ? `data-act="landOrders" data-n="${esc(n)}"` : '';
    return `<g class="land ${k}${n === me ? ' mine' : ''}" ${act_}${s ? ' role="button" tabindex="0"' : ''}><title>${esc(n)}${k ? `：${word[k]}` : ''}</title>${far ? '<circle cx="1130" cy="500" r="15"/>' : `<path d="${d}"/>${size < 500 ? `<circle cx="${x}" cy="${y}" r="9"/>` : ''}`}</g>`; };
  const SEA = { 巴勒斯坦: [-50, 2], 黎巴嫩: [-42, 0] }; // 國土太小，名字寫在海上
  const label = ([n, , x, y, size]) => { const k = state(n); if (!k && size < 9000) return ''; const far = n === '葛摩', o = SEA[n]; return `<text x="${far ? 1130 : o ? x + o[0] : x}" y="${far ? 532 : o ? y + o[1] : size < 500 ? y - 14 : y + 5}" class="${k}">${esc(n === '阿拉伯聯合大公國' ? '阿聯' : n === '沙烏地阿拉伯' ? '沙烏地' : n)}</text>`; };
  const shapes = MAP.land.map(shape).join('');
  // 標籤放在同一層最上面；太擠的小國靠著顏色和提示辨認
  const taken = [], labels = [...MAP.land].sort((p, q) => !!state(q[0]) - !!state(p[0]) || q[4] - p[4]).filter(l => { if (SEA[l[0]]) return true; const x = l[0] === '葛摩' ? 1130 : l[2], y = l[0] === '葛摩' ? 532 : l[3]; if (taken.some(([a, b]) => Math.abs(a - x) < 74 && Math.abs(b - y) < 24)) return false; taken.push([x, y]); return true; }).map(label).join('');
  return `<svg class="map" viewBox="0 0 ${MAP.w} 660" role="group" aria-label="阿拉伯國家聯盟地圖"><defs><filter id="edgeblur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="34"/></filter><mask id="edge" maskUnits="userSpaceOnUse" x="0" y="0" width="${MAP.w}" height="660"><rect x="76" y="70" width="${MAP.w - 152}" height="520" fill="#fff" filter="url(#edgeblur)"/></mask></defs><g mask="url(#edge)"><path class="rest" d="${MAP.rest}"/></g><g class="lands">${shapes}</g><g class="names" aria-hidden="true">${labels}</g></svg>
    <ul class="legend">${['war', 'todo', 'moved', 'here'].filter(k => used.has(k)).map(k => `<li class="${k}">${word[k]}</li>`).join('')}</ul>`;
}
ACTIONS.landOrders = async el => { filter = { q: el.dataset.n, cat: '', cab: '', mode: '', own: false }; orderPage = 'list'; tab = 'orders'; scrollTo(0, 0); };
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('.land')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); } });

// 要處理的事，等最久的排最前面
function todoList() {
  const row = (k, t, sub, at, go) => ({ k, t, sub, at, go });
  const open = (s, id) => `data-act="sheet" data-s="${s}" data-id="${esc(id)}"`, to = t => `data-tab="${t}"`, l = [];
  for (const o of orders()) {
    const d = o.data;
    if (d.status === 'chair' && Store.chair) l.push(row('orders', d.title, `陣營指令待核可　${d.by}`, o.created_at, open('order', o.id)));
    if (d.status === 'queue') l.push(row('orders', d.title, `指令待認領　${o.who.join('、')}`, o.created_at, open('order', o.id)));
    if (d.status === 'claimed' && isMine(o)) l.push(row('orders', d.title, `你認領了，還沒回覆　${o.who.join('、')}`, o.created_at, open('order', o.id)));
    if (d.status === 'reply' && (isMine(o) || isDir())) l.push(row('orders', d.title, `代表回話　${o.who.join('、')}`, o.updated_at, open('order', o.id)));
  }
  for (const t of threads()) if (t.wait) { const m = t.l.find(x => x.data.status === 'wait'); l.push(row('talks', threadName(t.k), `信件待放行　${t.wait} 封`, m.created_at, `data-act="openTalk" data-v="${esc(t.k)}"`)); }
  for (const b of CD.items('battle')) if (!b.data.done && planOf(b, 0) && planOf(b, 1)) l.push(row('battles', b.data.title, '兩邊計畫都交了，可以裁決', b.created_at, open('battle', b.id)));
  if (isDir()) for (const r of CD.items('reading')) if (!r.data.done) l.push(row('reading', CD.find(r.data.ref)?.data.title || '指令', `請你看　${r.data.by}`, r.created_at, open('order', r.data.ref)));
  for (const x of by('doc')) if (x.data.status === 'submitted') l.push(row('docs', x.data.title, `文件待審　${x.data.country}`, x.created_at, to('docs')));
  if (Store.chair) for (const s of pendingSpeech()) l.push(row('speak', speechName(s), '登記發言', s.created_at, to('speak')));
  return l.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}
ACTIONS.openTalk = async el => { openThread = el.dataset.v; tab = 'talks'; scrollTo(0, 0); };
const todoRows = l => `<ul class="todo">${l.map(x => `<li><button ${x.go}>${icon(x.k)}<span><b>${esc(x.t)}</b><small>${esc(x.sub)}</small></span><small class="num">${ago(x.at)}</small></button></li>`).join('')}</ul>`;
VIEWS.home = () => {
  const c = conf(), dir = isDir(), s = Store.staff, me = myLand(), guide = by('doc').filter(x => x.data.type === '背景文件' && x.data.status === 'approved').at(-1);
  const hero = `<section class="stagehero card"><div class="herotext"><div><small>危機時鐘</small><b class="figure">${esc(c.clock || '未設定')}</b><p>${esc(agendaLine().replace(/&amp;/g, '&'))}</p></div>
    <div class="nowbox"><small>正在發言</small><div data-live="speaker">${speakerTile()}</div><button data-tab="speak">${s ? '看發言名單' : '登記發言'}</button></div>
    ${dir && CD.state === 'ok' ? `<div class="controls"><label class="switch">指令和傳信<input type="checkbox" data-set="open"${c.open ? ' checked' : ''}></label><button data-act="sheet" data-s="clock">撥時鐘</button><button data-act="writeNews">寫新聞</button></div>` : c.open ? '' : '<p><span class="tag orange">指令和傳信目前關閉</span></p>'}</div>
    <div class="heromap">${mapHtml()}</div></section>`;
  const paper = `<section class="card tile half"><div class="row"><small>最新消息</small>${more('feed')}</div>${news().slice(-3).reverse().map(p => `<button class="headline" data-act="sheet" data-s="news" data-id="${esc(p.id)}"><small>${ago(p.created_at)}</small>${esc(p.data.title)}</button>`).join('') || '<p class="mute">還沒有新聞。</p>'}</section>`;
  if (s) {
    const l = todoList();
    $('#view').innerHTML = hero + `<div class="duo"><section class="card"><div class="row"><h3>現在要處理</h3><b class="num push">${l.length || ''}</b></div>${l.length ? todoRows(l.slice(0, 9)) + (l.length > 9 ? `<p class="mute">另外還有 ${l.length - 9} 件。</p>` : '') : '<p class="mute">都處理完了。</p>'}</section><div class="stack">${paper}</div></div>`;
    return;
  }
  const own = orders().filter(o => o.who.includes(me)).reverse(), c0 = castOf(me), ann = CD.items('announce').at(-1), war = CD.items('battle').filter(b => !b.data.done && b.data.sides.some((x, k) => x.lead === me && !planOf(b, k)));
  $('#view').innerHTML = hero + `<div class="duo"><div class="stack"><section class="card"><div class="dossier">${face(c0 || { data: { country: me } }, 'big')}<div><h3>${esc(c0?.data.name || me)}</h3><p class="mute">${esc(resSummary(c0) || cabName(c0?.cabinet) || me)}</p></div></div>
      <div class="row gap"><button class="primary" data-tab="orders">寫指令</button><button data-tab="talks">傳信</button>${guide ? `<button data-act="openGuide" data-id="${esc(guide.id)}">背景文件</button>` : ''}</div></section>
      ${war.map(b => `<section class="card alert"><h3>${esc(b.data.title)}</h3><p>你是指揮官，請送出作戰計畫。</p><button class="primary gap" data-act="sheet" data-s="battle" data-id="${esc(b.id)}">寫計畫</button></section>`).join('')}
      ${ann ? `<section class="card"><div class="row"><small>公告</small>${more('announce')}</div><h3>${esc(ann.data.title)}</h3><p class="body">${esc(ann.data.text)}</p></section>` : ''}
      <section class="card"><div class="row"><h3>我的指令</h3>${more('orders', '全部')}</div>${own.length ? todoRows(own.slice(0, 4).map(o => ({ k: 'orders', t: o.data.title, sub: STEP[o.data.status][0].replace('待認領', '排隊中') + (o.data.verdict ? `　${VERDICT[o.data.verdict][0]}` : ''), at: o.updated_at, go: `data-act="sheet" data-s="order" data-id="${esc(o.id)}"` }))) : '<p class="mute">還沒有送過指令。</p>'}</section></div><div class="stack">${paper}</div></div>`;
};
ACTIONS.openGuide = async el => { openDoc = el.dataset.id; docType = ''; tab = 'docs'; };
SHEETS.clock = () => ({ title: '撥危機時鐘', body: `<form data-form="clock"><label>現在是<input name="clock" maxlength="60" value="${esc(conf().clock)}" placeholder="例如：1974 年 10 月 27 日 晚間"></label><p class="mute gapb">任何寫法都可以，全場的上方列和總覽會一起改。</p><button class="primary">儲存</button></form>` });
SUBMIT.clock = async v => { await CD.call('cd_set', { p_room: Store.room, p: v }); closeSheet(); toast('時鐘已更新'); };
