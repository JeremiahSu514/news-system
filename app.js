// 外殼、新聞報導、投稿平台。其他分頁各有一個檔案，載入順序見 index.html。
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const opts = (list, sel) => list.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}"${v === sel ? ' selected' : ''}>${esc(t)}</option>`; }).join('');

const VIEWS = {}, ACTIONS = {}, SUBMIT = {}; // 各分頁的畫面、按鈕、表單
let items = [], tab = 'feed';
const by = kind => items.filter(i => i.kind === kind);
const find = id => items.find(i => i.id === id);
const agenda = () => by('agenda').at(-1);
const isPublished = p => (p.data.status || 'published') === 'published';
const current = () => agenda()?.data.status === 'closed' ? undefined : agenda(); // 進行中的議程
const mine = i => Store.staff || Store.own(i);
const clock = t => new Date(t).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
const pad2 = n => String(n).padStart(2, '0');
const { linkify } = DocView;
const GROUP = { chair: '主席團', press: '記者團', member: '代表團' };

function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 3500);
}
async function run(fn) { try { await fn(); } catch (e) { toast('失敗：' + e.message); } }

/* ---------- 更新畫面 ---------- */
// 使用者正在填寫時先不重畫，填完再補上
const typing = () => document.activeElement?.matches('#view input,#view textarea,#view select') ||
  [...document.querySelectorAll('#view form [name]')].some(el => ['checkbox', 'radio'].includes(el.type) ? el.checked !== el.defaultChecked : el.tagName === 'SELECT' ? el.dataset.was !== undefined && el.value !== el.dataset.was : el.value !== el.defaultValue);
let waiting = false, soon;
function refresh(force) {
  items = Store.items();
  window.onItems?.();
  if (!force && typing()) { waiting = true; return; }
  waiting = false;
  render();
}
const refreshSoon = () => { clearTimeout(soon); soon = setTimeout(() => refresh(false), 120); }; // 短時間內很多筆一起到時只畫一次
document.addEventListener('focusout', () => { if (waiting) setTimeout(() => { if (waiting && !typing()) refresh(false); }, 200); });

const scrolled = {};
const go = t => {
  scrolled[tab] = scrollY;
  tab = t; render();
  scrollTo(0, scrolled[t] || 0);
};
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let shownTab = null;
function appear() {
  if (shownTab === tab) return;
  const first = shownTab === null;
  shownTab = tab;
  if (!first && !calm()) $(tab === 'floor' ? '#floor' : '#view').animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.22,.7,.25,1)' });
}

const TABS = [['feed', '新聞報導'], ['action', '投稿平台'], ['progress', '推演進程'], ['media', '當地媒體'], ['speak', '發言登記'], ['floor', '主持台'], ['docs', '文件'], ['people', '成員']];
const canSee = k => k !== 'people' || (Store.online && Store.main);
function render() {
  const inside = !Store.online || !!Store.room;
  document.body.classList.toggle('inside', inside);
  if (!inside) { tab = 'feed'; shownTab = null; }
  if (!canSee(tab)) tab = 'feed';
  document.body.classList.toggle('on-floor', inside && tab === 'floor');
  floorFollow();
  $('#session').innerHTML = !inside ? '' : !Store.online ? '<span class="who">單機模式</span>'
    : `<span class="who"><small>${GROUP[Store.role]}</small>${esc(Store.seat?.name || (Store.main ? '主席' : Store.room))}</span><button data-act="logout">登出</button>`;
  if (!inside) { $('#tabs').innerHTML = ''; return viewGate(); }
  VIEWS[tab]();
  renderTabs();
  appear();
}
function renderTabs() {
  const html = TABS.filter(([k]) => canSee(k))
    .map(([k, t]) => { const n = window.badge?.(k); return `<button class="${k === tab ? 'on' : ''}" data-tab="${k}"${k === tab ? ' aria-current="page"' : ''}>${k === 'floor' && !Store.chair ? '會場' : t}${n ? `<span class="dot">${n}</span>` : ''}</button>`; }).join('');
  const nav = $('#tabs');
  if (nav.innerHTML === html) return;
  nav.innerHTML = html;
  const on = nav.querySelector('.on'); // 手機上分頁列會捲動，讓目前這一頁留在看得到的位置
  if (on) nav.scrollLeft = on.offsetLeft - nav.offsetLeft - (nav.clientWidth - on.offsetWidth) / 2;
}

/* ---------- 共用的小零件 ---------- */
const head = (title, sub = '', right = '') => `<div class="head"><div><h2 class="title">${esc(title)}</h2>${sub ? `<p class="sub">${sub}</p>` : ''}</div>${right ? `<div class="row">${right}</div>` : ''}</div>`;
const more = (t, label = '查看') => `<button class="more" data-tab="${t}">${label}</button>`;
const empty = t => `<div class="card empty">${esc(t)}</div>`;
const agendaNo = a => pad2(by('agenda').indexOf(a) + 1);
const agendaLine = () => { const a = agenda(); return a ? `議程 ${agendaNo(a)}　${esc(a.data.title)}` : '議程尚未開始'; };
// 展開的區塊重畫後維持展開
const opened = new Set();
const fold = (key, label, body, cls = '') => `<details class="${cls}" data-k="${esc(key)}"${opened.has(key) ? ' open' : ''}><summary>${label}</summary>${body}</details>`;
document.addEventListener('toggle', e => { const k = e.target.dataset?.k; if (k) opened[e.target.open ? 'add' : 'delete'](k); }, true);

/* ---------- 登入：帳號密碼 → 邀請碼 → 代表選國家 ---------- */
const COUNTRIES = '約旦、阿拉伯聯合大公國、巴林、突尼西亞、阿爾及利亞、吉布地、沙烏地阿拉伯、蘇丹、敘利亞、索馬利亞、伊拉克、阿曼、巴勒斯坦、卡達、葛摩、科威特、黎巴嫩、利比亞、埃及、摩洛哥、茅利塔尼亞、葉門'.split('、');
const countryList = `<datalist id="countries">${COUNTRIES.map(n => `<option value="${n}">`).join('')}</datalist>`;
// 邀請連結帶著邀請碼；放在 # 後面，不會傳到網站伺服器
const invited = location.hash.match(/^#code=([\w-]{1,60})$/)?.[1];
if (invited) { localStorage.setItem('newsroom.want', invited); history.replaceState(null, '', location.pathname); }
let signUp = !!invited;
function viewGate() {
  const who = Store.user && `<p class="mute">帳號 ${esc(Store.user)}<button type="button" class="link" data-act="logout">登出</button></p>`;
  $('#view').innerHTML = `<section class="gate"><img src="emblem.png" alt="" width="150">` + (
    !Store.user ? `<h2 class="title">議場新聞系統</h2><p class="sub">阿拉伯國家聯盟首腦理事會</p>
      <form class="card" data-form="sign"><div class="seg wide">${[[false, '登入'], [true, '註冊']].map(([v, t]) => `<button type="button" data-act="signMode" data-v="${v ? 1 : ''}" class="${v === signUp ? 'on' : ''}" aria-pressed="${v === signUp}">${t}</button>`).join('')}</div>
      <label>帳號${signUp ? '<small>英文或數字，至少 3 個字</small>' : ''}<input name="user" required minlength="3" maxlength="30" autocomplete="username" autocapitalize="none" spellcheck="false"></label>
      <label>密碼${signUp ? '<small>至少 8 個字</small>' : ''}<input name="pass" type="password" required minlength="${signUp ? 8 : 1}" maxlength="72" autocomplete="${signUp ? 'new' : 'current'}-password"></label>
      <button class="primary">${signUp ? '註冊並登入' : '登入'}</button></form>`
    : !Store.waiting ? `<h2 class="title">輸入邀請碼</h2>
      <form class="card" data-form="join"><label>邀請碼<input name="code" class="code" required maxlength="40" value="${esc(localStorage.getItem('newsroom.want') || '')}" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>
      <button class="primary">進入房間</button><button type="button" class="link" data-act="openRoom">我是主辦人，開新房間</button></form>${who}`
    : `<h2 class="title">選擇國家</h2><p class="sub">房號 <b class="code">${esc(Store.waiting)}</b></p>
      <form class="card" data-form="country"><label>國家<input name="name" list="countries" required maxlength="40" placeholder="輸入或選擇國家" autocomplete="off"></label>${countryList}
      <button class="primary">進入會場</button><p class="note">送出後只有房主可以更改。</p></form>${who}<p><button class="link" data-act="leave">換邀請碼</button></p>`) + '</section>';
}

/* ---------- 國家行動 ----------
   代表送出的內容存成 note，資料庫只讓本人和記者團、主席團讀得到。
   選「公開」的，通過後另外存一份 event 給全場看；選「不公開」的不會有這一份。 */
const ACT = { submitted: '待審', approved: '已通過', returned: '退回' };
const actions = id => by('note').filter(n => n.data.type === 'action' && (!id || n.data.agendaId === id));
const queue = () => actions().filter(n => n.data.status === 'submitted');
const publicActions = id => {
  const seen = new Set();
  return by('event').filter(e => e.data.type === 'action' && e.data.agendaId === id && !seen.has(e.data.noteId) && seen.add(e.data.noteId));
};
const secrecy = n => `<span class="tag ${n.data.open ? 'blue' : 'dark'}">${n.data.open ? '公開' : '不公開'}</span>`;
const state = n => `<span class="tag ${{ submitted: 'orange', approved: 'green', returned: 'red' }[n.data.status]}">${ACT[n.data.status]}</span>`;
const speaker = r => seats.find(s => s.id === r.seat)?.name || r.data.from || r.data.station;
const myName = () => Store.seat?.name || (Store.chair ? '主席' : Store.staff ? '記者團' : '');
const repliesOf = id => by('reply').filter(r => r.data.postId === id);
function replies(id) {
  const list = repliesOf(id);
  return fold('r' + id, `回應${list.length ? `<b class="num">${list.length}</b>` : ''}`, list.map(r => `<div class="reply"><b>${esc(speaker(r))}</b><span>${esc(r.data.text)}</span>${mine(r) ? `<button class="link red" data-act="del" data-id="${esc(r.id)}">刪除</button>` : ''}</div>`).join('')
    + `<form class="say" data-form="reply" data-id="${esc(id)}">${myName() ? '' : '<input name="from" required maxlength="40" placeholder="國家" aria-label="國家" class="short">'}
      <input name="text" required maxlength="1000" placeholder="回應" aria-label="回應"><button>送出</button></form>`, 'replies noprint');
}
let showAgenda = '';

VIEWS.action = () => {
  const now = current(), all = by('agenda'), at = find(showAgenda) || agenda();
  const own = actions().filter(n => Store.own(n)).reverse();
  // 主席沒有國家身分，可以替交紙本的代表登錄
  const form = Store.staff && Store.seat ? '' : !now ? empty('目前沒有進行中的議程。')
    : !Store.staff && own.some(n => n.data.agendaId === now.id && n.data.status !== 'returned') ? '<div class="card done"><h3>本議程的行動已送出</h3></div>'
    : `<form class="card" data-form="action"><h3>${Store.staff ? '代為登錄' : '送出國家行動'}</h3>
      ${Store.seat ? '' : '<label>國家<input name="from" required maxlength="40"></label>'}
      <label>我國做了什麼<textarea name="text" required maxlength="1000"></textarea></label>
      <div class="picks"><label class="pick"><input type="radio" name="open" value="1" required><span><b>公開</b>全場看得到</span></label>
      <label class="pick"><input type="radio" name="open" value="0" required><span><b>不公開</b>只有主席團和記者團看得到</span></label></div>
      <button class="primary">送交記者團</button></form>`;
  const review = Store.staff ? `<h3 class="sec">待審<b class="num">${queue().length}</b></h3>` + (queue().map(n => `<form class="card" data-form="review" data-id="${esc(n.id)}"><div class="row">${secrecy(n)}<span class="mute">${esc(n.data.agendaTitle)}　${esc(clock(n.created_at))}</span></div>
      <h3>${esc(n.data.from)}</h3><p class="body">${esc(n.data.text)}</p>
      <label>退回理由<input name="reason" maxlength="300"></label>
      <div class="row"><button class="primary" value="approved">通過</button><button value="returned">退回</button></div></form>`).join('') || empty('沒有待審的行動。')) : '';
  const mineList = !Store.staff && own.length ? `<h3 class="sec">我的行動</h3>${own.map(n => `<div class="card flat"><div class="row">${state(n)}${secrecy(n)}<span class="mute">${esc(n.data.agendaTitle)}</span></div>
      <p class="body">${esc(n.data.text)}</p>${n.data.status === 'returned' ? `<p class="note">退回理由：${esc(n.data.reason)}</p>` : ''}</div>`).join('')}` : '';
  const hidden = Store.staff && at ? actions(at.id).filter(n => n.data.status === 'approved' && !n.data.open) : [];
  $('#view').innerHTML = head('投稿平台', agendaLine(), all.length > 1 ? `<select data-agenda aria-label="議程">${opts(all.map((a, i) => [a.id, `議程 ${pad2(i + 1)}　${a.data.title}`]).reverse(), at.id)}</select>` : '')
    + `<div class="cols"><div>${form}${review}${mineList}</div><div><h3 class="sec">討論區</h3>
    ${at ? publicActions(at.id).reverse().map(e => `<article class="card lift"><div class="row"><h3>${esc(e.data.from)}</h3><span class="mute push">${esc(clock(e.created_at))}</span></div>
      <p class="body">${esc(e.data.text)}</p>${Store.staff ? `<button class="link red" data-act="del" data-id="${esc(e.id)}">刪除</button>` : ''}${replies(e.id)}</article>`).join('') || empty('還沒有公開的行動。') : empty('議程尚未開始。')}
    ${hidden.length ? `<h3 class="sec">不公開<small>只有主席團和記者團看得到</small></h3>${hidden.map(n => `<div class="card flat"><h3>${esc(n.data.from)}</h3><p class="body">${esc(n.data.text)}</p></div>`).join('')}` : ''}</div></div>`;
};

/* ---------- 新聞報導 ---------- */
const DESK = { name: '記者團', real: '' };
const newsPost = (title, body, a = agenda()) => ({ form: 'Breaking News', title, body, status: 'published', station: DESK, agendaTitle: a?.data.title || '', agendaId: a?.id || '' });
const isLocal = p => p.data.form === '當地報導';
const news = () => by('post').filter(p => isPublished(p) && !isLocal(p));
let openNews = '';
const showTools = p => Store.staff ? `<div class="row noprint">${by('floor').at(-1)?.data.show === p.id ? '<button data-act="hideDoc">收起投影</button>' : `<button data-act="showDoc" data-id="${esc(p.id)}">投影</button>`}<button class="link red" data-act="del" data-id="${esc(p.id)}">刪除</button></div>` : '';
VIEWS.feed = () => {
  const list = news().reverse(), lead = list.find(p => p.id === openNews) || list[0], a = agenda();
  const places = situation().slice(0, 4), local = by('post').filter(p => isPublished(p) && isLocal(p)).slice(-3).reverse();
  $('#view').innerHTML = head('新聞報導', '', Store.staff ? '<button data-act="print" class="noprint">列印</button>' : '')
    + (Store.staff ? fold('post', '發布新聞', `<form data-form="post"><label>標題<input name="title" required maxlength="120"></label><label>內文<textarea name="body" required maxlength="8000"></textarea></label><button class="primary">發布</button></form>`, 'card compose noprint') : '')
    + `<div class="bento">
    <article class="card hero">${lead ? `<div class="row"><span class="breaking">Breaking News</span><span class="tag">模擬</span><span class="mute">${esc(lead.data.agendaTitle)}　${esc(clock(lead.created_at))}</span></div>
      <h3>${esc(lead.data.title)}</h3>${lead.data.lead ? `<p class="body">${linkify(lead.data.lead)}</p>` : ''}<div class="body">${linkify(lead.data.body)}</div>${showTools(lead)}${replies(lead.id)}` : '<h3>還沒有新聞</h3>'}</article>
    <section class="card tile lift noprint"><div class="row"><small>目前議程</small>${more('progress')}</div><b class="figure">${a ? agendaNo(a) : '—'}</b><h3>${a ? esc(a.data.title) : '尚未開始'}</h3>${a ? `<span class="tag ${a === current() ? 'green' : ''}">${a === current() ? '進行中' : '已結束'}</span>` : ''}</section>
    <section class="card tile lift noprint"><div class="row"><small>正在發言</small>${more('speak', Store.staff ? '查看' : '登記')}</div><div data-live="speaker">${speakerTile()}</div></section>
    <section class="card tile half lift noprint"><div class="row"><small>目前局勢</small>${more('progress')}</div>${places.length ? stateRows(places) : '<p class="mute">第一個議程結束後更新。</p>'}</section>
    <section class="card tile half lift noprint"><div class="row"><small>當地媒體</small>${more('media')}</div>${local.map(p => `<button class="headline" data-tab="media"><small style="--c:${outletColor(p)}">${esc(p.data.station.name)}</small>${esc(p.data.title)}</button>`).join('') || '<p class="mute">還沒有報導。</p>'}</section>
    </div>
    ${list.length > 1 ? `<h3 class="sec noprint">所有新聞</h3><div class="grid noprint">${list.map(p => `<button class="card lift story${p === lead ? ' on' : ''}" data-act="openNews" data-id="${esc(p.id)}"><small>${esc(clock(p.created_at))}</small><b>${esc(p.data.title)}</b><span>${esc(String(p.data.lead || p.data.body || '').slice(0, 90))}</span></button>`).join('')}</div>` : ''}`;
};

/* ---------- 事件 ---------- */
ACTIONS.signMode = async el => { signUp = !!el.dataset.v; };
ACTIONS.openRoom = async () => {
  if (!confirm('開一個新房間，並由你當房主？')) return;
  await Store.openRoom();
  tab = 'people'; // 先看到三組邀請碼
  await enter();
};
ACTIONS.logout = async () => { await Store.logout(); items = []; };
ACTIONS.leave = async () => { Store.leave(); items = []; };
ACTIONS.openNews = async el => { openNews = el.dataset.id; scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' }); };
SUBMIT.sign = async v => { await Store[signUp ? 'register' : 'login'](v.user, v.pass); signUp = false; await Store.restore(); await enter(); };
SUBMIT.join = async v => { await Store.useCode(v.code); localStorage.removeItem('newsroom.want'); await enter(); };
SUBMIT.country = async v => { await Store.pickCountry(v.name); await enter(); };
SUBMIT.action = async v => {
  items = await Store.pull(['agenda', 'note']); // 主席可能剛結束議程，先讀最新狀態
  const a = current(), from = (Store.seat?.name || v.from).trim();
  if (!a) throw new Error('議程已結束');
  if (actions(a.id).some(n => (Store.own(n) || Store.staff) && n.data.from === from && n.data.status !== 'returned')) throw new Error('本議程已經送出過一則');
  await Store.add('note', { type: 'action', to: 'press', from, text: v.text, open: v.open === '1', status: 'submitted', agendaId: a.id, agendaTitle: a.data.title });
  toast('已送交記者團');
};
SUBMIT.review = async (v, form, btn) => {
  const n = find(form.dataset.id), status = btn?.value === 'returned' ? 'returned' : 'approved';
  if (status === 'returned' && !v.reason.trim()) throw new Error('請填退回理由');
  await Store.update(n.id, { ...n.data, status, reason: status === 'returned' ? v.reason : '' }, 'submitted');
  if (status === 'approved' && n.data.open) {
    const { from, text, agendaId, agendaTitle } = n.data;
    try { await Store.add('event', { type: 'action', noteId: n.id, from, text, agendaId, agendaTitle }); }
    catch (e) { await Store.update(n.id, n.data); throw e; } // 沒公開成功就退回待審，不會卡在中間
  }
  toast(status === 'returned' ? '已退回' : n.data.open ? '已公開到討論區' : '已通過，不公開');
};
SUBMIT.post = async v => { await Store.add('post', newsPost(v.title, v.body)); openNews = ''; opened.delete('post'); toast('新聞已發布'); };
SUBMIT.reply = async (v, form) => { await Store.add('reply', { postId: form.dataset.id, from: myName() || v.from, text: v.text }); };

document.addEventListener('submit', e => {
  e.preventDefault();
  const form = e.target, btn = e.submitter;
  if (btn) btn.disabled = true;
  run(async () => {
    await SUBMIT[form.dataset.form](Object.fromEntries(new FormData(form)), form, btn);
    form.reset();
    refresh(true);
  }).finally(() => { if (btn) btn.disabled = false; });
});

document.addEventListener('click', e => {
  const el = e.target.closest('[data-tab],[data-act]');
  if (!el) return;
  const { tab: t, act, id } = el.dataset;
  if (t) return go(t);
  if (act === 'print') return print();
  if (act === 'del') { if (confirm('確定刪除？無法復原。')) run(async () => { await Store.remove(id); refresh(true); }); return; }
  if (ACTIONS[act]) run(async () => { await ACTIONS[act](el); refresh(true); });
});
document.addEventListener('change', e => {
  if (e.target.dataset.agenda !== undefined) { showAgenda = e.target.value; render(); }
});
// 滑鼠移到卡片上時，微光跟著游標
if (matchMedia('(hover:hover)').matches) document.addEventListener('pointermove', e => {
  const c = e.target.closest?.('.lift');
  if (!c) return;
  const r = c.getBoundingClientRect();
  c.style.setProperty('--mx', e.clientX - r.left + 'px'); c.style.setProperty('--my', e.clientY - r.top + 'px');
}, { passive: true });

// 網站更新後，開著的頁面自動換成新版；正在填寫時先不動。改版時把 index.html 與 chair.html 裡的 ?v= 一起換掉
const VERSION = new URL(document.querySelector('script[src^="app.js"]').src).searchParams.get('v') || '';
async function checkVersion() {
  if (!Store.online || !VERSION || document.visibilityState !== 'visible') return;
  try {
    const live = (await (await fetch('index.html', { cache: 'no-store' })).text()).match(/app\.js\?v=([\w-]+)/)?.[1];
    if (!live || live === VERSION || sessionStorage.getItem('newsroom.ver') === live) return;
    if (tab === 'floor' ? !floorIdle() : typing()) return;
    sessionStorage.setItem('newsroom.ver', live); // 同一版只換一次，避免一直重新整理
    location.reload();
  } catch { /* 斷線時下次再試 */ }
}
setInterval(checkVersion, 120000);
document.addEventListener('visibilitychange', checkVersion);
