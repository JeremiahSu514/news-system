// 投稿平台：新聞稿（代表送審，記者團和主席團審核）、國家行動（送出、處理）、討論區（公開的行動）。
/* ---------- 新聞稿的進程 ---------- */
const draftTag = p => { const [t, c] = DRAFT[p.data.status || 'published']; return `<span class="tag ${c}">${t}</span>`; };
const draftRows = l => `<ul class="todo">${l.map(p => `<li><button data-act="sheet" data-s="write" data-id="${esc(p.id)}">${icon('feed')}<span><b>${esc(p.data.title)}</b><small>${esc(credit(p))}</small></span><small class="num">${ago(p.created_at)}</small></button></li>`).join('')}</ul>`;
const draftCard = p => `<button class="card ocard" data-act="sheet" data-s="${isPublished(p) ? 'news' : 'write'}" data-id="${esc(p.id)}"><span class="row">${draftTag(p)}${credit(p) ? `<span class="tag">${esc(credit(p))}</span>` : ''}</span>
  <b class="t">${esc(p.data.title)}</b>${p.data.status === 'returned' ? `<span class="body">${esc(p.data.reason)}</span>` : ''}<span class="meta"><span>${p.data.by ? `${esc(p.data.by)}審` : isPublished(p) ? esc(speaker(p) || '記者團') : ''}</span><span>${ago(pubAt(p))}</span></span></button>`;
const lane = (t, l, note) => `<section class="lane"><h3>${t}<b class="num">${l.length || ''}</b></h3>${l.join('') || `<p class="mute">${note}</p>`}</section>`;
function newsDesk() {
  const all = drafts(), pick = k => all.filter(p => p.data.status === k);
  if (Store.staff) return `<div class="board">${lane('待審', pick('submitted').map(draftCard), '沒有待審的稿子。')}${lane('退回修改', pick('returned').reverse().map(draftCard), '沒有退回的稿子。')}${lane('已刊出', news().reverse().slice(0, 12).map(draftCard), '還沒有新聞。')}</div>`;
  const own = [...drafts(), ...news().filter(p => Store.own(p))].reverse();
  return `<div class="cols"><section class="card"><h3 class="gapb">寫新聞</h3>${newsForm()}</section><div>${own.map(draftCard).join('') || empty('送出的稿子會排在這裡，看得到審到哪一步。')}</div></div>`;
}

/* ---------- 國家行動 ---------- */
const STEP = { chair: ['已停用', ''], refused: ['已退回', 'red'], queue: ['待處理', 'orange'], claimed: ['處理中', 'blue'], answered: ['已回覆', 'green'], reply: ['代表回話', 'orange'], closed: ['已結案', ''] };
const VERDICT = { ok: ['成立', 'green'], part: ['部分成立', 'orange'], no: ['不成立', 'red'] };
const orders = () => CD.items('directive');
const talksOf = id => CD.items('talk').filter(t => t.data.ref === id);
const stepTag = o => { const [t, c] = STEP[o.data.status]; return `<span class="tag ${c}">${t}</span>`; };
const verdictTag = v => VERDICT[v] ? `<span class="tag ${VERDICT[v][1]}">${VERDICT[v][0]}</span>` : '';
const secrecy = o => `<span class="tag ${o.data.open ? 'blue' : 'dark'}">${o.data.open ? '公開' : '不公開'}</span>`;
const isMine = o => o.data.claim?.id === Store.me;

// 推演讀的是這個格式；改版前送出的國家行動也算進來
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

let orderPage = 'news', filter = { q: '', own: false }, showClosed = false, expand = false;
const orderCard = o => `<button class="card ocard" data-act="sheet" data-s="order" data-id="${esc(o.id)}">
  <span class="row"><b class="num">${o.no}</b>${Store.staff && !['closed', 'refused', 'chair'].includes(o.data.status) ? '' : stepTag(o)}${secrecy(o)}${verdictTag(o.data.verdict)}</span>
  <b class="t">${esc(o.data.title)}</b>${expand ? `<span class="body">${esc(o.data.text)}</span>` : ''}
  <span class="meta"><span>${esc(o.who.join('、'))}</span><span>${o.data.claim ? esc(o.data.claim.name) + '　' : ''}${ago(o.created_at)}</span></span></button>`;
const match = o => { const q = filter.q.trim(); return (!q || String(o.no) === q || [o.data.title, o.data.text, ...o.who].some(s => s.includes(q))) && (!filter.own || isMine(o)); };
function board() {
  const all = orders().filter(match), at = (...k) => all.filter(o => k.includes(o.data.status)), closed = at('closed', 'refused', 'chair').reverse();
  return `<div class="filters card flat"><input type="search" data-filter="q" value="${esc(filter.q)}" placeholder="編號、國家或內文" aria-label="搜尋">
      <label class="switch">我處理的<input type="checkbox" data-filter="own"${filter.own ? ' checked' : ''}></label><label class="switch">展開內文<input type="checkbox" data-expand${expand ? ' checked' : ''}></label><button data-act="orderPage" data-v="new">代為登錄</button></div>
    <div class="board">${lane('待處理', at('queue').map(orderCard), '都有人處理了。')}${lane('處理中', at('reply', 'claimed').sort((a, b) => (b.data.status === 'reply') - (a.data.status === 'reply')).map(orderCard), '沒有進行中的行動。')}${lane('已回覆', at('answered').reverse().map(orderCard), '回覆後會排在這裡，直到結案。')}</div>
    ${closed.length ? `<button class="link" data-act="toggleClosed">${showClosed ? '收起' : '顯示'}已結案（${closed.length}）</button>${showClosed ? `<div class="grid dim">${closed.map(orderCard).join('')}</div>` : ''}` : ''}
    ${isDir() ? fold('orderConf', '設定', `<label class="switch gapb">開放代表送出<input type="checkbox" data-set="open"${conf().open ? ' checked' : ''}></label><form class="row" data-form="gapSet"><label class="inline">同一國兩則之間至少隔<input name="timer" type="number" min="0" max="7200" required value="${conf().timer}">秒</label><button>儲存</button></form>`, 'card compose') : ''}`;
}
// 送出間隔：資料庫會擋，這裡只是把剩下的秒數顯示出來
const waitLeft = () => { const last = orders().filter(o => o.data.by === myLand()).at(-1); return last ? Math.ceil(conf().timer - (Date.now() + live.skew - Date.parse(last.created_at)) / 1000) : 0; };
const sendLabel = () => { const w = waitLeft(); return w > 0 ? `${Math.floor(w / 60)}:${pad2(w % 60)} 後可以再送` : '送出'; };
setInterval(() => document.querySelectorAll('[data-wait]').forEach(b => { const t = sendLabel(); if (b.textContent !== t) b.textContent = t; b.disabled = waitLeft() > 0; }), 500);
function orderForm() {
  const staff = Store.staff;
  if (!staff && !conf().open) return '<div class="card"><h3>國家行動目前關閉</h3></div>';
  return `<form class="card" data-form="order"><h3>${staff ? '代為登錄國家行動' : '國家行動'}</h3>
    ${staff ? `<label>國家<input name="country" list="countries" required maxlength="40" autocomplete="off"></label>${countryList()}` : ''}
    <label>標題<input name="title" required maxlength="120"></label>
    <label>要做什麼<textarea name="text" required maxlength="6000" placeholder="誰去做、對象是誰、動用多少人力或經費"></textarea></label>
    <label>提案方式<select name="mode" data-mode>${opts([['solo', '單獨'], ['group', '和其他國家聯合']])}</select></label>
    <div data-with hidden><label>共同提案國</label>${landPick('with', { skip: [myLand()] })}</div>
    <div class="picks"><label class="pick"><input type="radio" name="open" value="1" required><span><b>公開</b>成立後全場看得到</span></label>
    <label class="pick"><input type="radio" name="open" value="" required><span><b>不公開</b>只有提案國、記者團和主席團看得到</span></label></div>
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
  const own = orders().filter(o => o.who.includes(myLand())).reverse();
  $('#view').innerHTML = head('投稿平台', agendaLine(), seg('orderPage', [['news', '新聞稿'], ['list', '國家行動'], ['forum', '討論區']], orderPage === 'new' ? 'list' : orderPage))
    + (orderPage === 'news' ? newsDesk() : orderPage === 'forum' ? forum() : Store.staff ? (orderPage === 'new' ? `<div class="narrow">${orderForm()}</div>` : board())
      : `<div class="cols"><div>${orderForm()}</div><div>${own.map(orderCard).join('') || empty('送出的行動會排在這裡，看得到處理到哪一步。')}</div></div>`);
};
ACTIONS.orderPage = async el => { orderPage = el.dataset.v; };
ACTIONS.toggleClosed = async () => { showClosed = !showClosed; };
document.addEventListener('input', e => { if (e.target.dataset.filter !== 'q') return; filter.q = e.target.value; clearTimeout(forum.t); forum.t = setTimeout(() => { const p = e.target.selectionStart; render(true, false); const q = $('[data-filter=q]'); if (q) { q.focus(); q.setSelectionRange(p, p); } }, 250); });
document.addEventListener('change', e => {
  const d = e.target.dataset;
  if (d.filter === 'own') { filter.own = e.target.checked; render(true, false); }
  if (d.expand !== undefined) { expand = e.target.checked; render(true, false); }
  if (d.mode !== undefined) e.target.form.querySelector('[data-with]').hidden = e.target.value !== 'group';
  if (d.agenda !== undefined) { showAgenda = e.target.value; render(true, false); }
});
SUBMIT.order = async (v, form) => {
  await CD.call('cd_send', { p_room: Store.room, p: { ...v, open: v.open === '1', with: many(form, 'with') } });
  if (Store.staff) orderPage = 'list';
  toast(Store.staff ? '已登錄' : '已送出');
};
SUBMIT.gapSet = async v => { await setConf({ timer: Number(v.timer) }); toast('已儲存'); };

/* ---------- 單則國家行動 ---------- */
const act = (id, a, p = {}) => CD.call('cd_act', { p_id: id, p_act: a, p });
const bubble = t => `<div class="bubble ${t.data.staff === !!Store.staff ? 'me' : ''}"><small>${esc(t.data.by)}　${esc(clock(t.created_at))}</small>${verdictTag(t.data.verdict)}<p class="body">${esc(t.data.text)}</p></div>`;
SHEETS.order = id => {
  const o = CD.find(id); if (!o) return null;
  const d = o.data, s = Store.staff, own = !d.claim || isMine(o) || isDir(), list = talksOf(id), done = d.status === 'closed', off = ['chair', 'refused'].includes(d.status), btn = (a, t, c = '') => `<button type="button" class="${c}" data-act="order" data-v="${a}" data-id="${esc(id)}">${t}</button>`;
  const desk = !s || off ? '' : `<div class="inset"><div class="row"><span>${d.claim ? `由 <b>${esc(d.claim.name)}</b> 處理` : '還沒有人處理'}</span><span class="push row">${!d.claim ? btn('claim', '我來處理') : own && !done ? btn('unclaim', '放回待處理') : ''}<button data-act="writeNews" data-from="${esc(id)}">${d.news ? '再做一則新聞' : '做成新聞'}</button></span></div></div>`;
  const reply = off || !s || !own ? '' : done ? `<div class="row">${btn('reopen', '重新開啟')}</div>` : `<form data-form="answer" data-id="${esc(id)}"><label>回覆<textarea name="text" required maxlength="4000" placeholder="發生了什麼事、遇到什麼阻力"></textarea></label>
      <div class="picks four">${[['', '只回覆'], ...Object.entries(VERDICT).map(([k, [t]]) => [k, t])].map(([k, t]) => `<label class="pick"><input type="radio" name="verdict" value="${k}"${k === (d.verdict || '') ? ' checked' : ''}><span><b>${t}</b></span></label>`).join('')}</div>
      <div class="row"><button class="primary">送出回覆</button>${d.claim ? `<span class="push row">${btn(d.talk ? 'mute' : 'unmute', d.talk ? '關閉討論' : '開放討論')}${btn('close', '結案')}</span>` : ''}</div></form>`;
  const say = !s && o.who.includes(myLand()) ? (d.talk ? `<form class="say" data-form="say" data-id="${esc(id)}"><input name="text" required maxlength="2000" placeholder="回話" aria-label="回話"><button class="primary">送出</button></form>` : list.length ? '<p class="mute">討論已關閉。</p>' : '') : '';
  return { title: `<span class="num">${o.no}</span>　${esc(d.title)}`, body: `<div class="row">${stepTag(o)}${verdictTag(d.verdict)}${secrecy(o)}</div>
    <p class="by"><b>${esc(o.who.join('、'))}</b><span class="mute">　${esc(clock(o.created_at))}${d.agendaTitle ? `　${esc(d.agendaTitle)}` : ''}</span></p><p class="body read">${esc(d.text)}</p>${d.status === 'refused' ? `<p class="note">退回：${esc(d.reason)}</p>` : ''}
    ${desk}${list.length ? `<div class="thread">${list.map(bubble).join('')}</div>` : ''}${reply}${say}${isDir() ? `<p class="gap"><button class="link red" data-act="drop" data-id="${esc(id)}" data-ask="刪除這則行動和所有討論？無法復原。">刪除</button></p>` : ''}` };
};
ACTIONS.order = async el => {
  const { v, id } = el.dataset;
  if (v === 'close' && !CD.find(id).data.verdict && !confirm('還沒有寫成立或不成立，確定結案？')) return 'still';
  await act(id, { mute: 'talk', unmute: 'talk' }[v] || v, v === 'mute' ? { on: false } : v === 'unmute' ? { on: true } : {});
  toast({ claim: '由你處理', unclaim: '已放回', close: '已結案', reopen: '已重新開啟', mute: '討論已關閉', unmute: '討論已開放' }[v]);
};
// 還沒有人處理的，回覆時順便認領
SUBMIT.answer = async (v, form) => { const id = form.dataset.id; if (!CD.find(id).data.claim) await act(id, 'claim'); await act(id, 'reply', v); toast('已回覆'); };
SUBMIT.say = async (v, form) => { await CD.call('cd_say', { p_id: form.dataset.id, p_text: v.text }); };
