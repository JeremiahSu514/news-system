// 成員、房間、個人設定、通知、說明、啟動。必須最後載入。
let seats = [];

/* ---------- 設定 ---------- */
const setConf = p => CD.call('cd_set', { p_room: Store.room, p });
document.addEventListener('change', e => { const k = e.target.dataset.set; if (k) run(async () => { const on = e.target.checked; try { await setConf({ [k]: on }); toast(on ? '國家行動已開放' : '國家行動已關閉'); } finally { refresh(true); } }); });

/* ---------- 成員（主席團） ---------- */
let people = [], codes = {}, known_ = null;
const siteUrl = () => new URL('.', location.href).href;
async function loadPeople() {
  if (!Store.chair || !Store.room) return;
  const key = [Store.room, Store.me].join('|'), first = known_ !== key, was = JSON.stringify([people, codes]);
  if (first) { known_ = null; people = []; codes = {}; chairsManage = false; }
  else if (!canManage()) return;
  // 其他主席可能剛換過邀請碼，開著成員頁時一起重讀
  if (first || tab === 'people') {
    try { codes = await Store.codes(); }
    catch (e) { if (Store.main || !/只有/.test(e.message)) throw e; known_ = key; return; } // 後台還沒開放
  }
  const list = await Store.listPeople(), same = JSON.stringify([list, codes]) === was;
  people = list; known_ = key; chairsManage = true;
  // 後台還沒執行 upgrade4.sql 時，總監的權限認的是 deputies 這一欄，由房主補上
  const chairs = people.filter(p => p.kind === 'chair' && !p.owner).map(p => p.id).sort();
  if (Store.main && CD.state === 'ok' && chairs.join() !== [...conf().deputies].sort().join()) await setConf({ deputies: chairs });
  if (!same) refresh(false);
}
const personRow = p => p.owner ? `<div class="card member"><b>${esc(p.name)}</b><span class="tag push">總監</span></div>`
  : `<form class="card member" data-form="place" data-id="${esc(p.id)}"><b>${esc(p.name)}</b>
    ${p.id === Store.me ? '<input type="hidden" name="kind" value="chair"><span class="tag">主席團</span>' : `<select name="kind" aria-label="職位" data-was="${esc(p.kind || 'member')}">${opts(Object.entries(GROUP), p.kind || 'member')}</select>`}
    <input name="name" list="countries" maxlength="40" placeholder="國家或姓名" aria-label="國家或姓名" value="${esc(p.seat || '')}" autocomplete="off"><button>儲存</button>
    ${p.id === Store.me ? '' : `<button type="button" class="link red" data-act="dropPerson" data-id="${esc(p.id)}">移除</button>`}</form>`;
VIEWS.people = () => {
  const group = k => people.filter(p => (p.kind || '') === k).sort((a, b) => b.owner - a.owner || (a.seat || '').localeCompare(b.seat || '', 'zh-Hant'));
  $('#view').innerHTML = head('成員', `房號 <b class="code">${esc(Store.room)}</b>　共 ${people.length} 人`) + countryList()
    + `<form class="card flat row" data-form="roomName"><label class="inline">會議名稱<input name="title" maxlength="80" value="${esc(conf().title)}"></label><button>儲存</button></form>`
    + `<div class="grid invites">${Object.entries(GROUP).map(([k, t]) => `<section class="card"><small>${t}邀請碼</small><p class="code">${esc(codes[k])}</p><div class="row"><button class="primary" data-act="copyInvite" data-v="${k}">複製邀請訊息</button><button class="link" data-act="renewCode" data-v="${k}">換一組</button></div></section>`).join('')}</div>`
    + [...Object.entries(GROUP), ['', '還沒選國家']].map(([k, t]) => [t, group(k)]).map(([t, list]) => list.length ? `<h3 class="sec">${t}<b class="num">${list.length}</b></h3>${list.map(personRow).join('')}` : '').join('');
};
SUBMIT.roomName = async v => { await setConf({ title: v.title }); toast('已儲存'); };
SUBMIT.place = async (v, form) => {
  const p = people.find(x => x.id === form.dataset.id), name = v.name.trim() || (v.kind === 'member' ? '' : p.name);
  if (!name) throw new Error('請填國家');
  await Store.setPlaces([{ id: p.id, kind: v.kind, name }]);
  await Promise.all([loadPeople(), loadSeats()]);
  toast(`${p.name}：${GROUP[v.kind]}　${name}`);
};
ACTIONS.dropPerson = async el => {
  const p = people.find(x => x.id === el.dataset.id);
  if (!confirm(`把 ${p.name} 移出房間？發過的東西會保留。要避免對方再進來，請把邀請碼也換一組。`)) return 'still';
  await Store.dropPerson(p.id); await loadPeople();
};
ACTIONS.copyInvite = async el => {
  const k = el.dataset.v;
  await navigator.clipboard.writeText(`${conf().title || '阿拉伯國家聯盟首腦理事會'}（${GROUP[k]}）\n網址：${siteUrl()}#code=${codes[k]}\n邀請碼：${codes[k]}\n先註冊帳號，再輸入邀請碼${k === 'member' ? '，然後選你的國家' : ''}。`);
  toast(`已複製${GROUP[k]}邀請訊息`);
};
ACTIONS.renewCode = async el => {
  const k = el.dataset.v;
  if (!confirm(`換一組新的${GROUP[k]}邀請碼？舊的會立刻失效，已經進房的人不受影響。`)) return 'still';
  codes = await Store.codes(k); toast('已換新的邀請碼');
};

/* ---------- 房間列表：同一個帳號可以有好幾場 ---------- */
let rooms = null;
const loadRooms = async () => { rooms = await CD.call('cd_rooms'); };
VIEWS.rooms = () => {
  if (!rooms) run(async () => { await loadRooms(); if (tab === 'rooms') render(true, false); });
  $('#view').innerHTML = head('房間列表', '同一個帳號可以同時有好幾個房間', '<button class="primary" data-act="openRoom">開新房間</button>') + `<div class="grid wide">${(rooms || []).map(r => `<section class="card"><div class="row"><span class="tag">${r.owner ? '總監' : GROUP[r.role]}</span>${r.code === Store.room ? '<span class="tag green">目前在這裡</span>' : ''}</div><h3>${esc(r.title || '未命名的房間')}</h3><p class="mute">房號 <b class="code">${esc(r.code)}</b>　${r.people} 人${r.waiting ? `　${r.waiting} 則行動待處理` : ''}</p>
    <div class="row gap">${r.code === Store.room ? '' : `<button class="primary" data-act="switchRoom" data-v="${esc(r.code)}">進入</button>`}${r.owner ? `<button class="link red" data-act="sheet" data-s="endRoom" data-id="${esc(r.code)}">刪除這個房間</button>` : ''}</div></section>`).join('') || '<p class="mute">載入中</p>'}</div>`;
};
ACTIONS.switchRoom = async el => { CD.close(); await Store.switchRoom(el.dataset.v); rooms = null; tab = 'home'; await enter(); };
SHEETS.endRoom = code => { const r = rooms?.find(x => x.code === code); return r && { title: '刪除這個房間', body: `<form data-form="endRoom" data-id="${esc(code)}"><p class="body">「${esc(r.title || '未命名的房間')}」的新聞、國家行動、文件、點名和 ${r.people} 位成員會全部刪除，<b>無法復原</b>。</p><label class="gap">輸入房號 ${esc(code)} 確認<input name="confirm" required autocomplete="off" inputmode="numeric"></label><button class="danger">永久刪除</button></form>` }; };
SUBMIT.endRoom = async (v, form) => {
  const code = form.dataset.id, here = code === Store.room;
  const r = await Store.client().rpc('cd_end_room', { p_room: code, p_confirm: v.confirm });
  if (r.error) throw new Error(r.error.message);
  closeSheet(); rooms = null; toast('已刪除');
  if (here) { CD.close(); Store.leave(); await Store.restore(); await enter(); }
};

/* ---------- 個人設定 ---------- */
const THEMES = [['', '木色', '#d9b27c', '#8a5a1c'], ['desert', '沙漠', '#ffb04d', '#ff7a59'], ['gulf', '海灣', '#2fc6c0', '#4d8dff'], ['olive', '橄欖', '#8fbf4d', '#3fa57a'], ['rose', '石榴', '#ff6b81', '#b04dff'], ['night', '夜間', '#4a3a28', '#14110e']];
const dark = matchMedia('(prefers-color-scheme:dark)');
function applyTheme() {
  const t = localStorage.getItem('newsroom.theme') || '', r = document.documentElement;
  r.dataset.theme = t; r.dataset.mode = t === 'night' || dark.matches ? 'dark' : 'light';
  try { floorBox.querySelector('iframe')?.contentWindow.relook?.(); } catch { /* 下次打開會對齊 */ }
}
dark.addEventListener('change', applyTheme);
VIEWS.me = () => {
  const t = localStorage.getItem('newsroom.theme') || '';
  $('#view').innerHTML = head('個人設定', `帳號 ${esc(Store.user)}`, '<button data-act="logout">登出</button>') + `<div class="cols even"><div><section class="card"><h3>外觀</h3><div class="themes">${THEMES.map(([k, n, a, b]) => `<button data-act="theme" data-v="${k}" class="${k === t ? 'on' : ''}" aria-pressed="${k === t}"><i style="background:linear-gradient(135deg,${a},${b})"></i>${n}</button>`).join('')}</div>
      </section>
    <form class="card" data-form="password"><h3>換密碼</h3><label>目前的密碼<input name="old" type="password" required autocomplete="current-password"></label><label>新密碼<small>至少 8 個字</small><input name="next" type="password" required minlength="8" maxlength="72" autocomplete="new-password"></label><label>再輸入一次<input name="again" type="password" required autocomplete="new-password"></label><button class="primary">更換</button></form></div>
    <div><section class="card"><h3>換房間</h3><p class="mute">房號 <b class="code">${esc(Store.room)}</b></p><div class="row gap"><button data-tab="rooms">我的房間列表</button><button data-act="leave">輸入別的邀請碼</button></div></section></div></div>`;
};
ACTIONS.theme = async el => { localStorage.setItem('newsroom.theme', el.dataset.v); applyTheme(); };
SUBMIT.password = async v => { if (v.next !== v.again) throw new Error('兩次新密碼不一樣'); await Store.changePassword(v.old, v.next); toast('密碼已更換'); };

/* ---------- 說明 ---------- */
SHEETS.help = () => {
  const s = Store.staff, d = (t, x) => `<dt>${t}</dt><dd>${x}</dd>`;
  return { title: '使用說明', body: `<dl class="help">${s ? d('審稿', '代表的新聞會排在「投稿平台」的待審。打開後可以直接改，按「通過並發布」，或寫理由退回。')
    + d('寫新聞', '主席團和記者團發布的新聞不用審。') + d('地圖戰況', '按總覽地圖下方的「標戰況」，或寫新聞時按「加一場戰況」，選交戰的國家，總覽地圖會播放動畫並留下佔領區和受損。受損可以自己指定，沒指定就由系統推算。刪掉那則新聞，地圖會還原。') + d('國家行動', '回覆時選成立、部分成立或不成立。公開的成立後自動放到討論區。')
    + d('AI 推演', '輸入發言紀錄，按「開始推演」，看過草稿再發布。有戰事的新聞會一起標到地圖上。第一次要填 Claude API 金鑰，金鑰只存在那台電腦。六段時間都要有事件才能發布。')
    + (Store.chair ? d('時間', '在「推演進程」開始議程時決定推演到哪一天。議程進行中是起始日，結束後跳到最後一天。') + d('投影', '開始議程、點名、計時、表決、發新聞、發布推演，投影會自己換。側欄的小畫面就是現場看到的。要指定畫面就點那個小畫面。') : '')
    : d('寫新聞', '送出後由記者團審核，通過才會刊出。退回的稿子改好可以再送。') + d('國家行動', '寫下你的國家做了什麼。公開的成立後全場看得到；不公開的只有提案國、記者團和主席團看得到。')
    + d('文件', '主席團文件和各國文件分開放。立場文件、工作文件、決議草案、修正案在「各國文件」繳交。') + d('發言登記', '按一下登記，看得到自己排第幾位。')}</dl>` };
};
ACTIONS.help = async () => openSheet('help');

/* ---------- 通知：由看得到的資料整理出來，不另外存 ---------- */
function notices() {
  const l = [], me = myLand(), s = Store.staff, add = (id, at, text, go) => l.push({ id, at, text, go }), open = (k, id) => `data-act="sheet" data-s="${k}" data-id="${esc(id)}"`, title = id => CD.find(id)?.data.title || '國家行動';
  for (const p of news()) if (!Store.own(p) || credit(p)) add(p.id, pubAt(p), (Store.own(p) ? '你的新聞刊出了：' : '快訊：') + p.data.title, open('news', p.id));
  for (const p of drafts()) {
    if (s && p.data.status === 'submitted') add(p.id + 's', p.created_at, `新聞待審：${credit(p)}「${p.data.title}」`, open('write', p.id));
    if (!s && p.data.status === 'returned') add(p.id + 'r', p.data.at || p.created_at, `新聞退回修改：「${p.data.title}」`, open('write', p.id));
  }
  for (const x of by('doc')) {
    if (s && x.data.status === 'submitted') add(x.id + 's', x.created_at, `文件待審：${x.data.country}「${x.data.title}」`, 'data-tab="docs"');
    if (!s && x.data.status === 'approved') add(x.id, x.data.at || x.created_at, `新文件：${x.data.title}`, `data-act="readDoc" data-id="${esc(x.id)}"`);
    if (!s && x.data.status === 'returned') add(x.id + 'r', x.data.at || x.created_at, `文件退回：「${x.data.title}」`, `data-act="readDoc" data-id="${esc(x.id)}"`);
  }
  for (const o of orders()) {
    const d = o.data;
    if (s && d.status === 'queue') add(o.id + 'q', o.created_at, `國家行動：${o.who.join('、')}「${d.title}」`, open('order', o.id));
    if (!s && o.who.includes(me) && d.status === 'claimed') add(o.id + 'm', o.updated_at, `有人開始處理「${d.title}」`, open('order', o.id));
  }
  for (const t of CD.items('talk')) {
    const o = CD.find(t.data.ref); if (!o) continue;
    if (s && !t.data.staff && (isMine(o) || isDir())) add(t.id, t.created_at, `${t.data.by}回話：「${title(o.id)}」`, open('order', o.id));
    if (!s && t.data.staff && o.who.includes(me)) add(t.id, t.created_at, `記者團回覆「${title(o.id)}」${VERDICT[t.data.verdict] ? '：' + VERDICT[t.data.verdict][0] : ''}`, open('order', o.id));
  }
  return l.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}
const seenKey = () => `newsroom.seen.${Store.room}.${Store.me}`, seenAt = () => Number(localStorage.getItem(seenKey()) || 0);
window.unread = () => notices().filter(n => Date.parse(n.at) > seenAt()).length;
ACTIONS.bell = async () => { const was = seenAt(); localStorage.setItem(seenKey(), Date.now()); openSheet('bell', '', { was }); };
SHEETS.bell = (_, o) => ({ title: '通知', body: `<ul class="todo">${notices().slice(0, 40).map(n => `<li class="${Date.parse(n.at) > o.was ? 'new' : ''}"><button ${n.go}><span><b>${esc(n.text)}</b></span><small class="num">${ago(n.at)}</small></button></li>`).join('') || '<p class="mute">還沒有通知。</p>'}</ul>` });
window.badge = k => {
  const s = Store.staff;
  if (k === 'orders') return s ? drafts().filter(p => p.data.status === 'submitted').length + orders().filter(o => o.data.status === 'queue' || (o.data.status === 'reply' && (isMine(o) || isDir()))).length : drafts().filter(p => p.data.status === 'returned').length;
  if (k === 'docs') return s ? by('doc').filter(x => x.data.status === 'submitted').length : 0;
  if (k === 'speak') return Store.chair ? pendingSpeech().length : 0;
  return 0;
};
let known = null, wasOpen = null;
window.onItems = () => {
  const all = notices(), fresh = known ? all.filter(n => !known.has(n.id)) : [];
  known = new Set(all.map(n => n.id));
  const o = conf().open;
  if (wasOpen !== null && o !== wasOpen && !Store.staff) toast(o ? '國家行動已開放' : '國家行動已關閉');
  else if (fresh.length) toast(fresh.length > 1 ? `${fresh[0].text}（還有 ${fresh.length - 1} 則）` : fresh[0].text);
  wasOpen = o;
  floorNotify(); autoPass();
};

/* ---------- 啟動 ---------- */
const loadSeats = async () => { seats = await Store.listSeats(); };
async function enter() {
  known = wasOpen = null;
  if (!Store.room) return refresh(true);
  await Promise.all([loadSeats(), Store.list(), CD.load(), loadPeople()]);
  items = Store.items(); warStart();
  refresh(true);
  Store.subscribe(refreshSoon); CD.watch(refreshSoon);
}
applyTheme();
if (window.demoBar) {
  const bar = $('#demo'); bar.hidden = false; document.body.classList.add('demo');
  const draw = () => { bar.innerHTML = `<b>示範</b><div class="seg" role="group" aria-label="切換身分">${DEMO_ROLES.map(([k, t]) => `<button data-as="${k}" class="${demoAs() === k ? 'on' : ''}">${t}</button>`).join('')}</div><a href="./">離開</a>`; };
  draw();
  bar.addEventListener('click', e => { const k = e.target.dataset.as; if (k) run(async () => { closeSheet(); await demoSwitch(k); tab = 'home'; orderPage = 'news'; docPage = 'chair'; simPage = 'log'; rooms = null; await enter(); draw(); scrollTo(0, 0); }); });
}
(async function start() {
  if (window.DEMO) $('#view').innerHTML = '<section class="gate loading"><h2 class="title">準備示範資料</h2><p class="sub">第一次約需十秒</p></section>';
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
      await loadPeople().catch(() => {});
      if (!Store.main && !window.demoBar && (Store.waiting || Date.now() - checked > 18000)) { checked = Date.now(); if (await Store.moved()) return location.reload(); }
    } catch { /* 斷線時下一輪再試 */ }
    follow();
  }, 3200 + Math.random() * 1600);
})();
setInterval(() => { if (Store.room) loadSeats().catch(() => {}); }, 240000 + Math.random() * 120000);
