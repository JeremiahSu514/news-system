// 成員與權限、通知、啟動。必須最後載入。
let seats = [];

/* ---------- 成員（房主） ---------- */
let people = [], codes = {}, known_ = null;
const siteUrl = () => new URL('.', location.href).href;
async function loadPeople() {
  if (!Store.main || !Store.room) return;
  if (known_ !== Store.room) known_ = null;
  if (!known_) codes = await Store.codes();
  const list = await Store.listPeople(), same = JSON.stringify(list) === JSON.stringify(people);
  people = list;
  known_ = Store.room;
  if (!same) refresh(false);
}
const personRow = p => p.owner ? `<div class="card person"><div><h3>${esc(p.name)}</h3></div><span class="tag push">房主</span></div>`
  : `<form class="card person" data-form="place" data-id="${esc(p.id)}"><div><h3>${esc(p.name)}</h3></div>
    <select name="kind" aria-label="職位" data-was="${esc(p.kind || 'member')}">${opts(Object.entries(GROUP), p.kind || 'member')}</select>
    <input name="name" list="countries" maxlength="40" placeholder="國家或姓名" aria-label="國家或姓名" value="${esc(p.seat || '')}" autocomplete="off">
    <button>儲存</button><button type="button" class="link red" data-act="dropPerson" data-id="${esc(p.id)}">移除</button></form>`;
VIEWS.people = () => {
  const group = k => people.filter(p => (p.kind || '') === k).sort((a, b) => b.owner - a.owner || (a.seat || '').localeCompare(b.seat || '', 'zh-Hant'));
  $('#view').innerHTML = head('成員', `房號 <b class="code">${esc(Store.room)}</b>`) + countryList
    + `<div class="invites">${Object.entries(GROUP).map(([k, t]) => `<section class="card"><small>${t}邀請碼</small><p class="code">${esc(codes[k])}</p>
      <div class="row"><button class="primary" data-act="copyInvite" data-v="${k}">複製邀請訊息</button><button class="link" data-act="renewCode" data-v="${k}">換一組</button></div></section>`).join('')}</div>`
    + [...Object.entries(GROUP), ['', '還沒選國家']].map(([k, t]) => [t, group(k)]).map(([t, list]) => list.length ? `<h3 class="sec">${t}<b class="num">${list.length}</b></h3>${list.map(personRow).join('')}` : '').join('');
};
async function place(list) {
  await Store.setPlaces(list);
  await Promise.all([loadPeople(), loadSeats()]);
}
SUBMIT.place = async (v, form) => {
  const p = people.find(x => x.id === form.dataset.id), name = v.name.trim() || (v.kind === 'member' ? '' : p.name);
  if (!name) throw new Error('請填國家');
  await place([{ id: p.id, kind: v.kind, name }]);
  toast(`${p.name}：${GROUP[v.kind]}　${name}`);
};
ACTIONS.dropPerson = async el => {
  const p = people.find(x => x.id === el.dataset.id);
  if (!confirm(`把 ${p.name} 移出房間？發過的東西會保留。要避免對方再進來，請把邀請碼也換一組。`)) return;
  await Store.dropPerson(p.id);
  await loadPeople();
};
ACTIONS.copyInvite = async el => {
  const k = el.dataset.v;
  await navigator.clipboard.writeText(`阿拉伯國家聯盟首腦理事會（${GROUP[k]}）\n網址：${siteUrl()}#code=${codes[k]}\n邀請碼：${codes[k]}\n先註冊帳號，再輸入邀請碼${k === 'member' ? '，然後選你的國家' : ''}。`);
  toast(`已複製${GROUP[k]}邀請訊息`);
};
ACTIONS.renewCode = async el => {
  const k = el.dataset.v;
  if (!confirm(`換一組新的${GROUP[k]}邀請碼？舊的會立刻失效，已經進房的人不受影響。`)) return;
  codes = await Store.codes(k);
  toast('已換新的邀請碼');
};

/* ---------- 通知 ---------- */
const WATCH = {
  feed: () => news().filter(p => !Store.own(p)).map(p => [p.id, 'Breaking News：' + p.data.title]),
  media: () => localPosts().filter(p => !Store.own(p)).map(p => [p.id, `${p.data.station.name}：${p.data.title}`]),
  action: () => Store.staff ? [] : actions().filter(n => Store.own(n) && n.data.status !== 'submitted').map(n => [n.id + n.data.status, n.data.status === 'returned' ? '你的行動被退回' : '你的行動已通過'])
};
const seenKey = () => 'newsroom.seen.' + Store.room;
const seen = () => JSON.parse(localStorage.getItem(seenKey()) || '{}');
let known = null;
window.badge = k => {
  if (k === 'docs') return Store.staff ? by('doc').filter(x => x.data.status === 'submitted').length : 0;
  if (k === 'action' && Store.staff) return queue().length;
  if (k === 'speak') return Store.chair ? pendingSpeech().length : 0;
  if (!WATCH[k] || k === tab) return 0;
  const read = new Set(seen()[k] || []);
  return WATCH[k]().filter(([id]) => !read.has(id)).length;
};
function markSeen() {
  if (!WATCH[tab]) return;
  localStorage.setItem(seenKey(), JSON.stringify({ ...seen(), [tab]: WATCH[tab]().map(([id]) => id) }));
}
window.onItems = () => {
  const all = Object.values(WATCH).flatMap(f => f());
  const fresh = known ? all.filter(([id]) => !known.has(id)) : [];
  known = new Set(all.map(([id]) => id));
  if (fresh.length) toast(fresh.length > 1 ? `${fresh[0][1]}（還有 ${fresh.length - 1} 則新消息）` : fresh[0][1]);
  markSeen();
  floorNotify();
  autoPass();
  if ($('#tabs').children.length) renderTabs();
};
document.addEventListener('click', e => { if (e.target.closest('[data-tab]')) { markSeen(); renderTabs(); } });

/* ---------- 啟動 ---------- */
const loadSeats = async () => { seats = await Store.listSeats(); };
async function enter() {
  if (Store.online && !Store.room) return refresh(true);
  known = null;
  await Promise.all([loadSeats(), Store.list(), Store.main && loadPeople()]);
  refresh(true);
  Store.subscribe(refreshSoon);
}
(async function start() {
  try { await Store.init(); await enter(); }
  catch (e) {
    $('#view').innerHTML = `<section class="gate"><h2 class="title">連線中</h2><p class="sub">${esc(e.message)}</p></section>`;
    setTimeout(start, 4000 + Math.random() * 4000);
  }
})();
// 還沒選國家時約每 4 秒看一次，進房後約每 20 秒；權限有變就重新載入
let checked = 0;
(function follow() {
  setTimeout(async () => {
    try {
      if (Store.main) await loadPeople();
      else if (Store.waiting || Date.now() - checked > 18000) { checked = Date.now(); if (Store.online && await Store.moved()) return location.reload(); }
    } catch { /* 斷線時下一輪再試 */ }
    follow();
  }, 3200 + Math.random() * 1600);
})();
setInterval(() => { if (Store.online && Store.room) loadSeats().catch(() => {}); }, 240000 + Math.random() * 120000);
