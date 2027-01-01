// 後台：閱讀清單、代表評註、統計。總監：危機設定、陣營、成員、危機列表。個人設定、通知、說明、啟動。必須最後載入。
let seats = [];

/* ---------- 閱讀清單 ---------- */
VIEWS.reading = () => {
  const list = CD.items('reading').map(r => ({ r, o: CD.find(r.data.ref) })).filter(x => x.o).sort((a, b) => a.r.data.done - b.r.data.done || Date.parse(b.r.created_at) - Date.parse(a.r.created_at));
  $('#view').innerHTML = head('閱讀清單', '需要總監決定，或會影響走向的指令') + `<div class="narrow">${list.map(({ r, o }) => `<article class="card${r.data.done ? ' dim' : ''}"><div class="row"><b class="num">${o.no}</b>${stepTag(o)}${secrecy(o)}<span class="mute push">${esc(r.data.by)}　${ago(r.created_at)}</span></div><h3>${esc(o.data.title)}</h3><p class="mute">${esc(fromLine(o))}</p>${r.data.text ? `<p class="note">${esc(r.data.text)}</p>` : ''}<p class="body">${esc(o.data.text)}</p>
    <div class="row gap"><button class="primary" data-act="sheet" data-s="order" data-id="${esc(o.id)}">開啟</button><button data-act="readDone" data-id="${esc(r.id)}">${r.data.done ? '標成未讀' : '看完了'}</button><button class="link red" data-act="drop" data-id="${esc(r.id)}" data-ask="從清單移除？指令本身不會刪除。">移除</button></div></article>`).join('') || empty('處理指令時按「請總監看」，就會排到這裡。')}</div>`;
};
ACTIONS.readDone = async el => { const r = CD.find(el.dataset.id); await CD.call('cd_put', { p_room: Store.room, p_kind: 'reading', p_id: r.id, p: { ...r.data, done: !r.data.done } }); };

/* ---------- 代表評註 ---------- */
let noteOf = '';
VIEWS.notes = () => {
  const all = CD.items('note'), list = all.filter(n => !noteOf || n.data.country === noteOf).reverse(), names = [...new Set([...lands(), ...all.map(n => n.data.country).filter(Boolean)])];
  $('#view').innerHTML = head('代表評註', '主席團寫，後台都看得到，代表看不到。評獎時用') + `<div class="cols"><div><section class="card"><ul class="pickrow">${[['', '全部', all.length], ...names.map(n => [n, n, all.filter(x => x.data.country === n).length])].map(([v, t, c]) => `<li><button data-act="noteOf" data-v="${esc(v)}" class="${v === noteOf ? 'on' : ''}"><span>${esc(t)}</span><b class="num">${c || ''}</b></button></li>`).join('')}</ul></section></div>
    <div>${Store.chair ? `<form class="card" data-form="note"><label>對象<select name="country">${opts([['', '整個會場'], ...names], noteOf)}</select></label><label>評註<textarea name="text" required maxlength="2000"></textarea></label><button class="primary">記下</button></form>` : ''}
    ${list.map(n => `<article class="card flat"><div class="row"><b>${esc(n.data.country || '整個會場')}</b><span class="mute push">${esc(n.data.by)}　${esc(clock(n.created_at))}</span></div><p class="body">${esc(n.data.text)}</p>${Store.chair ? `<button class="link red" data-act="drop" data-id="${esc(n.id)}">刪除</button>` : ''}</article>`).join('') || empty('還沒有評註。')}</div></div>`;
};
ACTIONS.noteOf = async el => { noteOf = el.dataset.v; };
SUBMIT.note = async v => { await CD.call('cd_put', { p_room: Store.room, p_kind: 'note', p_id: null, p: v }); noteOf = v.country; toast('已記下'); };

/* ---------- 統計 ---------- */
const words = s => (String(s).match(/[\u4e00-\u9fff]|[A-Za-z0-9]+/g) || []).length; // 中文算字，英文算詞
// 每 15 分鐘一根長條；兩張圖共用同一條時間軸，分開畫，不疊在一起
function bars(title, times, from, n) {
  const c = Array(n).fill(0); for (const t of times) { const i = Math.floor((t - from) / 900000); if (i >= 0 && i < n) c[i]++; }
  const top = Math.max(4, ...c), W = 640, H = 150, w = W / n, hm = i => { const d = new Date(from + i * 900000); return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };
  return `<figure class="chart"><figcaption>${title}<b class="num">${times.length}</b></figcaption><svg viewBox="0 0 ${W} ${H + 24}" role="img" aria-label="${title}，每 15 分鐘，最高 ${Math.max(...c)}">${[0, .5, 1].map(k => `<line x1="0" x2="${W}" y1="${H - k * (H - 16)}" y2="${H - k * (H - 16)}"/><text x="${W}" y="${H - k * (H - 16) - 4}" text-anchor="end">${k ? Math.round(top * k) : ''}</text>`).join('')}
    ${c.map((v, i) => { const h = v / top * (H - 16), x = i * w + 1, bw = Math.min(24, w - 2), x0 = x + (w - 2 - bw) / 2, r = Math.min(4, h); return `<g data-tip="${hm(i)}–${hm(i + 1)}　${v} 則"><rect class="hit" x="${i * w}" y="0" width="${w}" height="${H}"/>${v ? `<path d="M${x0} ${H}V${H - h + r}q0-${r} ${r}-${r}H${x0 + bw - r}q${r} 0 ${r} ${r}V${H}Z"/>` : ''}</g>`; }).join('')}
    ${c.map((_, i) => i % Math.ceil(n / 6) ? '' : `<text x="${i * w + w / 2}" y="${H + 18}" text-anchor="${i ? 'middle' : 'start'}">${hm(i)}</text>`).join('')}</svg></figure>`;
}
VIEWS.stats = () => {
  const os = orders(), ts = CD.items('talk').filter(t => t.data.staff), at = l => l.map(x => Date.parse(x.created_at)), all = [...at(os), ...at(ts)];
  const end = Math.ceil((Math.max(...all) + 1) / 900000) * 900000, n = Math.min(32, Math.max(8, Math.ceil((end - Math.min(...all)) / 900000))), from = end - n * 900000;
  const first = os.map(o => { const t = ts.find(x => x.data.ref === o.id); return t && (Date.parse(t.created_at) - Date.parse(o.created_at)) / 60000; }).filter(x => x != null && x >= 0).sort((a, b) => a - b);
  const rows = (names, pick) => names.map(k => { const l = pick(k), w = l.reduce((s, x) => s + words(x.data.text), 0); return [k, l.length, w, l.length ? Math.round(w / l.length) : 0]; }).sort((a, b) => b[1] - a[1] || b[2] - a[2]);
  const table = (t, h, r) => `<section class="card"><h3>${t}</h3>${r.length ? `<div class="scroll"><table><thead><tr>${h.map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${r.map(x => `<tr>${x.map((v, i) => i ? `<td class="num">${v}</td>` : `<th>${esc(v)}</th>`).join('')}</tr>`).join('')}</tbody></table></div>` : '<p class="mute">還沒有資料。</p>'}</section>`;
  const num = (v, t) => `<div><b>${v}</b><span>${t}</span></div>`;
  $('#view').innerHTML = head('統計') + `<div class="stats">${num(os.length, '指令')}${num(os.filter(o => o.data.status === 'queue').length, '還沒認領')}${num(first.length ? `${Math.round(first[Math.floor(first.length / 2)])}<small> 分</small>` : '—', '一半的指令在這之內回覆')}${num(msgs().filter(m => m.data.status === 'wait').length, '信件待放行')}</div>
    ${all.length ? `<div class="grid wide"><section class="card">${bars('送出的指令', at(os), from, n)}</section><section class="card">${bars('後台的回覆', at(ts), from, n)}</section></div>` : ''}
    <div class="grid wide gap">${table('後台', ['姓名', '回覆', '總字數', '平均字數'], rows([...new Set(ts.map(t => t.data.by))], k => ts.filter(t => t.data.by === k)))}${table('代表', ['國家', '指令', '總字數', '平均字數'], rows(lands(), k => os.filter(o => o.data.by === k)))}</div>`;
};
// 長條的提示框
document.addEventListener('pointerover', e => { const g = e.target.closest?.('[data-tip]'), t = $('#tip'); if (!g) { t.hidden = true; return; } t.textContent = g.dataset.tip; t.hidden = false; const r = g.getBoundingClientRect(); t.style.left = Math.min(innerWidth - 90, Math.max(90, r.left + r.width / 2)) + 'px'; t.style.top = r.top + 'px'; });

/* ---------- 危機設定 ---------- */
VIEWS.setup = () => {
  const c = conf(), sw = (k, t, d) => `<label class="setrow"><span><b>${t}</b><small>${d}</small></span><input type="checkbox" data-set="${k}"${c[k] ? ' checked' : ''}></label>`, tell = CD.items('feedback').reverse();
  $('#view').innerHTML = head('危機設定', '改了立刻對全場生效') + `<div class="cols even"><section class="card">${sw('open', '開放指令和傳信', '關閉後代表不能送，後台仍可處理')}${sw('approval', '傳信要記者團放行', '關閉後直接送達')}${sw('autoclose', '回覆後自動關閉討論', '關閉時，要手動結束問答')}
    <div class="setrow col"><span><b>其他陣營的人物</b><small>自己和同陣營一定看得到</small></span>${seg('setVisible', [['none', '看不到'], ['names', '只看姓名'], ['full', '看得到簡介']], c.visible)}</div></section>
    <form class="card" data-form="setup"><label>危機名稱<input name="title" maxlength="80" value="${esc(c.title)}"></label><label>危機時鐘<input name="clock" maxlength="60" value="${esc(c.clock)}" placeholder="例如：1974 年 10 月"></label>
    <div class="two"><label>指令間隔（秒）<input name="timer" type="number" min="0" max="7200" required value="${c.timer}"></label><label>每小時可寄幾封信<input name="credits" type="number" min="0" max="500" required value="${c.credits}"></label></div><button class="primary">儲存</button></form></div>
    <h3 class="sec">意見回饋<b class="num">${tell.length || ''}</b></h3>${tell.map(f => `<article class="card flat"><div class="row"><b>${esc(f.data.by || '匿名')}</b><span class="mute push">${esc(clock(f.created_at))}</span></div><p class="body">${esc(f.data.text)}</p><button class="link red" data-act="drop" data-id="${esc(f.id)}">刪除</button></article>`).join('') || '<p class="mute">還沒有人寫。</p>'}`;
};
const setConf = p => CD.call('cd_set', { p_room: Store.room, p });
document.addEventListener('change', e => { const k = e.target.dataset.set; if (k) run(async () => { const on = e.target.checked; try { await setConf({ [k]: on }); toast(k === 'open' ? (on ? '指令和傳信已開放' : '指令和傳信已關閉') : '已更新'); } finally { refresh(true); } }); });
ACTIONS.setVisible = async el => { await setConf({ visible: el.dataset.v }); toast('已更新'); };
SUBMIT.setup = async v => { await setConf({ ...v, timer: Number(v.timer), credits: Number(v.credits) }); toast('已儲存'); };

/* ---------- 陣營 ---------- */
VIEWS.cabinets = () => {
  const sent = n => orders().filter(o => o.data.by === n).length;
  $('#view').innerHTML = head('陣營', '公告、陣營指令和人物可見範圍都依陣營決定') + `<div class="cols"><form class="card" data-form="cabinet"><h3>新增陣營</h3><label>名稱<input name="name" required maxlength="40"></label><label>地圖連結（選填，https）<input name="map" type="url" maxlength="500"></label><button class="primary">新增</button></form>
    <div>${cabinets().map(c => { const l = casts().filter(x => x.cabinet === c.id && !x.data.out); return `<section class="card"><div class="row"><h3>${esc(c.data.name)}</h3><span class="push row"><button data-act="sheet" data-s="cabinet" data-id="${esc(c.id)}">修改</button><button class="link red" data-act="drop" data-id="${esc(c.id)}" data-ask="刪除陣營「${esc(c.data.name)}」？人物會留著，變成未分陣營；給這個陣營的公告會一起刪除。">刪除</button></span></div>
      <ul class="plain">${l.map(x => `<li><span>${esc(x.data.country || x.data.name)}</span><small>${sent(x.data.country)} 則指令</small></li>`).join('') || '<li class="mute">到「人物」把國家分進來。</li>'}</ul></section>`; }).join('') || empty('還沒有陣營。')}</div></div>`;
};
SHEETS.cabinet = id => { const c = CD.find(id); return c && { title: '修改陣營', body: `<form data-form="cabinet" data-id="${esc(id)}"><label>名稱<input name="name" required maxlength="40" value="${esc(c.data.name)}"></label><label>地圖連結<input name="map" type="url" maxlength="500" value="${esc(c.data.map)}"></label><button class="primary">儲存</button></form>` }; };
SUBMIT.cabinet = async (v, form) => { await CD.call('cd_put', { p_room: Store.room, p_kind: 'cabinet', p_id: form.dataset.id || null, p: v }); if (form.dataset.id) closeSheet(); toast(form.dataset.id ? '已儲存' : '已新增'); };

/* ---------- 成員（房主） ---------- */
let people = [], codes = {}, known_ = null;
const siteUrl = () => new URL('.', location.href).href;
async function loadPeople() {
  if (!Store.main || !Store.room) return;
  if (known_ !== Store.room) { known_ = null; people = []; codes = await Store.codes(); }
  const list = await Store.listPeople(), same = JSON.stringify(list) === JSON.stringify(people);
  people = list; known_ = Store.room;
  if (!same) refresh(false);
}
const personRow = p => p.owner ? `<div class="card member"><b>${esc(p.name)}</b><span class="tag push">總監</span></div>`
  : `<form class="card member" data-form="place" data-id="${esc(p.id)}"><b>${esc(p.name)}</b>
    <select name="kind" aria-label="職位" data-was="${esc(p.kind || 'member')}">${opts(Object.entries(GROUP), p.kind || 'member')}</select>
    <input name="name" list="countries" maxlength="40" placeholder="國家或姓名" aria-label="國家或姓名" value="${esc(p.seat || '')}" autocomplete="off"><button>儲存</button>
    ${p.kind && p.kind !== 'member' ? `<button type="button" class="link" data-act="deputy" data-id="${esc(p.id)}">${conf().deputies.includes(p.id) ? '取消副總監' : '設為副總監'}</button>` : ''}<button type="button" class="link red" data-act="dropPerson" data-id="${esc(p.id)}">移除</button></form>`;
VIEWS.people = () => {
  const group = k => people.filter(p => (p.kind || '') === k).sort((a, b) => b.owner - a.owner || (a.seat || '').localeCompare(b.seat || '', 'zh-Hant'));
  $('#view').innerHTML = head('成員', `房號 <b class="code">${esc(Store.room)}</b>　共 ${people.length} 人`) + countryList()
    + `<div class="grid invites">${Object.entries(GROUP).map(([k, t]) => `<section class="card"><small>${t}邀請碼</small><p class="code">${esc(codes[k])}</p><div class="row"><button class="primary" data-act="copyInvite" data-v="${k}">複製邀請訊息</button><button class="link" data-act="renewCode" data-v="${k}">換一組</button></div></section>`).join('')}</div>`
    + [...Object.entries(GROUP), ['', '還沒選國家']].map(([k, t]) => [t, group(k)]).map(([t, list]) => list.length ? `<h3 class="sec">${t}<b class="num">${list.length}</b></h3>${list.map(personRow).join('')}` : '').join('');
};
SUBMIT.place = async (v, form) => {
  const p = people.find(x => x.id === form.dataset.id), name = v.name.trim() || (v.kind === 'member' ? '' : p.name);
  if (!name) throw new Error('請填國家');
  await Store.setPlaces([{ id: p.id, kind: v.kind, name }]);
  await Promise.all([loadPeople(), loadSeats()]);
  toast(`${p.name}：${GROUP[v.kind]}　${name}`);
};
ACTIONS.deputy = async el => { const d = conf().deputies, id = el.dataset.id; await setConf({ deputies: d.includes(id) ? d.filter(x => x !== id) : [...d, id] }); toast('已更新'); };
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

/* ---------- 危機列表：同一個帳號可以有好幾場 ---------- */
let rooms = null;
const loadRooms = async () => { rooms = await CD.call('cd_rooms'); };
VIEWS.rooms = () => {
  if (!rooms) run(async () => { await loadRooms(); if (tab === 'rooms') render(true, false); });
  $('#view').innerHTML = head('房間列表', '同一個帳號可以同時有好幾個房間', '<button class="primary" data-act="openRoom">開新房間</button>') + `<div class="grid wide">${(rooms || []).map(r => `<section class="card"><div class="row"><span class="tag">${r.owner ? '總監' : GROUP[r.role]}</span>${r.code === Store.room ? '<span class="tag green">目前在這裡</span>' : ''}</div><h3>${esc(r.title || '未命名的危機')}</h3><p class="mute">房號 <b class="code">${esc(r.code)}</b>　${r.people} 人　${r.cabinets} 個陣營${r.waiting ? `　${r.waiting} 則指令待認領` : ''}</p>
    <div class="row gap">${r.code === Store.room ? '' : `<button class="primary" data-act="switchRoom" data-v="${esc(r.code)}">進入</button>`}${r.owner ? `<button class="link red" data-act="sheet" data-s="endRoom" data-id="${esc(r.code)}">刪除這個房間</button>` : ''}</div></section>`).join('') || '<p class="mute">載入中</p>'}</div>`;
};
ACTIONS.switchRoom = async el => { CD.close(); await Store.switchRoom(el.dataset.v); rooms = null; tab = 'home'; await enter(); };
SHEETS.endRoom = code => { const r = rooms?.find(x => x.code === code); return r && { title: '刪除這個房間', body: `<form data-form="endRoom" data-id="${esc(code)}"><p class="body">「${esc(r.title || '未命名的危機')}」的新聞、指令、信件、文件、點名和 ${r.people} 位成員會全部刪除，<b>無法復原</b>。</p><label class="gap">輸入房號 ${esc(code)} 確認<input name="confirm" required autocomplete="off" inputmode="numeric"></label><button class="danger">永久刪除</button></form>` }; };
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
      ${Store.staff ? `<label class="setrow"><span><b>指令用顏色分類</b><small>每張卡片左邊的色條</small></span><input type="checkbox" data-color${colored() ? ' checked' : ''}></label>` : ''}</section>
    <form class="card" data-form="password"><h3>換密碼</h3><label>目前的密碼<input name="old" type="password" required autocomplete="current-password"></label><label>新密碼<small>至少 8 個字</small><input name="next" type="password" required minlength="8" maxlength="72" autocomplete="new-password"></label><label>再輸入一次<input name="again" type="password" required autocomplete="new-password"></label><button class="primary">更換</button></form></div>
    <div><form class="card" data-form="tell"><h3>給總監的回饋</h3><label>內容<textarea name="text" required maxlength="2000"></textarea></label><label class="check"><input type="checkbox" name="anon"><b>匿名</b></label><button class="primary">送出</button></form>
    <section class="card"><h3>換房間</h3><p class="mute">房號 <b class="code">${esc(Store.room)}</b></p><div class="row gap"><button data-tab="rooms">我的房間列表</button><button data-act="leave">輸入別的邀請碼</button></div></section></div></div>`;
};
ACTIONS.theme = async el => { localStorage.setItem('newsroom.theme', el.dataset.v); applyTheme(); };
document.addEventListener('change', e => { if (e.target.dataset.color !== undefined) localStorage.setItem('newsroom.color', e.target.checked ? '1' : ''); });
SUBMIT.password = async v => { if (v.next !== v.again) throw new Error('兩次新密碼不一樣'); await Store.changePassword(v.old, v.next); toast('密碼已更換'); };
SUBMIT.tell = async v => { await CD.call('cd_tell', { p_room: Store.room, p_text: v.text, p_anon: !!v.anon }); toast('已送給總監'); };

/* ---------- 說明 ---------- */
SHEETS.help = () => {
  const s = Store.staff, d = (t, x) => `<dt>${t}</dt><dd>${x}</dd>`;
  return { title: '使用說明', body: `<dl class="help">${s ? d('指令', '按「認領」之後只有你能回覆，避免兩個人同時處理。回覆時選成立、部分成立或不成立；公開的指令成立後自動放到討論區。')
    + d('請總監看', '拿不定主意的指令送到閱讀清單。') + d('做成新聞', '把指令帶進新聞稿再改寫，發布後全場上方會出現快訊。')
    + d('傳信', '代表之間的信要你放行才會送到。') + d('戰役', '設定雙方後，指揮官各自交計畫。兩份都到齊再一起裁決。') + d('人物', '位置、資源、部隊只有本人和後台看得到。人物退場後，該國要等新的人物才能繼續送指令。')
    + d('推演工具', '在「推演進程」裡。把本議程成立的指令整理成提示詞，貼給任一聊天 AI，再把回覆貼回來修改發布。')
    + (Store.chair ? d('陣營指令', '代表以整個陣營名義提的指令，要主席核可才會進佇列。') + d('代表評註', '記下代表表現，評獎時用。') : '') + (isDir() ? d('危機設定', '開關指令、調整間隔和信件數、決定看不看得到其他陣營、撥危機時鐘。') : '')
    : d('指令', '寫下你要做的事。單獨、聯合或整個陣營提案都可以，陣營指令要先經主席核可。送出後可以看到處理到哪一步。') + d('公開和不公開', '公開的成立後全場看得到；不公開的只有提案國和後台看得到。')
    + d('傳信', '寄給其他國家。多半要記者團放行才會送到。') + d('我的人物', '你的身分、位置、資源和部隊。') + d('戰役', '被指定為指揮官時，在這裡交作戰計畫，對方看不到。') + d('發言登記', '按一下登記，看得到自己排第幾位。')}</dl>` };
};
ACTIONS.help = async () => openSheet('help');

/* ---------- 通知：由看得到的資料整理出來，不另外存 ---------- */
function notices() {
  const l = [], me = myLand(), s = Store.staff, add = (id, at, text, go) => l.push({ id, at, text, go }), open = (k, id) => `data-act="sheet" data-s="${k}" data-id="${esc(id)}"`, to = t => `data-tab="${t}"`, title = id => CD.find(id)?.data.title || '指令';
  for (const p of news()) if (!Store.own(p)) add(p.id, p.created_at, '快訊：' + p.data.title, open('news', p.id));
  for (const o of orders()) {
    const d = o.data;
    if (s && d.status === 'queue') add(o.id + 'q', d.mode === 'cabinet' ? o.updated_at : o.created_at, `新指令：${o.who.join('、')}「${d.title}」`, open('order', o.id));
    if (Store.chair && d.status === 'chair') add(o.id + 'c', o.created_at, `陣營指令待核可：「${d.title}」`, open('order', o.id));
    if (!s && o.who.includes(me) && d.status === 'refused') add(o.id + 'r', o.updated_at, `主席退回「${d.title}」`, open('order', o.id));
    if (!s && o.who.includes(me) && d.status === 'claimed') add(o.id + 'm', o.updated_at, `有人開始處理「${d.title}」`, open('order', o.id));
  }
  for (const t of CD.items('talk')) {
    const o = CD.find(t.data.ref); if (!o) continue;
    if (s && !t.data.staff && (isMine(o) || isDir())) add(t.id, t.created_at, `${t.data.by}回話：「${title(o.id)}」`, open('order', o.id));
    if (!s && t.data.staff && o.who.includes(me)) add(t.id, t.created_at, `記者團回覆「${title(o.id)}」${VERDICT[t.data.verdict] ? '：' + VERDICT[t.data.verdict][0] : ''}`, open('order', o.id));
  }
  for (const m of msgs()) {
    const d = m.data, go_ = `data-act="openTalk" data-v="${esc(pairKey(m))}"`;
    if (s && d.status === 'wait') add(m.id, m.created_at, `信件待放行：${d.from}寄給${d.to}`, go_);
    if (!s && d.to === me) add(m.id, m.updated_at, `收到${d.from || '記者團'}的信`, go_);
    if (!s && d.from === me && conf().approval && d.status !== 'wait') add(m.id + d.status, m.updated_at, d.status === 'sent' ? `寄給${d.to}的信已送達` : `寄給${d.to}的信被擋下`, go_);
  }
  for (const a of CD.items('announce')) if (!s) add(a.id, a.created_at, '公告：' + a.data.title, to('announce'));
  for (const b of CD.items('battle')) if (!s && !b.data.done) add(b.id, b.created_at, '戰役：' + b.data.title, open('battle', b.id));
  if (s) for (const p of CD.items('plan')) add(p.id + p.updated_at, p.updated_at, `${p.data.by}交了作戰計畫`, open('battle', p.data.ref));
  if (isDir()) { for (const r of CD.items('reading')) if (!r.data.done) add(r.id, r.created_at, `閱讀清單：「${title(r.data.ref)}」`, open('order', r.data.ref)); for (const f of CD.items('feedback')) add(f.id, f.created_at, '收到意見回饋', to('setup')); }
  return l.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}
const seenKey = () => `newsroom.seen.${Store.room}.${Store.me}`, seenAt = () => Number(localStorage.getItem(seenKey()) || 0);
window.unread = () => notices().filter(n => Date.parse(n.at) > seenAt()).length;
ACTIONS.bell = async () => { const was = seenAt(); localStorage.setItem(seenKey(), Date.now()); openSheet('bell', '', { was }); };
SHEETS.bell = (_, o) => ({ title: '通知', body: `<ul class="todo">${notices().slice(0, 40).map(n => `<li class="${Date.parse(n.at) > o.was ? 'new' : ''}"><button ${n.go}><span><b>${esc(n.text)}</b></span><small class="num">${ago(n.at)}</small></button></li>`).join('') || '<p class="mute">還沒有通知。</p>'}</ul>` });
window.badge = k => {
  const s = Store.staff;
  if (k === 'orders') return s ? orders().filter(o => o.data.status === 'queue' || (o.data.status === 'reply' && (isMine(o) || isDir())) || (o.data.status === 'chair' && Store.chair)).length : 0;
  if (k === 'talks') return s ? msgs().filter(m => m.data.status === 'wait').length : 0;
  if (k === 'reading') return isDir() ? CD.items('reading').filter(r => !r.data.done).length : 0;
  if (k === 'docs') return s ? by('doc').filter(x => x.data.status === 'submitted').length : 0;
  if (k === 'speak') return Store.chair ? pendingSpeech().length : 0;
  if (k === 'battles') return s ? CD.items('battle').filter(b => !b.data.done && planOf(b, 0) && planOf(b, 1)).length : CD.items('battle').filter(b => !b.data.done && b.data.sides.some((x, i) => x.lead === myLand() && !planOf(b, i))).length;
  return 0;
};
let known = null, wasOpen = null;
window.onItems = () => {
  const all = notices(), fresh = known ? all.filter(n => !known.has(n.id)) : [];
  known = new Set(all.map(n => n.id));
  const o = conf().open;
  if (wasOpen !== null && o !== wasOpen && !Store.staff) toast(o ? '指令和傳信已開放' : '指令和傳信已關閉');
  else if (fresh.length) toast(fresh.length > 1 ? `${fresh[0].text}（還有 ${fresh.length - 1} 則）` : fresh[0].text);
  wasOpen = o;
  floorNotify(); autoPass();
};

/* ---------- 啟動 ---------- */
const loadSeats = async () => { seats = await Store.listSeats(); };
async function enter() {
  known = wasOpen = null;
  if (!Store.room) return refresh(true);
  await Promise.all([loadSeats(), Store.list(), CD.load(), Store.main && loadPeople()]);
  refresh(true);
  Store.subscribe(refreshSoon); CD.watch(refreshSoon);
}
applyTheme();
if (window.demoBar) {
  const bar = $('#demo'); bar.hidden = false; document.body.classList.add('demo');
  const draw = () => { bar.innerHTML = `<b>示範</b><div class="seg" role="group" aria-label="切換身分">${DEMO_ROLES.map(([k, t]) => `<button data-as="${k}" class="${demoAs() === k ? 'on' : ''}">${t}</button>`).join('')}</div><a href="./">離開</a>`; };
  draw();
  bar.addEventListener('click', e => { const k = e.target.dataset.as; if (k) run(async () => { closeSheet(); await demoSwitch(k); tab = 'home'; openThread = ''; orderPage = 'list'; rooms = null; await enter(); draw(); scrollTo(0, 0); }); });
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
      if (Store.main) await loadPeople();
      else if (!window.demoBar && (Store.waiting || Date.now() - checked > 18000)) { checked = Date.now(); if (await Store.moved()) return location.reload(); }
    } catch { /* 斷線時下一輪再試 */ }
    follow();
  }, 3200 + Math.random() * 1600);
})();
setInterval(() => { if (Store.room) loadSeats().catch(() => {}); }, 240000 + Math.random() * 120000);
