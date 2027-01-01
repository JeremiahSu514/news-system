// 帳號與邀請碼、通知、啟動。必須最後載入。
let seats = [];

/* ---------- 帳號（主席） ---------- */
const SEAT_ORDER = ['chair', 'press', 'member'];
const ARAB_LEAGUE = '約旦、阿拉伯聯合大公國、巴林、突尼西亞、阿爾及利亞、吉布地、沙烏地阿拉伯、蘇丹、敘利亞、索馬利亞、伊拉克、阿曼、巴勒斯坦、卡達、葛摩、科威特、黎巴嫩、利比亞、埃及、摩洛哥、茅利塔尼亞、葉門'.split('、');
const siteUrl = () => location.origin + location.pathname;
const invite = s => `${s.name}（${GROUP[s.kind]}）您好\n網址：${siteUrl()}\n帳號：${s.login}\n密碼：${s.code}\n邀請碼：${inviteOf(s)}（帳號密碼和邀請碼擇一使用）\n請勿轉傳給他人。`;
VIEWS.accounts = () => {
  const groups = SEAT_ORDER.map(k => [k, seats.filter(s => s.kind === k)]);
  $('#view').innerHTML = head('帳號', `共 <b class="num">${seats.length}</b> 組`, seats.length ? '<button data-act="seatCsv">下載清單</button><button data-act="seatCopy">複製全部通知</button><button data-act="print">列印帳號條</button>' : '')
    + `<div class="cols"><form class="card noprint" data-form="seat"><h3>新增帳號</h3>
      <div class="picks three">${SEAT_ORDER.map(k => `<label class="pick"><input type="radio" name="kind" value="${k}" required${k === 'member' ? ' checked' : ''}><span><b>${GROUP[k]}</b></span></label>`).join('')}</div>
      <label>國家或姓名，一行一個<textarea name="names" required maxlength="4000" class="tall"></textarea></label>
      <div class="row"><button class="primary">產生帳號</button><button type="button" data-act="fillArab">帶入阿盟 22 國</button></div></form>
    <div>${groups.map(([k, list]) => list.length ? `<h3 class="sec">${GROUP[k]}<b class="num">${list.length}</b></h3><div class="slips">${list.map(s => `<div class="card slip"><div class="row"><h3>${esc(s.name)}</h3><span class="tag push">${GROUP[s.kind]}</span></div>
      <dl><dt>帳號</dt><dd class="code">${esc(s.login)}</dd><dt>密碼</dt><dd class="code">${esc(s.code)}</dd><dt>邀請碼</dt><dd class="code">${esc(inviteOf(s))}</dd></dl><p class="onlyprint">${esc(siteUrl())}</p>
      <div class="row noprint"><button data-act="seatInvite" data-id="${esc(s.id)}">複製通知</button><button class="link red" data-act="delSeat" data-id="${esc(s.id)}">刪除</button></div></div>`).join('')}</div>` : '').join('') || empty('還沒有帳號。')}</div></div>`;
};
// 只填進文字框，按下產生帳號才會真的建立
document.addEventListener('click', e => {
  if (!e.target.closest('[data-act=fillArab]')) return;
  const form = document.querySelector('[data-form=seat]'), have = new Set(seats.map(s => s.name));
  form.elements.names.value = ARAB_LEAGUE.filter(n => !have.has(n)).join('\n');
  form.elements.kind.value = 'member';
});
SUBMIT.seat = async v => {
  const names = [...new Set(v.names.split(/[,，、\n\t]/).map(x => x.trim().slice(0, 40)).filter(Boolean))];
  const fresh = names.filter(n => !seats.some(s => s.name === n && s.kind === v.kind));
  if (!fresh.length) throw new Error('這些帳號都已經有了');
  try { for (const n of fresh) await Store.addSeat(n, v.kind); }
  finally { seats = await Store.listSeats(); }
  if (v.kind === 'member') await floorAdd(fresh).catch(() => toast('帳號已產生，但代表名單沒有更新，請到主持台加入'));
  toast(`已新增 ${fresh.length} 組帳號`);
};
ACTIONS.delSeat = async el => {
  if (!confirm('刪除這個帳號？持有這組帳密的人會立刻無法存取。')) return;
  await Store.removeSeat(el.dataset.id);
  seats = await Store.listSeats();
};
const copy = async (text, done) => { await navigator.clipboard.writeText(text); toast(done); };
ACTIONS.seatInvite = async el => copy(invite(seats.find(s => s.id === el.dataset.id)), '已複製通知');
ACTIONS.seatCopy = async () => copy(seats.map(invite).join('\n\n———\n\n'), '已複製全部通知');
ACTIONS.seatCsv = async () => {
  // 開頭是公式符號的儲存格前面加引號，避免試算表當成公式執行
  const cell = v => `"${String(v ?? '').replace(/^(?=[=+\-@])/, "'").replace(/"/g, '""')}"`;
  const rows = [['團別', '國家或姓名', '帳號', '密碼', '邀請碼', '網址'], ...SEAT_ORDER.flatMap(k => seats.filter(s => s.kind === k)).map(s => [GROUP[s.kind], s.name, s.login, s.code, inviteOf(s), siteUrl()])];
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map(r => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' }));
  a.download = '帳號清單.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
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
  await Promise.all([loadSeats(), Store.list()]);
  refresh(true);
  Store.subscribe(refreshSoon);
}
const join = SUBMIT.join;
SUBMIT.join = async v => { await join(v); await enter(); };
(async function start() {
  try { await Store.init(); await enter(); }
  catch (e) {
    $('#view').innerHTML = `<section class="gate"><h2 class="title">連線中</h2><p class="sub">${esc(e.message)}</p></section>`;
    setTimeout(start, 4000 + Math.random() * 4000);
  }
})();
setInterval(() => { if (Store.online && Store.room) loadSeats().catch(() => {}); }, 240000 + Math.random() * 120000);
