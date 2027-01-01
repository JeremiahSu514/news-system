// 指令：代表寫、主席核可陣營指令、記者團認領與回覆、公開的進討論區。
const CATS = ['戰略', '軍事', '外交', '經濟', '情報', '個人', '新聞稿'];
const CAT_C = { 戰略: '#5e5ce6', 軍事: '#d70015', 外交: '#0071e3', 經濟: '#1d7f3c', 情報: '#6e6e73', 個人: '#b25000', 新聞稿: '#8944ab' };
const MODE = { solo: '單獨', group: '聯合', cabinet: '陣營' };
const STEP = { chair: ['待主席核可', 'orange'], refused: ['主席退回', 'red'], queue: ['待認領', 'orange'], claimed: ['處理中', 'blue'], answered: ['已回覆', 'green'], reply: ['代表回話', 'orange'], closed: ['已結案', ''] };
const VERDICT = { ok: ['成立', 'green'], part: ['部分成立', 'orange'], no: ['不成立', 'red'] };
const orders = () => CD.items('directive');
const talksOf = id => CD.items('talk').filter(t => t.data.ref === id);
const stepTag = o => { const [t, c] = STEP[o.data.status]; return `<span class="tag ${c}">${!Store.staff && o.data.status === 'queue' ? '排隊中' : t}</span>`; };
const verdictTag = v => VERDICT[v] ? `<span class="tag ${VERDICT[v][1]}">${VERDICT[v][0]}</span>` : '';
const secrecy = o => `<span class="tag ${o.data.open ? 'blue' : 'dark'}">${o.data.open ? '公開' : '不公開'}</span>`;
const fromLine = o => o.data.mode === 'cabinet' ? `${o.data.by}（${cabName(o.cabinet) || '陣營'}）` : o.who.join('、');
const isMine = o => o.data.claim?.id === Store.me;
const colored = () => localStorage.getItem('newsroom.color') !== '';

// 推演進程和推演工具讀的是這個格式；改版前送出的國家行動也算進來
const actions = id => [
  ...by('note').filter(n => n.data.type === 'action'),
  ...orders().filter(o => !['chair', 'refused'].includes(o.data.status)).map(o => {
    const last = talksOf(o.id).filter(t => t.data.staff).at(-1)?.data.text;
    return { id: o.id, data: { from: o.who.join('、'), open: o.data.open, agendaId: o.data.agendaId, text: `${o.data.title}：${o.data.text}${last ? `（記者團的回覆：${last}）` : ''}`,
      status: o.data.verdict === 'no' ? 'returned' : o.data.verdict || o.data.status === 'closed' ? 'approved' : 'submitted' } };
  })
].filter(n => !id || n.data.agendaId === id);
const publicActions = id => {
  const seen = new Set();
  return by('event').filter(e => e.data.type === 'action' && e.data.agendaId === id && !seen.has(e.data.noteId) && seen.add(e.data.noteId));
};

let orderPage = 'list', filter = { q: '', cat: '', cab: '', mode: '', own: false }, showClosed = false, expand = false;
const orderCard = o => `<button class="card ocard${colored() ? ' colored' : ''}" style="--c:${CAT_C[o.data.cat]}" data-act="sheet" data-s="order" data-id="${esc(o.id)}">
  <span class="row"><b class="num">${o.no}</b><span class="cat">${esc(o.data.cat)}</span>${Store.staff && !['closed', 'refused'].includes(o.data.status) ? '' : stepTag(o)}${secrecy(o)}${o.data.mode !== 'solo' ? `<span class="tag">${MODE[o.data.mode]}</span>` : ''}${verdictTag(o.data.verdict)}</span>
  <b class="t">${esc(o.data.title)}</b>${expand ? `<span class="body">${esc(o.data.text)}</span>` : ''}
  <span class="meta"><span>${esc(fromLine(o))}</span><span>${o.data.claim ? esc(o.data.claim.name) + '　' : ''}${ago(o.created_at)}</span></span></button>`;
function match(o) {
  const f = filter, q = f.q.trim();
  return (!q || String(o.no) === q || [o.data.title, o.data.text, ...o.who].some(s => s.includes(q))) && (!f.cat || o.data.cat === f.cat) && (!f.cab || o.cabinet === f.cab || o.who.some(n => cabOf(n) === f.cab))
    && (!f.mode || o.data.mode === f.mode) && (!f.own || isMine(o));
}
function board() {
  const all = orders().filter(match), lane = (t, l, note) => `<section class="lane"><h3>${t}<b class="num">${l.length}</b></h3>${l.map(orderCard).join('') || `<p class="mute">${note}</p>`}</section>`;
  const closed = all.filter(o => ['closed', 'refused'].includes(o.data.status)).reverse(), chair = all.filter(o => o.data.status === 'chair');
  return `<div class="filters card flat"><input type="search" data-filter="q" value="${esc(filter.q)}" placeholder="編號、國家或內文" aria-label="搜尋">
      <select data-filter="cat" aria-label="分類">${opts([['', '所有分類'], ...CATS], filter.cat)}</select><select data-filter="cab" aria-label="陣營">${opts([['', '所有陣營'], ...cabinets().map(c => [c.id, c.data.name])], filter.cab)}</select>
      <select data-filter="mode" aria-label="提案方式">${opts([['', '所有提案方式'], ...Object.entries(MODE)], filter.mode)}</select>
      <label class="switch">我認領的<input type="checkbox" data-filter="own"${filter.own ? ' checked' : ''}></label><label class="switch">展開內文<input type="checkbox" data-expand${expand ? ' checked' : ''}></label></div>
    ${chair.length ? `<section class="lane wide"><h3>待主席核可<b class="num">${chair.length}</b></h3><div class="grid">${chair.map(orderCard).join('')}</div></section>` : ''}
    <div class="board">${lane('待認領', all.filter(o => o.data.status === 'queue'), '都有人處理了。')}${lane('處理中', all.filter(o => ['claimed', 'reply'].includes(o.data.status)).sort((a, b) => (b.data.status === 'reply') - (a.data.status === 'reply')), '沒有進行中的指令。')}${lane('已回覆', all.filter(o => o.data.status === 'answered').reverse(), '回覆後會排在這裡，直到結案。')}</div>
    ${closed.length ? `<button class="link" data-act="toggleClosed">${showClosed ? '收起' : '顯示'}已結案與退回（${closed.length}）</button>${showClosed ? `<div class="grid dim">${closed.map(orderCard).join('')}</div>` : ''}` : ''}`;
}
// 送出間隔：資料庫會擋，這裡只是把剩下的秒數顯示出來
const waitLeft = () => { const last = orders().filter(o => o.data.by === myLand()).at(-1); return last ? Math.ceil(conf().timer - (Date.now() + live.skew - Date.parse(last.created_at)) / 1000) : 0; };
const sendLabel = () => { const w = waitLeft(); return w > 0 ? `${Math.floor(w / 60)}:${pad2(w % 60)} 後可以再送` : '送出指令'; };
setInterval(() => document.querySelectorAll('[data-wait]').forEach(b => { const t = sendLabel(); if (b.textContent !== t) b.textContent = t; b.disabled = waitLeft() > 0; }), 500);
function orderForm() {
  const c = conf(), cab = cabOf(myLand()), staff = Store.staff;
  if (!staff && !c.open) return '<div class="card"><h3>指令目前關閉</h3><p class="mute">總監開放後就可以送出。</p></div>';
  return `<form class="card" data-form="order"><h3>${staff ? '代為登錄指令' : '寫指令'}</h3>
    ${staff ? `<label>國家<input name="country" list="countries" required maxlength="40" autocomplete="off"></label>${countryList()}` : ''}
    <label>標題<input name="title" required maxlength="120"></label>
    <label>要做什麼<textarea name="text" required maxlength="6000" placeholder="誰去做、在哪裡、做到什麼程度"></textarea></label>
    <div class="two"><label>分類<select name="cat">${opts(CATS)}</select></label><label>提案方式<select name="mode" data-mode>${opts([['solo', '單獨'], ['group', '和其他國家聯合'], (staff || cab) && ['cabinet', '整個陣營（需主席核可）']].filter(Boolean))}</select></label></div>
    <div data-with hidden><label>共同提案國</label>${landPick('with', { skip: [myLand()] })}</div>
    <div class="picks"><label class="pick"><input type="radio" name="open" value="1" required><span><b>公開</b>成立後全場看得到</span></label>
    <label class="pick"><input type="radio" name="open" value="" required><span><b>不公開</b>只有提案國和後台看得到</span></label></div>
    <button class="primary"${staff ? '' : ` data-wait${waitLeft() > 0 ? ' disabled' : ''}`}>${staff ? '登錄' : sendLabel()}</button></form>`;
}
function forum() {
  const all = by('agenda'), at = find(showAgenda) || agenda();
  return (all.length > 1 ? `<div class="row gapb"><select data-agenda aria-label="議程">${opts(all.map((a, i) => [a.id, `議程 ${pad2(i + 1)}　${a.data.title}`]).reverse(), at.id)}</select></div>` : '')
    + `<div class="grid wide">${at ? publicActions(at.id).reverse().map(e => `<article class="card"><div class="row"><h3>${esc(e.data.from)}</h3><span class="mute push">${esc(clock(e.created_at))}</span></div>
      <p class="body">${e.data.title ? `<b>${esc(e.data.title)}</b>\n` : ''}${esc(e.data.text)}</p>${replies(e.id)}</article>`).join('') || empty('還沒有公開的行動。') : empty('議程尚未開始。')}</div>`;
}
let showAgenda = '';
VIEWS.orders = () => {
  const me = myLand(), own = orders().filter(o => o.who.includes(me)).reverse(), cab = orders().filter(o => o.data.mode === 'cabinet' && !o.who.includes(me)).reverse();
  const nav = seg('orderPage', Store.staff ? [['list', '處理'], ['new', '代登錄'], ['forum', '討論區']] : [['list', '我的指令'], ['forum', '討論區']], orderPage);
  const c = conf();
  $('#view').innerHTML = head('投稿平台', c.open ? (Store.staff ? `開放中，每國間隔 ${c.timer} 秒` : agendaLine()) : '目前關閉', nav)
    + (orderPage === 'forum' ? forum() : Store.staff ? (orderPage === 'new' ? `<div class="narrow">${orderForm()}</div>` : board())
      : `<div class="cols"><div>${orderForm()}</div><div>${own.map(orderCard).join('') || empty('送出的指令會排在這裡，可以看到處理到哪一步。')}${cab.length ? `<h3 class="sec">陣營指令</h3>${cab.map(orderCard).join('')}` : ''}</div></div>`);
};
ACTIONS.orderPage = async el => { orderPage = el.dataset.v; };
ACTIONS.toggleClosed = async () => { showClosed = !showClosed; };
document.addEventListener('input', e => { if (e.target.dataset.filter !== 'q') return; filter.q = e.target.value; clearTimeout(forum.t); forum.t = setTimeout(() => { const p = e.target.selectionStart; render(true, false); const q = $('[data-filter=q]'); if (q) { q.focus(); q.setSelectionRange(p, p); } }, 250); });
document.addEventListener('change', e => {
  const d = e.target.dataset;
  if (d.filter && d.filter !== 'q') { filter[d.filter] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; render(true, false); }
  if (d.expand !== undefined) { expand = e.target.checked; render(true, false); }
  if (d.mode !== undefined) e.target.form.querySelector('[data-with]').hidden = e.target.value !== 'group';
  if (d.agenda !== undefined) { showAgenda = e.target.value; render(true, false); }
  if (d.cat !== undefined) run(async () => { await act(d.cat, 'cat', { cat: e.target.value }); toast('已改分類'); refresh(true); });
});
SUBMIT.order = async (v, form) => {
  await CD.call('cd_send', { p_room: Store.room, p: { ...v, open: v.open === '1', with: many(form, 'with') } });
  toast(v.mode === 'cabinet' ? '已送出，等主席核可' : Store.staff ? '已登錄' : '已送出');
};

/* ---------- 單則指令 ---------- */
const act = (id, a, p = {}) => CD.call('cd_act', { p_id: id, p_act: a, p });
const bubble = t => `<div class="bubble ${t.data.staff === !!Store.staff ? 'me' : ''}"><small>${esc(t.data.by)}　${esc(clock(t.created_at))}</small>${verdictTag(t.data.verdict)}<p class="body">${esc(t.data.text)}</p></div>`;
SHEETS.order = id => {
  const o = CD.find(id); if (!o) return null;
  const d = o.data, s = Store.staff, own = isMine(o) || isDir(), list = talksOf(id), done = d.status === 'closed', btn = (a, t, c = '') => `<button class="${c}" data-act="order" data-v="${a}" data-id="${esc(id)}">${t}</button>`;
  const read = CD.items('reading').find(r => r.data.ref === id);
  const desk = !s ? '' : d.status === 'chair' ? (Store.chair ? `<form class="inset" data-form="refuse" data-id="${esc(id)}"><p>陣營指令要主席核可才會交給記者團。</p><div class="row">${btn('pass', '核可', 'primary')}</div><div class="say"><input name="text" required maxlength="300" placeholder="退回理由" aria-label="退回理由"><button>退回</button></div></form>` : '<p class="note">等主席核可。</p>')
    : d.status === 'refused' ? '' : `<div class="inset"><div class="row"><span>${d.claim ? `由 <b>${esc(d.claim.name)}</b> 處理` : '還沒有人認領'}</span><span class="push row">${!d.claim ? btn('claim', '認領', 'primary') : own && !done ? btn('unclaim', '放回佇列') : ''}</span></div>
      <div class="row"><label class="inline">分類<select data-cat="${esc(id)}">${opts(CATS, d.cat)}</select></label>${read ? '<span class="tag orange">在閱讀清單</span>' : `<button data-act="toRead" data-id="${esc(id)}">請總監看</button>`}<button data-act="writeNews" data-from="${esc(id)}">${d.news ? '再做一則新聞' : '做成新聞'}</button>${d.shown ? '<span class="tag blue">已放到討論區</span>' : ''}</div></div>`;
  const reply = s && d.claim && own && !done && !['chair', 'refused'].includes(d.status) ? `<form data-form="answer" data-id="${esc(id)}"><label>回覆<textarea name="text" required maxlength="4000" placeholder="發生了什麼事、遇到什麼阻力"></textarea></label>
      <div class="picks four">${[['', '只回覆'], ...Object.entries(VERDICT).map(([k, [t]]) => [k, t])].map(([k, t]) => `<label class="pick"><input type="radio" name="verdict" value="${k}"${k === (d.verdict || '') ? ' checked' : ''}><span><b>${t}</b></span></label>`).join('')}</div>
      <div class="row"><button class="primary">送出回覆</button><span class="push row">${btn(d.talk ? 'mute' : 'unmute', d.talk ? '關閉討論' : '開放討論')}${btn('close', '結案')}</span></div></form>`
    : s && done && own ? `<div class="row">${btn('reopen', '重新開啟')}</div>` : '';
  const say = !s && o.who.includes(myLand()) ? (d.talk ? `<form class="say" data-form="say" data-id="${esc(id)}"><input name="text" required maxlength="2000" placeholder="回話" aria-label="回話"><button class="primary">送出</button></form>` : list.length ? '<p class="mute">討論已關閉。</p>' : '') : '';
  return { title: `<span class="num">${o.no}</span>　${esc(d.title)}`, body: `<div class="row">${stepTag(o)}${verdictTag(d.verdict)}${secrecy(o)}<span class="tag">${esc(d.cat)}</span><span class="tag">${MODE[d.mode]}</span></div>
    <p class="by"><b>${esc(fromLine(o))}</b><span class="mute">　${esc(clock(o.created_at))}${d.agendaTitle ? `　${esc(d.agendaTitle)}` : ''}</span></p><p class="body read">${esc(d.text)}</p>${d.status === 'refused' ? `<p class="note">主席退回：${esc(d.reason)}</p>` : ''}
    ${desk}${list.length ? `<div class="thread">${list.map(bubble).join('')}</div>` : ''}${reply}${say}${isDir() ? `<p class="gap"><button class="link red" data-act="drop" data-id="${esc(id)}" data-ask="刪除這則指令和所有討論？無法復原。">刪除指令</button></p>` : ''}` };
};
ACTIONS.order = async el => {
  const { v, id } = el.dataset;
  if (v === 'close' && !CD.find(id).data.verdict && !confirm('還沒有寫成立或不成立，確定結案？')) return 'still';
  await act(id, { mute: 'talk', unmute: 'talk' }[v] || v, v === 'mute' ? { on: false } : v === 'unmute' ? { on: true } : {});
  toast({ claim: '已認領', unclaim: '已放回佇列', pass: '已核可', close: '已結案', reopen: '已重新開啟', mute: '討論已關閉', unmute: '討論已開放' }[v]);
};
ACTIONS.toRead = async el => { const why = prompt('要總監看什麼？（可以不填）'); if (why === null) return 'still'; await CD.call('cd_put', { p_room: Store.room, p_kind: 'reading', p_id: null, p: { ref: el.dataset.id, text: why } }); toast('已加入閱讀清單'); };
SUBMIT.refuse = async (v, form) => { await act(form.dataset.id, 'refuse', v); toast('已退回'); };
SUBMIT.answer = async (v, form) => { await act(form.dataset.id, 'reply', v); toast('已回覆'); };
SUBMIT.say = async (v, form) => { await CD.call('cd_say', { p_id: form.dataset.id, p_text: v.text }); };
