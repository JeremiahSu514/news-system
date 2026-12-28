// 公告、紙條、記者會、會務、固定帳號、通知。必須最後載入。
const NOTE_TYPES = ['紙條', '訪談邀約', '指令', '密函'];
const TO_STAFF = { press: '記者團／危機團隊', chair: '主席' };
const INFO = { schedule: '時程表', background: '背景文件與議事規則', ethics: '新聞倫理' };
const DEFAULT_ETHICS = '不得捏造消息源、惡意誹謗、抄襲剽竊或洩露未公開的磋商內容。\n直接引語須註明發言國家與場合。\n引用數據須註明來源。';
const time = t => new Date(t).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
const { linkify } = DocView;
let seats = [];

/* ---------- 公告 ---------- */
VIEWS.announce = () => {
  $('#view').innerHTML = `<div class="cols"><div>${Store.staff ? `<form class="card" data-form="announce"><h2>發公告</h2>
    <label>標題<input name="title" required maxlength="120"></label><label>內容<textarea name="text" required maxlength="3000"></textarea></label>
    <button class="primary">發布</button></form>` : ''}</div>
    <div>${by('announce').slice().reverse().map(a => `<article class="card"><span class="mute">${esc(time(a.created_at))}</span><h3>${esc(a.data.title)}</h3>
    <div class="body" style="white-space:pre-wrap">${linkify(a.data.text)}</div>${Store.staff ? `<button data-act="del" data-id="${esc(a.id)}">刪除</button>` : ''}</article>`).join('') || '<div class="card">目前沒有公告。</div>'}</div></div>`;
};
SUBMIT.announce = async v => { await Store.add('announce', v); toast('公告已發布'); };

/* ---------- 紙條 ---------- */
const myName = () => Store.seat?.name || (Store.chair ? '主席' : Store.staff ? '記者團' : '');
const toMe = n => (Store.seat && n.data.to === Store.seat.id) || (Store.staff && n.data.to === 'press') || (Store.chair && n.data.to === 'chair');
VIEWS.notes = () => {
  const targets = [...Object.entries(TO_STAFF), ...seats.filter(s => s.id !== Store.seat?.id).map(s => [s.id, s.name])];
  const list = by('note').slice().reverse();
  $('#view').innerHTML = `<div class="cols"><form class="card" data-form="note"><h2>傳紙條</h2>
    <label>類型<select name="type">${opts(NOTE_TYPES)}</select></label>
    <label>收件人<select name="to">${opts(targets)}</select></label>
    ${myName() ? '' : '<label>你的代表國家／單位<input name="from" required maxlength="40"></label>'}
    <label>內容<textarea name="text" required maxlength="2000"></textarea></label>
    <button class="primary">送出</button></form>
    <div>${list.map(n => { const d = n.data; return `<article class="card"><div class="row"><span class="tag">${esc(d.type)}</span>
      <b>${esc(d.from)} → ${esc(d.toName)}</b><span class="mute">${esc(time(n.created_at))}</span></div>
      <div class="body" style="white-space:pre-wrap">${esc(d.text)}</div>
      ${d.reply ? `<div class="reply"><b>回覆</b> ${esc(d.reply)}</div>` : ''}
      ${!d.reply && (toMe(n) && Store.staff) ? `<form class="row" data-form="noteReply" data-id="${esc(n.id)}"><input name="reply" required maxlength="1000" placeholder="回覆結果" style="flex:1;width:auto"><button>回覆</button></form>` : ''}
      ${Store.staff ? `<button data-act="del" data-id="${esc(n.id)}">刪除</button>` : ''}</article>`; }).join('') || '<div class="card">還沒有紙條。</div>'}</div></div>`;
};
SUBMIT.note = async v => {
  const to = ['指令', '密函'].includes(v.type) ? 'press' : v.to;
  const toName = TO_STAFF[to] || seats.find(s => s.id === to)?.name;
  if (!toName) throw new Error('找不到收件人');
  await Store.add('note', { type: v.type, to, toName, from: myName() || v.from, text: v.text });
  toast('已送出');
};
SUBMIT.noteReply = async (v, form) => {
  const n = find(form.dataset.id);
  await Store.update(n.id, { ...n.data, reply: v.reply, repliedAt: new Date().toISOString() });
};

/* ---------- 記者會 ---------- */
const PC = { open: '受理申請中', running: '進行中', ended: '已結束' };
const SPEECH = { pending: '待核准', approved: '獲准演講', rejected: '未獲選' };
VIEWS.presscon = () => {
  const card = c => {
    const d = c.data, list = by('speech').filter(s => s.data.pcId === c.id);
    const approved = list.filter(s => s.data.status === 'approved').length;
    const timerBtn = (label, min, text) => `<button data-act="pcTimer" data-id="${esc(c.id)}" data-label="${esc(label)}" data-min="${min}">${esc(text)}</button>`;
    return `<article class="card"><div class="row"><span class="tag">${PC[d.status]}</span><h3>${esc(d.title)}</h3></div>
      <div class="mute">預定時間 ${esc(d.time)}　演講名額 ${approved}／${d.slots}</div>
      ${d.status === 'running' && d.timer ? `<p class="row"><b>${esc(d.timer.label)}</b><span data-timer="${esc(d.timer.ends)}"></span></p>` : ''}
      ${list.map(s => `<div class="reply"><div class="row"><b>${esc(s.data.from)}</b><span class="tag">${SPEECH[s.data.status]}</span></div>
        ${esc(s.data.title)}<div class="mute">呈現形式：${esc(s.data.format)}</div>
        <div class="row">${Store.staff && d.status !== 'ended' ? `<button data-act="speech" data-id="${esc(s.id)}" data-v="approved">核准</button><button data-act="speech" data-id="${esc(s.id)}" data-v="rejected">不核准</button>` : ''}
        ${Store.staff && d.status === 'running' && s.data.status === 'approved' ? timerBtn(s.data.from + ' 演講', 2, '演講 2 分') + timerBtn(s.data.from + ' 問答', 1, '問答 1 分') : ''}
        ${Store.own(s) && s.data.status === 'pending' ? `<button data-act="del" data-id="${esc(s.id)}">撤回</button>` : ''}</div></div>`).join('')}
      ${d.status === 'open' ? `<form data-form="speech" data-id="${esc(c.id)}" style="margin-top:12px">
        ${Store.seat ? '' : '<label>代表國家<input name="from" required maxlength="40"></label>'}
        <label>演講題目<input name="title" required maxlength="120"></label><label>呈現形式<input name="format" required maxlength="40" placeholder="演說、短劇、詩朗誦…"></label><button>申請演講</button></form>` : ''}
      ${Store.staff ? `<div class="row" style="margin-top:10px">${d.status === 'open' ? `<button class="primary" data-act="pcState" data-id="${esc(c.id)}" data-v="running">開始記者會（截止申請）</button>` : ''}
        ${d.status === 'running' ? timerBtn('記者提問', 10, '記者提問 10 分') + `<button data-act="pcState" data-id="${esc(c.id)}" data-v="ended">結束</button>` : ''}
        <button data-act="del" data-id="${esc(c.id)}">刪除</button></div>` : ''}</article>`;
  };
  $('#view').innerHTML = `<div class="cols"><div>${Store.staff ? `<form class="card" data-form="presscon"><h2>安排記者會</h2>
    <label>場次名稱<input name="title" required maxlength="80"></label><label>預定時間<input name="time" required maxlength="40" placeholder="例如 11:30"></label>
    <label>演講名額<input name="slots" type="number" min="1" max="10" value="2" required></label><button class="primary">開放申請</button></form>` : ''}</div>
    <div>${by('presscon').slice().reverse().map(card).join('') || '<div class="card">尚未安排記者會。</div>'}</div></div>`;
  countdown();
};
SUBMIT.presscon = async v => { await Store.add('presscon', { ...v, slots: Math.max(1, parseInt(v.slots) || 2), status: 'open' }); };
SUBMIT.speech = async (v, form) => {
  const c = find(form.dataset.id);
  if (c?.data.status !== 'open') throw new Error('已截止申請');
  await Store.add('speech', { ...v, from: Store.seat?.name || v.from, pcId: c.id, status: 'pending' });
  toast('已送出申請');
};
ACTIONS.speech = async el => {
  const s = find(el.dataset.id), c = find(s.data.pcId);
  if (el.dataset.v === 'approved' && by('speech').filter(x => x.data.pcId === c.id && x.data.status === 'approved' && x.id !== s.id).length >= c.data.slots) throw new Error('演講名額已滿');
  await Store.update(s.id, { ...s.data, status: el.dataset.v });
};
ACTIONS.pcState = async el => { const c = find(el.dataset.id); await Store.update(c.id, { ...c.data, status: el.dataset.v, timer: null }); };
ACTIONS.pcTimer = async el => {
  const c = find(el.dataset.id);
  await Store.update(c.id, { ...c.data, timer: { label: el.dataset.label, ends: deadlineIn(Number(el.dataset.min)) } });
};
setInterval(() => document.querySelectorAll('[data-timer]').forEach(el => {
  const left = Date.parse(el.dataset.timer) - Date.now();
  el.textContent = left > 0 ? mmss(left) : '時間到';
}), 500);

/* ---------- 會務 ---------- */
VIEWS.info = () => {
  const d = by('info').at(-1)?.data || { ethics: DEFAULT_ETHICS };
  $('#view').innerHTML = Object.entries(INFO).map(([k, t]) => `<div class="card"><h2>${t}</h2><div style="white-space:pre-wrap">${d[k] ? linkify(d[k]) : '<span class="mute">尚未填寫。</span>'}</div></div>`).join('')
    + (Store.chair ? `<form class="card" data-form="info"><h2>主席：編輯會務內容</h2>${Object.entries(INFO).map(([k, t]) => `<label>${t}<textarea name="${k}" maxlength="6000">${esc(d[k])}</textarea></label>`).join('')}<button class="primary">儲存</button></form>` : '');
};
SUBMIT.info = async v => {
  const old = by('info').at(-1);
  if (old) await Store.update(old.id, v); else await Store.add('info', v);
  toast('已儲存');
};

/* ---------- 帳號（主席） ---------- */
TABS.push(['accounts', '帳號']);
const SEAT_KIND = { member: '代表', press: '記者團', chair: '共同主席' };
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
  announce: () => by('announce').filter(i => !Store.own(i)).map(i => [i.id, i.created_at, '新公告：' + i.data.title]),
  notes: () => by('note').flatMap(n => [
    ...(!Store.own(n) && toMe(n) ? [[n.id, n.created_at, `${n.data.from} 傳來${n.data.type}`]] : []),
    ...(Store.own(n) && n.data.reply ? [[n.id + 'r', n.data.repliedAt, `你的${n.data.type}有回覆`]] : [])]),
  crisis: () => by('crisis').filter(i => !Store.own(i)).map(i => [i.id, i.created_at, '危機：' + i.data.title]),
  compose: () => by('post').filter(p => Store.own(p) && p.data.status === 'returned').map(p => [p.id + p.data.note, p.created_at, '稿件被退回：' + p.data.title])
};
const seenKey = () => 'newsroom.seen.' + Store.room;
const seen = () => JSON.parse(localStorage.getItem(seenKey()) || '{}');
let known = null;
window.badge = k => {
  if (k === 'docs') return Store.staff ? by('doc').filter(x => x.data.status === 'submitted').length : 0;
  if (k === 'review') return by('post').filter(p => p.data.status === 'submitted' || (Store.chair && p.data.status === 'chair_review')).length;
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
  if (fresh.length) toast(fresh.length > 1 ? `${fresh[0][2]}（還有 ${fresh.length - 1} 則新消息）` : fresh[0][2]);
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
  setInterval(() => run(async () => {
    if (await Store.tick()) await refresh(false);
  }), 10000);
  setInterval(() => run(loadSeats), 60000);
});
