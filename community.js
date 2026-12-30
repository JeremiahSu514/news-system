// 固定帳號、通知、啟動。必須最後載入。
let seats = [];

/* ---------- 帳號（主席） ---------- */
TABS.push(['accounts', '帳號']);
const SEAT_KIND = { member: '代表', press: '新聞團', chair: '共同主席' };
const siteUrl = () => location.origin + location.pathname;
const invite = s => `${s.name}　您好，報名成功。\n系統網址：${siteUrl()}\n帳號：${s.login}\n密碼：${s.code}\n請勿轉傳給他人。`;
VIEWS.accounts = () => {
  if (!Store.main || !Store.online) { $('#view').innerHTML = '<div class="card">帳號只能由主席在線上版管理。</div>'; return; }
  $('#view').innerHTML = `<div class="card noprint"><h2>新增帳號</h2>
    <form data-form="seat"><label>姓名或代表國，一行一個（可直接從報名表整欄貼上）<textarea name="names" required maxlength="4000"></textarea></label>
    <label>身分<select name="kind">${opts(Object.entries(SEAT_KIND))}</select></label><button class="primary">產生帳號密碼</button></form>
    ${seats.length ? `<div class="row" style="margin-top:12px"><button data-act="seatCsv">下載清單（CSV）</button><button data-act="seatCopy">複製全部通知</button><button data-act="seatPrint">列印帳號條</button></div>` : ''}</div>
    <div class="slips">${seats.map(s => `<div class="card slip"><div class="row"><b>${esc(s.name)}</b><span class="tag">${SEAT_KIND[s.kind]}</span></div>
      <div>帳號 <span class="code">${esc(s.login)}</span>　密碼 <span class="code">${esc(s.code)}</span></div><div class="mute">${esc(siteUrl())}</div>
      <div class="row noprint"><button data-act="seatInvite" data-id="${esc(s.id)}">複製通知</button><button data-act="delSeat" data-id="${esc(s.id)}">刪除</button></div></div>`).join('') || '<div class="card">還沒有帳號。</div>'}</div>`;
};
SUBMIT.seat = async (v, form) => {
  const names = v.names.split(/[,，、\n\t]/).map(x => x.trim()).filter(Boolean);
  for (const n of names) await Store.addSeat(n.slice(0, 40), v.kind);
  if (v.kind === 'member') await floorAdd(names.map(n => n.slice(0, 40).trim())).catch(() => {});
  seats = await Store.listSeats();
  form.reset();
  toast(`已新增 ${names.length} 個帳號`);
};
ACTIONS.delSeat = async el => {
  if (!confirm('刪除這個帳號？持有這組帳密的人會立刻無法存取。')) return;
  await Store.removeSeat(el.dataset.id);
  seats = await Store.listSeats();
};
const copy = async (text, done) => { await navigator.clipboard.writeText(text); toast(done); };
ACTIONS.seatInvite = async el => copy(invite(seats.find(s => s.id === el.dataset.id)), '已複製通知');
ACTIONS.seatCopy = async () => copy(seats.map(invite).join('\n\n———\n\n'), '已複製全部通知');
ACTIONS.seatPrint = async () => print();
ACTIONS.seatCsv = async () => {
  // 開頭是公式符號的儲存格前面加引號，避免試算表當成公式執行
  const cell = v => `"${String(v ?? '').replace(/^(?=[=+\-@])/, "'").replace(/"/g, '""')}"`;
  const rows = [['姓名', '身分', '帳號', '密碼', '網址'], ...seats.map(s => [s.name, SEAT_KIND[s.kind], s.login, s.code, siteUrl()])];
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map(r => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' }));
  a.download = '帳號清單.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};

/* ---------- 通知 ---------- */
const WATCH = {
  feed: () => by('post').filter(p => isPublished(p) && !Store.own(p)).map(p => [p.id, 'Breaking News：' + p.data.title]),
  action: () => Store.staff ? [] : actions().filter(n => Store.own(n) && n.data.status !== 'submitted').map(n => [n.id + n.data.status, n.data.status === 'returned' ? '你的行動被退回' : '你的行動已通過'])
};
const seenKey = () => 'newsroom.seen.' + Store.room;
const seen = () => JSON.parse(localStorage.getItem(seenKey()) || '{}');
let known = null;
window.badge = k => {
  if (k === 'docs') return Store.staff ? by('doc').filter(x => x.data.status === 'submitted').length : 0;
  if (k === 'action' && Store.staff) return queue().length;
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
  if ($('#tabs').children.length) renderTabs();
};
document.addEventListener('click', e => { if (e.target.closest('[data-tab]')) { markSeen(); renderTabs(); } });

/* ---------- 啟動 ---------- */
run(async () => {
  await Store.init();
  const loadSeats = async () => { seats = await Store.listSeats(); };
  const join = SUBMIT.join;
  SUBMIT.join = async v => { known = null; await join(v); await loadSeats(); };
  await loadSeats();
  await refresh(true);
  Store.subscribe(() => run(() => refresh(false)));
  setInterval(() => run(loadSeats), 60000);
});
