const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const opts = (list, sel) => list.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}"${v === sel ? ' selected' : ''}>${esc(t)}</option>`; }).join('');

let items = [], tab = 'action';
const by = kind => items.filter(i => i.kind === kind);
const find = id => items.find(i => i.id === id);
const agenda = () => by('agenda').at(-1);
const isPublished = p => (p.data.status || 'published') === 'published';
const current = () => agenda()?.data.status === 'closed' ? undefined : agenda(); // 進行中的議程
const mine = i => Store.staff || Store.own(i);
const clock = t => new Date(t).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
const { linkify } = DocView;

function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.style.display = 'block';
  clearTimeout(toast.t); toast.t = setTimeout(() => t.style.display = 'none', 3500);
}
async function run(fn) { try { await fn(); } catch (e) { toast('失敗：' + e.message); } }
async function refresh(force) {
  items = await Store.list();
  window.onItems?.();
  // 背景同步時，不要清掉使用者正在填寫的表單
  if (!force && (document.activeElement?.matches('input,textarea,select') ||
      [...document.querySelectorAll('#view form [name]')].some(el => el.type === 'checkbox' ? el.checked !== el.defaultChecked : el.tagName !== 'SELECT' && el.type !== 'color' && el.value !== el.defaultValue))) return;
  render();
}
const scrolled = {};
const go = t => {
  const navTop = () => document.querySelector('nav').offsetTop, passed = scrollY >= navTop();
  const fromFloor = tab === 'floor'; // 主持台那頁不捲動，回來時直接還原
  scrolled[tab] = scrollY;
  tab = t; render();
  if (passed || fromFloor) scrollTo(0, Math.max(passed ? navTop() : 0, scrolled[t] || 0));
};
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// 換分頁時內容滑進來：往右邊的分頁從右滑入，往左的從左滑入
let shownTab = null;
function slide() {
  const from = TABS.findIndex(x => x[0] === shownTab), to = TABS.findIndex(x => x[0] === tab);
  if (shownTab === tab) return;
  shownTab = tab;
  if (from < 0 || calm()) return;
  $(tab === 'floor' ? '#floor' : '#view').animate([{ opacity: 0, transform: `translateX(${to > from ? 70 : -70}px)` }, { opacity: 1, transform: 'none' }],
    { duration: 480, easing: 'cubic-bezier(.22,.7,.25,1)' });
}

const TABS = [['action', '國家行動'], ['feed', '新聞'], ['ai', '推演'], ['agenda', '議程']];
const STAFF_TABS = ['ai'];
function render() {
  document.body.classList.toggle('inside', !Store.online || !!Store.room);
  document.body.classList.toggle('on-floor', tab === 'floor' && (!Store.online || !!Store.room));
  floorFollow();
  $('#session').innerHTML = !Store.online ? '單機模式' : Store.room
    ? `房間 ${esc(Store.room)}・${{ chair: Store.main ? '主席' : '共同主席', press: '新聞團', member: '代表' }[Store.role]}${Store.seat ? '・' + esc(Store.seat.name) : ''}<button data-act="leave">登出</button>` : '尚未登入';
  if (Store.online && !Store.room) { $('#tabs').innerHTML = ''; return viewJoin(); }
  if (!Store.staff && STAFF_TABS.includes(tab)) tab = 'action';
  VIEWS[tab]();
  renderTabs();
  slide();
}
function renderTabs() {
  $('#tabs').innerHTML = TABS.filter(([k]) => k === 'accounts' ? Store.online && Store.main : Store.staff || !STAFF_TABS.includes(k))
    .map(([k, t]) => { const n = window.badge?.(k); return `<button class="${k === tab ? 'on' : ''}" data-tab="${k}">${t}${n ? `<span class="dot">${n}</span>` : ''}</button>`; }).join('');
}

function viewJoin() {
  $('#view').innerHTML = `<form class="card" data-form="join" style="max-width:420px;margin:auto"><h2>登入</h2>
  <label>帳號<input name="code" required minlength="4" maxlength="44" autocomplete="username" autocapitalize="none"></label>
  <label>密碼<input name="key" type="password" autocomplete="current-password"></label>
  <button class="primary">進入</button></form>`;
}

/* ---------- 議程 ---------- */
function viewAgenda() {
  const list = by('agenda').slice().reverse(), now = current();
  $('#view').innerHTML = `<div class="cols"><div>${Store.chair ? `<form class="card" data-form="agenda"><h2>開始新議程</h2>
    <label>議程名稱<input name="title" required maxlength="120"></label>
    <label>說明<textarea name="summary" maxlength="3000"></textarea></label>
    <button class="primary">開始</button></form>
    ${Store.online && Store.main ? `<form class="card" data-form="press"><h2>新聞團密碼</h2><label>至少 8 字。重設後新聞團要重新登入<input name="key" type="password" required minlength="8" autocomplete="new-password"></label><button>設定</button></form>` : ''}` : ''}</div>
    <div>${list.map(a => `<article class="card"><div class="row"><span class="tag ${a === now ? 'head' : ''}">${a === now ? '進行中' : '已結束'}</span><span class="mute">${esc(clock(a.created_at))}</span></div>
      <h3>${esc(a.data.title)}</h3><p class="body">${esc(a.data.summary)}</p>
      ${Store.chair && a === agenda() ? `<button data-act="closeAgenda" data-id="${esc(a.id)}">${a === now ? '結束議程' : '重新開放'}</button>` : ''}</article>`).join('') || '<div class="card">議程尚未開始。</div>'}</div></div>`;
}

/* ---------- 國家行動 ----------
   代表送出的內容存成 note，資料庫只讓本人和新聞團讀得到。
   選「公開」的，通過後另外存一份 event 給全場看；選「不公開」的不會有這一份。 */
const ACT = { submitted: '待審', approved: '已通過', returned: '退回' };
const actions = id => by('note').filter(n => n.data.type === 'action' && (!id || n.data.agendaId === id));
const queue = () => actions().filter(n => n.data.status === 'submitted');
const publicActions = id => { // 兩個人同時按通過時只顯示一則
  const seen = new Set();
  return by('event').filter(e => e.data.type === 'action' && e.data.agendaId === id && !seen.has(e.data.noteId) && seen.add(e.data.noteId));
};
const secrecy = n => `<span class="tag ${n.data.open ? '' : 'head'}">${n.data.open ? '公開' : '不公開'}</span>`;
const speaker = r => seats.find(s => s.id === r.seat)?.name || r.data.from || r.data.station;
const myName = () => Store.seat?.name || (Store.chair ? '主席' : Store.staff ? '新聞團' : '');
function replies(id) {
  return by('reply').filter(r => r.data.postId === id).map(r => `<div class="reply"><b>${esc(speaker(r))}</b>　${esc(r.data.text)}${mine(r) ? ` <button class="noprint" data-act="del" data-id="${esc(r.id)}">刪除</button>` : ''}</div>`).join('')
    + `<form class="row noprint" data-form="reply" data-id="${esc(id)}" style="margin-top:8px">${myName() ? '' : '<input name="from" required maxlength="40" placeholder="代表國家" style="width:130px">'}
      <input name="text" required maxlength="1000" placeholder="回應" aria-label="回應" style="flex:1;width:auto"><button>送出</button></form>`;
}
let showAgenda = '';
function viewAction() {
  const now = current(), all = by('agenda'), at = find(showAgenda) || agenda();
  const own = actions().filter(n => Store.own(n)).reverse();
  // 主席沒有國家身分，可以替交紙本的代表登錄
  const form = Store.staff && Store.seat ? '' : !now ? '<div class="card">目前沒有進行中的議程。</div>'
    : !Store.staff && own.some(n => n.data.agendaId === now.id && n.data.status !== 'returned') ? '<div class="card">本議程的行動已送出。</div>'
    : `<form class="card" data-form="action"><h2>${Store.staff ? '代為登錄' : '國家行動'}</h2><p class="mute">${esc(now.data.title)}</p>
      ${Store.seat ? '' : '<label>國家<input name="from" required maxlength="40"></label>'}
      <label>我國做了什麼<textarea name="text" required maxlength="1000"></textarea></label>
      <label>公開或不公開<select name="open" required><option value="">請選擇</option><option value="1">公開：全場看得到</option><option value="0">不公開：只有新聞團看得到</option></select></label>
      <button class="primary">送交新聞團</button></form>`;
  const review = Store.staff ? queue().map(n => `<form class="card" data-form="review" data-id="${esc(n.id)}"><div class="row"><span class="tag">待審</span>${secrecy(n)}<b>${esc(n.data.from)}</b><span class="mute">${esc(n.data.agendaTitle)}　${esc(clock(n.created_at))}</span></div>
      <p class="body">${esc(n.data.text)}</p>
      <label>退回理由<input name="reason" maxlength="300"></label>
      <div class="row"><button class="primary" value="approved">通過</button><button value="returned">退回</button></div></form>`).join('') || '<div class="card">沒有待審的行動。</div>' : '';
  const mineList = !Store.staff && own.length ? `<div class="card"><h2>我的行動</h2>${own.map(n => `<div class="reply"><div class="row"><span class="tag">${ACT[n.data.status]}</span>${secrecy(n)}<span class="mute">${esc(n.data.agendaTitle)}</span></div>
      <div class="body">${esc(n.data.text)}</div>${n.data.status === 'returned' ? `<div class="disclaimer">退回理由：${esc(n.data.reason)}</div>` : ''}</div>`).join('')}</div>` : '';
  const hidden = Store.staff && at ? actions(at.id).filter(n => n.data.status === 'approved' && !n.data.open) : [];
  $('#view').innerHTML = `<div class="cols"><div>${form}${mineList}${Store.staff ? `<h2 class="onwall">審核</h2>${review}` : ''}</div>
    <div>${all.length > 1 ? `<div class="filters"><select data-agenda aria-label="議程">${opts(all.slice().reverse().map(a => [a.id, a.data.title]), at.id)}</select></div>` : ''}
    <h2 class="onwall">討論區</h2>
    ${at ? publicActions(at.id).reverse().map(e => `<article class="card post"><div class="row"><b>${esc(e.data.from)}</b><span class="mute">${esc(clock(e.created_at))}</span>${Store.staff ? `<button data-act="del" data-id="${esc(e.id)}">刪除</button>` : ''}</div>
      <p class="body">${esc(e.data.text)}</p>${replies(e.id)}</article>`).join('') || '<div class="card">還沒有公開的行動。</div>' : ''}
    ${hidden.length ? `<h2 class="onwall">不公開（只有新聞團看得到）</h2>${hidden.map(n => `<div class="card"><b>${esc(n.data.from)}</b><p class="body">${esc(n.data.text)}</p></div>`).join('')}` : ''}</div></div>`;
}

/* ---------- 新聞 ---------- */
const DESK = { name: '新聞團', real: '' };
const newsPost = (title, body, a = agenda()) => ({ form: 'Breaking News', title, body, status: 'published', station: DESK, agendaTitle: a?.data.title || '' });
function postCard(p) {
  const d = p.data, shown = by('floor').at(-1)?.data.show === p.id;
  return `<article class="card post news"><div class="row"><span class="breaking">Breaking News</span><span class="tag">模擬</span><span class="mute">${esc(d.agendaTitle)}　${esc(clock(p.created_at))}</span></div>
    <h3>${esc(d.title)}</h3>${d.lead ? `<p class="body">${linkify(d.lead)}</p>` : ''}<div class="body">${linkify(d.body)}</div>
    ${Store.staff ? `<div class="row noprint">${shown ? '<button data-act="hideDoc">收起投影</button>' : `<button data-act="showDoc" data-id="${esc(p.id)}">投影</button>`}<button data-act="del" data-id="${esc(p.id)}">刪除</button></div>` : ''}
    ${replies(p.id)}</article>`;
}
function viewFeed() {
  $('#view').innerHTML = `<div class="cols"><div>${Store.staff ? `<form class="card noprint" data-form="post"><h2>發布新聞</h2>
    <label>標題<input name="title" required maxlength="120"></label><label>內文<textarea name="body" required maxlength="8000"></textarea></label>
    <button class="primary">發布</button></form><p class="noprint"><button data-act="print">列印／存成 PDF</button></p>` : ''}</div>
    <div>${by('post').filter(isPublished).reverse().map(postCard).join('') || '<div class="card">還沒有新聞。</div>'}</div></div>`;
}

const VIEWS = { agenda: viewAgenda, feed: viewFeed, action: viewAction };

/* ---------- 事件 ---------- */
const ACTIONS = {
  async closeAgenda(el) {
    const a = find(el.dataset.id), closing = a.data.status !== 'closed';
    await Store.update(a.id, { ...a.data, status: closing ? 'closed' : 'open' });
    toast(closing ? '議程已結束' : '議程已重新開放');
  }
};
const SUBMIT = {
  async join(v) { await Store.join(v.code.trim(), v.key); },
  async agenda(v) {
    const a = current();
    if (a) await Store.update(a.id, { ...a.data, status: 'closed' });
    await Store.add('agenda', { ...v, status: 'open' }); showAgenda = '';
    await floorTopic(v.title); toast('議程已開始');
  },
  async press(v) { await Store.setPressKey(v.key); toast('新聞團密碼已設定'); },
  async action(v) {
    items = await Store.list(); // 主席可能剛結束議程，先讀最新狀態
    const a = current(), from = (Store.seat?.name || v.from).trim();
    if (!a) throw new Error('議程已結束');
    if (actions(a.id).some(n => (Store.own(n) || Store.staff) && n.data.from === from && n.data.status !== 'returned')) throw new Error('本議程已經送出過一則');
    await Store.add('note', { type: 'action', to: 'press', from, text: v.text, open: v.open === '1', status: 'submitted', agendaId: a.id, agendaTitle: a.data.title });
    toast('已送交新聞團');
  },
  async review(v, form, btn) {
    items = await Store.list();
    const n = find(form.dataset.id), status = btn?.value === 'returned' ? 'returned' : 'approved';
    if (n?.data.status !== 'submitted') throw new Error('這則已經有人審過了');
    if (status === 'returned' && !v.reason.trim()) throw new Error('請填退回理由');
    await Store.update(n.id, { ...n.data, status, reason: status === 'returned' ? v.reason : '' });
    if (status === 'approved' && n.data.open) {
      const { from, text, agendaId, agendaTitle } = n.data;
      try { await Store.add('event', { type: 'action', noteId: n.id, from, text, agendaId, agendaTitle }); }
      catch (e) { await Store.update(n.id, n.data); throw e; } // 沒公開成功就退回待審，不會卡在中間
    }
    toast(status === 'returned' ? '已退回' : n.data.open ? '已公開到討論區' : '已通過，不公開');
  },
  async post(v) { await Store.add('post', newsPost(v.title, v.body)); toast('新聞已發布'); },
  async reply(v, form) { await Store.add('reply', { postId: form.dataset.id, from: myName() || v.from, text: v.text }); }
};

document.addEventListener('submit', e => {
  e.preventDefault();
  const form = e.target, btn = e.submitter;
  if (btn) btn.disabled = true;
  run(async () => {
    await SUBMIT[form.dataset.form](Object.fromEntries(new FormData(form)), form, btn);
    form.reset();
    await refresh(true);
  }).finally(() => { if (btn) btn.disabled = false; });
});

document.addEventListener('click', e => {
  const el = e.target.closest('[data-tab],[data-act]');
  if (!el) return;
  const { tab: t, act, id } = el.dataset;
  if (t) return go(t);
  if (ACTIONS[act]) return run(async () => { await ACTIONS[act](el); await refresh(true); });
  if (act === 'leave') { Store.leave(); items = []; render(); }
  if (act === 'print') print();
  if (act === 'del' && confirm('確定刪除？無法復原。')) run(async () => { await Store.remove(id); await refresh(true); });
});

document.addEventListener('change', e => {
  if (e.target.dataset.agenda !== undefined) { showAgenda = e.target.value; render(); }
});

// 網站更新後，開著的頁面自動換成新版；正在填寫時先不動。改版時把 index.html 與 chair.html 裡的 ?v= 一起換掉
const VERSION = new URL(document.querySelector('script[src^="app.js"]').src).searchParams.get('v') || '';
async function checkVersion() {
  if (!Store.online || !VERSION || document.visibilityState !== 'visible') return;
  try {
    const live = (await (await fetch('index.html', { cache: 'no-store' })).text()).match(/app\.js\?v=([\w-]+)/)?.[1];
    if (!live || live === VERSION || sessionStorage.getItem('newsroom.ver') === live) return;
    if (tab === 'floor' ? !floorIdle() : [...document.querySelectorAll('#view input,#view textarea')].some(el => el.type === 'checkbox' ? el.checked !== el.defaultChecked : el.value !== el.defaultValue)) return;
    sessionStorage.setItem('newsroom.ver', live); // 同一版只換一次，避免一直重新整理
    location.reload();
  } catch { /* 斷線時下次再試 */ }
}
setInterval(checkVersion, 60000);
document.addEventListener('visibilitychange', checkVersion);
