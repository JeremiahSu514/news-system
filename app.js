// 外殼：側邊選單、上方列、登入、右側面板、共用小零件，以及新聞報導。其他頁面各有一個檔案，載入順序見 index.html。
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const opts = (list, sel) => list.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}"${v === sel ? ' selected' : ''}>${esc(t)}</option>`; }).join('');

const VIEWS = {}, SHEETS = {}, ACTIONS = {}, SUBMIT = {}; // 各頁畫面、右側面板、按鈕、表單
let items = [], tab = 'home', sheet = null;
const by = kind => items.filter(i => i.kind === kind);
const find = id => items.find(i => i.id === id);
const agenda = () => by('agenda').at(-1);
const isPublished = p => (p.data.status || 'published') === 'published';
const current = () => agenda()?.data.status === 'closed' ? undefined : agenda(); // 進行中的議程
const mine = i => Store.staff || Store.own(i);
const clock = t => new Date(t).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
const ago = t => { const m = Math.max(0, Math.floor((Date.now() - Date.parse(t)) / 60000)); return m < 1 ? '剛剛' : m < 60 ? `${m} 分鐘前` : m < 1440 ? `${Math.floor(m / 60)} 小時前` : clock(t); };
const pad2 = n => String(n).padStart(2, '0');
const { linkify } = DocView;
const GROUP = { chair: '主席團', press: '記者團', member: '代表團' };

/* ---------- 共用讀法 ---------- */
const conf = () => ({ open: true, timer: 120, title: '', deputies: [], ...CD.items('setting')[0]?.data });
let chairsManage = false; // 後台執行過 upgrade4.sql，主席團全員都能管理成員，見 desk.js 的 loadPeople
const canManage = () => Store.main || (Store.chair && chairsManage);
const isDir = () => canManage() || (Store.chair && conf().deputies.includes(Store.me));
const myLand = () => Store.staff ? '' : Store.seat?.name || '';
const today = () => Timeline.now(items); // 情境日期
const stamp = () => new Date(Date.now() + live.skew).toISOString();
const COUNTRIES = '約旦、阿拉伯聯合大公國、巴林、突尼西亞、阿爾及利亞、吉布地、沙烏地阿拉伯、蘇丹、敘利亞、索馬利亞、伊拉克、阿曼、巴勒斯坦、卡達、葛摩、科威特、黎巴嫩、利比亞、埃及、摩洛哥、茅利塔尼亞、葉門'.split('、');
const countryList = () => `<datalist id="countries">${COUNTRIES.map(n => `<option value="${n}">`).join('')}</datalist>`;
// 會場裡的國家：已經選了國家的代表
const lands = () => [...new Set(seats.filter(s => s.kind === 'member').map(s => s.name))].filter(Boolean)
  .sort((a, b) => (COUNTRIES.indexOf(a) + 1 || 99) - (COUNTRIES.indexOf(b) + 1 || 99) || a.localeCompare(b, 'zh-Hant'));
const landPick = (name, { skip = [], on = [], type = 'checkbox' } = {}) => `<div class="landpick">${lands().filter(n => !skip.includes(n)).map(n => `<label><input type="${type}" name="${name}" value="${esc(n)}"${on.includes(n) ? ' checked' : ''}><span>${esc(n)}</span></label>`).join('') || '<p class="mute">還沒有國家進場。</p>'}</div>`;

/* ---------- 訊息 ---------- */
function toast(msg) {
  const t = $('#toast'); t.textContent = msg;
  try { t.hidePopover(); t.showPopover(); } catch { /* 舊瀏覽器沒有 popover，仍會顯示在頁面上 */ } // 重新放到最上層，才不會被面板蓋住
  requestAnimationFrame(() => t.classList.add('on'));
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 3800);
}
async function run(fn) { try { await fn(); } catch (e) { toast(/schema cache|does not exist/.test(e.message) ? '後台還沒有安裝國家行動的資料表，請總監先執行 crisis.sql' : '失敗：' + e.message); } }

/* ---------- 更新畫面 ---------- */
// 使用者正在填寫的區塊先不重畫，填完再補上
const typing = root => document.activeElement?.matches(`${root} input:not([type=checkbox],[type=radio]),${root} textarea,${root} select`) ||
  [...document.querySelectorAll(`${root} form [name]`)].some(el => el.type === 'file' ? el.files.length : ['checkbox', 'radio'].includes(el.type) ? el.checked !== el.defaultChecked : el.tagName === 'SELECT' ? el.dataset.was !== undefined && el.value !== el.dataset.was : el.value !== el.defaultValue);
let waiting = false, soon;
function refresh(force) {
  items = Store.items();
  window.onItems?.();
  const view = force || !typing('#view'), panel = force || !typing('#sheet');
  waiting = !view || !panel;
  render(view, panel);
}
const refreshSoon = () => { clearTimeout(soon); soon = setTimeout(() => refresh(false), 120); }; // 短時間內很多筆一起到時只畫一次
document.addEventListener('focusout', () => { if (waiting) setTimeout(() => { if (waiting) refresh(false); }, 200); });

const scrolled = {};
const go = t => {
  scrolled[tab] = scrollY;
  tab = t; closeMenu();
  if (t === 'rooms') rooms = null; // 每次打開都重新讀
  render();
  scrollTo(0, scrolled[t] || 0);
  if (!calm()) $(t === 'floor' ? '#floor' : '#view').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
};
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- 選單 ---------- */
const ICON = {
  home: 'M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z', feed: 'M5 5h11v14H7a2 2 0 0 1-2-2zM16 9h3v8a2 2 0 0 1-2 2M8 9h5M8 12.5h5M8 16h3', media: 'M12 13a1.6 1.6 0 1 0 0-3.2 1.6 1.6 0 0 0 0 3.2zM12 13v7M8 15.5a5.7 5.7 0 0 1 0-8M16 15.5a5.7 5.7 0 0 0 0-8M5.3 18a9.3 9.3 0 0 1 0-13.2M18.700 18a9.300 9.300 0 0 0 0-13.200',
  progress: 'M6 5v14M6 7h11l-2.500 3L17 13H6', speak: 'M12 4a3 3 0 0 1 3 3v4a3 3 0 0 1-6 0V7a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v3M9 20h6', floor: 'M4 5h16v10H4zM12 15v4M8 19h8', docs: 'M7 4h7l4 4v12H7zM14 4v4h4M10 12h5M10 15.500h5',
  orders: 'M6 4h12v16l-3-2-3 2-3-2-3 2zM9 9h6M9 12.500h6',
  people: 'M9 11.500a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3.500 19c.400-3.400 2.500-5 5.500-5s5.100 1.600 5.500 5M16 6a3 3 0 0 1 0 5.500M17.500 14.200c1.800.700 2.800 2.300 3 4.800',
  sim: 'M12 4l1.800 4.700L18.500 10.500l-4.700 1.800L12 17l-1.800-4.700L5.500 10.500l4.700-1.800zM18 15.500l.800 1.900 1.900.800-1.900.800-.800 1.900-.800-1.900-1.900-.800 1.900-.800z', screen: 'M3.500 5h17v11h-17zM8 20h8M12 16v4M10.500 8.500v4l3.500-2z',
  rooms: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', me: 'M12 9.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5zM12 4v2.500M12 17.500V20M4 12h2.500M17.500 12H20M6.300 6.300l1.800 1.800M15.900 15.900l1.800 1.800M17.700 6.300l-1.800 1.800M8.100 15.900l-1.800 1.800', bell: 'M6 16V11a6 6 0 0 1 12 0v5l1.500 2h-15zM10 20.500h4', help: 'M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.700.300-1 .800-1 1.700M12 16.500v.100', menu: 'M4 7h16M4 12h16M4 17h16', close: 'M6 6l12 12M18 6L6 18', out: 'M14 5H6v14h8M11 12h9M17 9l3 3-3 3'
};
const icon = k => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[k]}"/></svg>`;
// 側邊選單；手機收在「更多」裡
const NAV = () => [
  ['', [['home', '總覽']]],
  ['新聞', [['feed', '新聞報導'], ['orders', '投稿平台'], ['media', '當地媒體']]],
  ['議場', [['speak', '發言登記'], ['floor', Store.chair ? '主持台' : '會場'], ['docs', '文件']]],
  ['推演', [['progress', '推演進程'], Store.staff && ['sim', 'AI 推演']]],
  canManage() && [Store.main ? '總監' : '管理', [['people', '成員'], ['rooms', '房間列表']]]
].filter(Boolean).map(([t, l]) => [t, l.filter(Boolean)]);
const canSee = k => k === 'me' || (k === 'rooms' && Store.room) || NAV().some(([, l]) => l.some(([x]) => x === k));
const navButton = ([k, t]) => { const n = window.badge?.(k); return `<button class="${k === tab ? 'on' : ''}" data-tab="${k}"${k === tab ? ' aria-current="page"' : ''}>${icon(k)}<span>${t}</span>${n ? `<b class="dot">${n > 99 ? '99+' : n}</b>` : ''}</button>`; };
const put = (el, html) => { if (el && el._html !== html) { el.innerHTML = html; el._html = html; } }; // 沒變就不動，避免閃動
function renderNav() {
  put($('#sideIn'), `<div class="brand"><img src="mark.png" alt=""><div><h1>議場新聞系統</h1><small>${esc(conf().title || '房號 ' + Store.room)}</small></div></div>
    <nav aria-label="主選單">${NAV().map(([t, l]) => `${t ? `<h2>${t}</h2>` : ''}${l.map(navButton).join('')}`).join('')}</nav>
    <div class="who">${navButton(['me', esc(Store.seat?.name || Store.user)])}<span class="tag">${Store.main ? '總監' : GROUP[Store.role]}</span></div>`);
  put($('#dock'), [['home', '總覽'], ['feed', '新聞'], ['orders', '投稿'], ['docs', '文件']].map(navButton).join('') + `<button data-act="menu">${icon('menu')}<span>更多</span></button>`);
  const n = window.unread?.() || 0;
  put($('#top'), `<button class="tick" data-act="ticker">${tickerHtml()}</button>
    <div class="crisisclock"><small>情境日期</small><b>${Timeline.full(today())}</b></div>
    <button class="round" data-act="help" aria-label="使用說明">${icon('help')}</button>
    <button class="round" data-act="bell" aria-label="通知${n ? `，${n} 則未讀` : ''}">${icon('bell')}${n ? `<b class="dot">${n > 99 ? '99+' : n}</b>` : ''}</button>`);
}
// 快訊：最近四則輪流出現，點了在面板裡看，不離開目前這一頁
let tick = 0;
const tickerList = () => news().slice(-4).reverse();
const tickerHtml = () => { const l = tickerList(), p = l[tick % (l.length || 1)]; return p ? `<span class="breaking">快訊</span><b class="roll">${esc(p.data.title)}</b>` : '<span class="mute">還沒有新聞</span>'; };
setInterval(() => { if (tickerList().length < 2 || document.hidden || $('#top .tick:is(:hover,:focus-visible)')) return; tick++; renderNav(); }, 6000);
ACTIONS.ticker = async () => { const l = tickerList(), p = l[tick % (l.length || 1)]; if (p) openSheet('news', p.id); };
const closeMenu = () => document.body.classList.remove('menu');
ACTIONS.menu = async () => { document.body.classList.toggle('menu'); };
addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });

function render(view = true, panel = true) {
  const inside = !!Store.room;
  document.body.classList.toggle('inside', inside);
  if (!inside) { tab = 'home'; closeSheet(); }
  else if (!canSee(tab)) tab = 'home';
  document.body.classList.toggle('at-home', tab === 'home'); // 總覽已經有大字日期
  document.body.classList.toggle('on-floor', inside && tab === 'floor');
  floorFollow();
  if (!inside) return viewGate();
  renderNav(); monitor();
  if (view) tab === 'orders' && CD.state === 'missing' ? viewMissing() : VIEWS[tab]();
  if (panel) renderSheet();
  paint();
}
const viewMissing = () => { $('#view').innerHTML = head('尚未安裝') + `<div class="card"><h3>後台還缺國家行動的資料表</h3><p class="body">總監到 Supabase 的 SQL Editor，把 <b class="code">crisis.sql</b> 整份貼上執行一次，再重新整理這個頁面。新聞、發言、主持台和文件不受影響。</p></div>`; };

/* ---------- 右側面板 ---------- */
const box = () => $('#sheet');
function openSheet(name, id = '', more = {}) {
  const fresh = !sheet;
  sheet = { name, id, ...more };
  renderSheet();
  if (sheet && fresh && !box().open) box().showModal();
  const b = box().querySelector('.sheet-body'); if (b) b.scrollTop = 0;
}
function closeSheet() { sheet = null; if (box().open) box().close(); }
function renderSheet() {
  if (!sheet) return;
  const r = SHEETS[sheet.name](sheet.id, sheet);
  if (!r) return closeSheet(); // 這一筆已經被刪掉
  const b = box().querySelector('.sheet-body'), y = b?.scrollTop || 0;
  box().innerHTML = `<div class="sheet-head"><h2>${r.title}</h2><button class="round" data-act="shut" aria-label="關閉">${icon('close')}</button></div><div class="sheet-body">${r.body}</div>`;
  box().querySelector('.sheet-body').scrollTop = y;
}
ACTIONS.shut = async () => closeSheet();
ACTIONS.sheet = async el => openSheet(el.dataset.s, el.dataset.id);
$('#sheet').addEventListener('close', () => { sheet = null; });
$('#sheet').addEventListener('click', e => { if (e.target === box()) closeSheet(); }); // 點面板外面關閉

/* ---------- 共用的小零件 ---------- */
const head = (title, sub = '', right = '') => `<div class="head"><div><h2 class="title">${esc(title)}</h2>${sub ? `<p class="sub">${sub}</p>` : ''}</div>${right ? `<div class="row">${right}</div>` : ''}</div>`;
const more = (t, label = '查看') => `<button class="more" data-tab="${t}">${label}</button>`;
const empty = t => `<div class="card empty">${esc(t)}</div>`;
const seg = (act, list, on, label = '') => `<div class="seg" role="group"${label ? ` aria-label="${label}"` : ''}>${list.map(([v, t]) => `<button type="button" data-act="${act}" data-v="${esc(v)}" class="${v === on ? 'on' : ''}" aria-pressed="${v === on}">${t}</button>`).join('')}</div>`;
const agendaNo = a => pad2(by('agenda').indexOf(a) + 1);
const agendaLine = () => { const a = agenda(); return a ? `議程 ${agendaNo(a)}　${esc(a.data.title)}` : '議程尚未開始'; };
// 展開的區塊重畫後維持展開
const opened = new Set();
const fold = (key, label, body, cls = '') => `<details class="${cls}" data-k="${esc(key)}"${opened.has(key) ? ' open' : ''}><summary>${label}</summary>${body}</details>`;
document.addEventListener('toggle', e => { const k = e.target.dataset?.k; if (k) opened[e.target.open ? 'add' : 'delete'](k); }, true);
// 附檔和新聞圖片：畫好之後才去拿檔案
const blobs = {};
const blobOf = f => { const a = Uint8Array.from(atob(f.data.split(',')[1] || ''), c => c.charCodeAt(0)); return URL.createObjectURL(new Blob([a], { type: ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'].includes(f.type) ? f.type : 'application/octet-stream' })); };
function paint() {
  document.querySelectorAll('[data-pic]:not([src])').forEach(async el => {
    const k = el.dataset.pic + el.dataset.at;
    try { blobs[k] ||= blobOf(await CD.file(el.dataset.pic)); el.src = blobs[k]; } catch { el.remove(); }
  });
}
// 圖片先在這台電腦縮小再上傳
const shrink = async (file, side, square) => {
  const bmp = await createImageBitmap(file).catch(() => { throw new Error('讀不到這張圖片'); });
  const k = Math.min(1, side / (square ? Math.min : Math.max)(bmp.width, bmp.height)), c = document.createElement('canvas');
  c.width = square ? side : Math.round(bmp.width * k); c.height = square ? side : Math.round(bmp.height * k);
  const s = square ? Math.min(bmp.width, bmp.height) : 0;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  square ? g.drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, side, side) : g.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', .82);
};

/* ---------- 登入：帳號密碼 → 邀請碼 → 代表選國家 ---------- */
// 邀請連結帶著邀請碼；放在 # 後面，不會傳到網站伺服器
const invited = location.hash.match(/^#code=([\w-]{1,60})$/)?.[1];
if (invited) { localStorage.setItem('newsroom.want', invited); history.replaceState(null, '', location.pathname + location.search); }
let signUp = !!invited;
function viewGate() {
  const who = Store.user && `<p class="mute">帳號 ${esc(Store.user)}<button type="button" class="link" data-act="logout">登出</button></p>`;
  $('#view').innerHTML = `<section class="gate"><img src="emblem.png" alt="" width="150">` + (
    !Store.user ? `<h2 class="title">議場新聞系統</h2><p class="sub">阿拉伯國家聯盟首腦理事會</p>
      <form class="card" data-form="sign">${seg('signMode', [['', '登入'], ['1', '註冊']], signUp ? '1' : '').replace('class="seg"', 'class="seg wide"')}
      <label>帳號${signUp ? '<small>英文或數字，至少 3 個字</small>' : ''}<input name="user" required minlength="3" maxlength="30" autocomplete="username" autocapitalize="none" spellcheck="false"></label>
      <label>密碼${signUp ? '<small>至少 8 個字</small>' : ''}<input name="pass" type="password" required minlength="${signUp ? 8 : 1}" maxlength="72" autocomplete="${signUp ? 'new' : 'current'}-password"></label>
      <button class="primary">${signUp ? '註冊並登入' : '登入'}</button></form>`
    : !Store.waiting ? `<h2 class="title">輸入邀請碼</h2>
      <form class="card" data-form="join"><label>邀請碼<input name="code" class="code" required maxlength="40" value="${esc(localStorage.getItem('newsroom.want') || '')}" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>
      <button class="primary">進入房間</button><button type="button" class="link" data-act="openRoom">我是主辦人，開新房間</button></form>${who}`
    : `<h2 class="title">選擇國家</h2><p class="sub">房號 <b class="code">${esc(Store.waiting)}</b></p>
      <form class="card" data-form="country"><label>國家<input name="name" list="countries" required maxlength="40" placeholder="輸入或選擇國家" autocomplete="off"></label>${countryList()}
      <button class="primary">進入會場</button><p class="note">送出後只有主席團可以更改。</p></form>${who}<p><button class="link" data-act="leave">換邀請碼</button></p>`) + '</section>';
}
ACTIONS.signMode = async el => { signUp = !!el.dataset.v; };
ACTIONS.openRoom = async () => {
  if (!confirm('開一個新房間，並由你當總監？')) return;
  CD.close(); await Store.openRoom(); rooms = null;
  tab = 'people'; // 先看到三組邀請碼
  await enter();
};
ACTIONS.logout = async () => { CD.close(); await Store.logout(); items = []; };
ACTIONS.leave = async () => { CD.close(); Store.leave(); items = []; };
SUBMIT.sign = async v => { await Store[signUp ? 'register' : 'login'](v.user, v.pass); signUp = false; await Store.restore(); await enter(); };
SUBMIT.join = async v => { await Store.useCode(v.code); localStorage.removeItem('newsroom.want'); await enter(); };
SUBMIT.country = async v => { await Store.pickCountry(v.name); await enter(); };

/* ---------- 新聞報導 ---------- */
// 一則新聞的進程：submitted 待審 → published 已刊出，或 returned 退回修改。
// 代表只能送審（資料庫也會擋）；記者團和主席團可以直接發布，也可以審稿
const DESK = { name: '記者團', real: '' }, GUEST = '代表供稿';
const DRAFT = { submitted: ['待審', 'orange'], returned: ['退回', 'red'], published: ['已刊出', 'green'] };
const newsPost = (title, body, a = agenda(), date = today()) => ({ form: 'Breaking News', title, body, status: 'published', station: DESK, agendaTitle: a?.data.title || '', agendaId: a?.id || '', date, at: stamp() });
const isLocal = p => p.data.form === '當地報導';
const pubAt = p => p.data.at || p.created_at; // 代表的稿子以通過的時間為準，不是送出的時間
const news = () => by('post').filter(p => isPublished(p) && !isLocal(p)).sort((a, b) => Date.parse(pubAt(a)) - Date.parse(pubAt(b)));
const drafts = () => by('post').filter(p => ['submitted', 'returned'].includes(p.data.status));
const credit = p => p.data.form === GUEST ? seats.find(s => s.id === p.seat)?.name || p.data.from : '';
const dayOf = p => p.data.date ? Timeline.full(p.data.date) : clock(pubAt(p));
const picOf = id => CD.items('pic').filter(x => x.data.post === id && x.data.file).at(-1);
const picture = id => { const p = picOf(id); return p ? `<img class="newspic" data-pic="${esc(p.id)}" data-at="${esc(p.updated_at)}" alt="">` : ''; };
let openNews = '';
const showTools = p => Store.staff ? `<div class="row noprint"><button data-act="writeNews" data-id="${esc(p.id)}">修改</button>${showItem()?.data.show === p.id ? '<button data-act="hideDoc">收起投影</button>' : `<button data-act="showDoc" data-id="${esc(p.id)}">投影</button>`}<button class="link red" data-act="del" data-id="${esc(p.id)}">刪除</button></div>` : '';
const repliesOf = id => by('reply').filter(r => r.data.postId === id);
const speaker = r => seats.find(s => s.id === r.seat)?.name || r.data.from || r.data.station;
const myName = () => Store.seat?.name || (Store.chair ? '主席團' : Store.staff ? '記者團' : '');
function replies(id) {
  const list = repliesOf(id);
  return fold('r' + id, `回應${list.length ? `<b class="num">${list.length}</b>` : ''}`, list.map(r => `<div class="reply"><b>${esc(speaker(r))}</b><span>${esc(r.data.text)}</span>${mine(r) ? `<button class="link red" data-act="del" data-id="${esc(r.id)}">刪除</button>` : ''}</div>`).join('')
    + `<form class="say" data-form="reply" data-id="${esc(id)}"><input name="text" required maxlength="1000" placeholder="回應" aria-label="回應"><button>送出</button></form>`, 'replies noprint');
}
const byline = p => credit(p) ? `<span class="tag blue">${esc(credit(p))}供稿</span>` : '';
VIEWS.feed = () => {
  const list = news().reverse(), lead = list.find(p => p.id === openNews) || list[0], a = agenda(), wait = Store.staff ? drafts().filter(p => p.data.status === 'submitted') : [];
  const places = situation().slice(0, 4), local = by('post').filter(p => isPublished(p) && isLocal(p)).slice(-3).reverse();
  $('#view').innerHTML = head('新聞報導', '', `<button class="primary noprint" data-act="writeNews">寫新聞</button>${Store.staff ? '<button data-act="print" class="noprint">列印</button>' : ''}`)
    + (wait.length ? `<section class="card noprint"><div class="row"><h3>待審稿件</h3><b class="num push">${wait.length}</b></div>${draftRows(wait)}</section>` : '')
    + `<div class="bento">
    <article class="card hero">${lead ? `<div class="row"><span class="breaking">Breaking News</span><span class="tag">模擬</span>${byline(lead)}<span class="mute">${esc(dayOf(lead))}　${esc(lead.data.agendaTitle)}</span></div>
      <h3>${esc(lead.data.title)}</h3>${picture(lead.id)}${lead.data.lead ? `<p class="body">${linkify(lead.data.lead)}</p>` : ''}<div class="body">${linkify(lead.data.body)}</div>${warLine(lead)}${showTools(lead)}${replies(lead.id)}` : '<h3>還沒有新聞</h3>'}</article>
    <section class="card tile noprint"><div class="row"><small>目前議程</small>${more('progress')}</div><b class="figure">${a ? agendaNo(a) : '—'}</b><h3>${a ? esc(a.data.title) : '尚未開始'}</h3>${a ? `<span class="tag ${a === current() ? 'green' : ''}">${a === current() ? '進行中' : '已結束'}</span>` : ''}</section>
    <section class="card tile noprint"><div class="row"><small>正在發言</small>${more('speak', Store.staff ? '查看' : '登記')}</div><div data-live="speaker">${speakerTile()}</div></section>
    <section class="card tile half noprint"><div class="row"><small>目前局勢</small>${more('progress')}</div>${places.length ? stateRows(places) : '<p class="mute">第一個議程結束後更新。</p>'}</section>
    <section class="card tile half noprint"><div class="row"><small>當地媒體</small>${more('media')}</div>${local.map(p => `<button class="headline" data-tab="media"><small style="--c:${outletColor(p)}">${esc(p.data.station.name)}</small>${esc(p.data.title)}</button>`).join('') || '<p class="mute">還沒有報導。</p>'}</section>
    </div>
    ${list.length > 1 ? `<h3 class="sec noprint">所有新聞</h3><div class="grid noprint">${list.map(p => `<button class="card story${p === lead ? ' on' : ''}" data-act="openNews" data-id="${esc(p.id)}"><small>${esc(dayOf(p))}${credit(p) ? `　${esc(credit(p))}供稿` : ''}</small><b>${esc(p.data.title)}</b><span>${esc(String(p.data.lead || p.data.body || '').slice(0, 90))}</span></button>`).join('')}</div>` : ''}`;
};
ACTIONS.openNews = async el => { openNews = el.dataset.id; scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' }); };
SHEETS.news = id => { const p = find(id); return p && { title: esc(p.data.title), body: `<p class="row"><span class="breaking">快訊</span><span class="tag">模擬</span>${byline(p)}<span class="mute">${esc(dayOf(p))}</span></p>${picture(id)}<div class="body read">${linkify(p.data.body)}</div>${warLine(p)}<div class="row gap"><button data-act="readNews" data-id="${esc(id)}">到新聞報導</button></div>` }; };

// 寫新聞、審稿、修改已刊出的，都用同一張表單
ACTIONS.writeNews = async el => openSheet('write', el.dataset.id || '', { from: el.dataset.from || '' });
function newsForm(id = '', from = '', quick = false) {
  const p = find(id), src = CD.find(from), s = src?.data || {}, staff = Store.staff, review = staff && p && !isPublished(p);
  return `<form data-form="news" data-id="${esc(id)}" data-from="${esc(from)}"${quick ? ' data-quick' : ''}>${quick ? warForm(p) : ''}${src && !s.open ? `<p class="note gapb">這是不公開的行動，改寫成外界看得到的結果，不要照抄，也不要寫出是${esc(src.who.join('、'))}做的。</p>` : ''}
    <label>標題<input name="title" required maxlength="120" value="${esc(p ? p.data.title : s.title || '')}"></label>
    <label>內文<textarea name="body" required maxlength="8000" class="tall">${esc(p ? p.data.body : s.text || '')}</textarea></label>
    ${staff ? `<label>新聞日期<input name="date" type="date" required value="${esc(p?.data.date || today())}"></label>
    <label>圖片<small>會自動縮小</small><input name="pic" type="file" accept="image/*"></label>${p && picOf(id) ? '<label class="check"><input type="checkbox" name="nopic"><b>移除現在的圖片</b></label>' : ''}${quick ? '' : warForm(p)}` : ''}
    <div class="row"><button class="primary">${!staff ? (p ? '重新送審' : '送審') : review ? '通過並發布' : p ? '儲存' : '發布'}</button>${!staff && p ? `<button type="button" class="link red" data-act="del" data-id="${esc(id)}">撤回</button>` : ''}</div></form>`;
}
SHEETS.write = (id, o) => {
  const p = find(id);
  if (id && !p) return null;
  const review = Store.staff && p && !isPublished(p), why = p?.data.status === 'returned' ? `<p class="note gapb">${esc(p.data.by || '記者團')}退回：${esc(p.data.reason)}</p>` : '';
  return { title: review ? `審稿　${esc(credit(p))}` : p ? '修改新聞' : o.quick ? '標戰況' : '寫新聞', body: why + newsForm(id, o.from, o.quick)
    + (review ? `${p.data.status === 'submitted' ? `<form class="say" data-form="backNews" data-id="${esc(id)}"><input name="reason" required maxlength="300" placeholder="退回理由" aria-label="退回理由"><button>退回修改</button></form>` : ''}<p class="gap"><button class="link red" data-act="del" data-id="${esc(id)}">刪除稿件</button></p>` : '') };
};
SUBMIT.news = async (v, form) => {
  const id = form.dataset.id, old = id && find(id), a = agenda();
  if (!Store.staff) {
    const data = { form: GUEST, station: { name: myLand(), real: '' }, from: myLand(), agendaTitle: a?.data.title || '', agendaId: a?.id || '', date: today(), ...old?.data, title: v.title, body: v.body, status: 'submitted', reason: '' };
    if (old) await Store.update(id, data, old.data.status); else await Store.add('post', data);
    closeSheet(); toast('已送出，等記者團審核'); return;
  }
  const file = form.elements.pic.files[0], src = form.dataset.from, review = old && !isPublished(old);
  const pic = file && await shrink(file, 1280), oldPic = old && picOf(id), text = { title: v.title, body: v.body, date: v.date, wars: warCheck(form) };
  let post = id;
  // 審稿時只有目前還是同一個狀態才改得動，兩個人同時按只有一個會成功
  if (review) await Store.update(id, { ...old.data, ...text, status: 'published', reason: '', by: myName(), at: stamp() }, old.data.status);
  else if (old) await Store.update(id, { ...old.data, ...text });
  else post = (await Store.add('post', { ...newsPost(v.title, v.body, a, v.date), wars: text.wars })).id;
  if (oldPic && (pic || v.nopic)) await CD.drop(oldPic.id);
  if (pic) await CD.upload(await CD.call('cd_put', { p_room: Store.room, p_kind: 'pic', p_id: null, p: { post } }), { name: 'news.jpg', type: 'image/jpeg', data: pic });
  if (src && CD.find(src)) await CD.call('cd_act', { p_id: src, p_act: 'news', p: { post } });
  closeSheet(); openNews = '';
  toast(old && !review ? '已儲存' : '新聞已發布');
};
SUBMIT.backNews = async (v, form) => {
  const p = find(form.dataset.id);
  await Store.update(p.id, { ...p.data, status: 'returned', reason: v.reason, by: myName() }, 'submitted');
  closeSheet(); toast('已退回');
};
SUBMIT.reply = async (v, form) => { await Store.add('reply', { postId: form.dataset.id, from: myName(), text: v.text }); };

/* ---------- 事件 ---------- */
const formData = form => { const o = {}; for (const [k, v] of new FormData(form)) if (!(v instanceof File)) o[k] = v; return o; };
const many = (form, name) => [...form.querySelectorAll(`[name="${name}"]:checked`)].map(x => x.value);
document.addEventListener('submit', e => {
  e.preventDefault();
  const form = e.target, btn = e.submitter;
  if (btn) btn.disabled = true;
  run(async () => {
    const keep = await SUBMIT[form.dataset.form](formData(form), form, btn);
    if (keep !== 'keep') form.reset();
    refresh(keep !== 'keep');
  }).finally(() => { if (btn) btn.disabled = false; });
});
document.addEventListener('click', e => {
  if (document.body.classList.contains('menu') && !e.target.closest('#side,#dock')) closeMenu();
  const el = e.target.closest('[data-tab],[data-act]');
  if (!el) return;
  const { tab: t, act, id } = el.dataset;
  if (t) { closeSheet(); return go(t); }
  if (act === 'print') return print();
  if (act === 'del') { if (confirm('確定刪除？無法復原。')) run(async () => { await Store.remove(id); refresh(true); }); return; }
  if (act === 'drop') { if (confirm(el.dataset.ask || '確定刪除？無法復原。')) run(async () => { await CD.drop(id); toast('已刪除'); refresh(true); }); return; }
  if (ACTIONS[act]) run(async () => { if (await ACTIONS[act](el) !== 'still') refresh(true); });
});

// 網站更新後，開著的頁面自動換成新版；正在填寫時先不動。改版時把 index.html 與 chair.html 裡的 ?v= 一起換掉
const VERSION = new URL(document.querySelector('script[src^="app.js"]').src).searchParams.get('v') || '';
async function checkVersion() {
  if (window.DEMO || !VERSION || document.visibilityState !== 'visible') return;
  try {
    const live = (await (await fetch('index.html', { cache: 'no-store' })).text()).match(/app\.js\?v=([\w-]+)/)?.[1];
    if (!live || live === VERSION || sessionStorage.getItem('newsroom.ver') === live) return;
    if (job) return; // 推演跑到一半不換
    if (tab === 'floor' ? !floorIdle() : typing('#view') || typing('#sheet')) return;
    sessionStorage.setItem('newsroom.ver', live); // 同一版只換一次，避免一直重新整理
    location.reload();
  } catch { /* 斷線時下次再試 */ }
}
setInterval(checkVersion, 120000);
document.addEventListener('visibilitychange', checkVersion);
