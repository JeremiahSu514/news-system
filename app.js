const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const color = c => /^#[0-9a-f]{6}$/i.test(c) ? c : '#888888';
const opts = (list, sel) => list.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}"${v === sel ? ' selected' : ''}>${esc(t)}</option>`; }).join('');

const TYPES = { C: '商業媒體', S: '國營／國家資助', P: '公共媒體', I: '獨立／非營利' };
const MEDIA = window.MEDIA_RAW.trim().split('\n').map(l => {
  const [name, cc, type, lang, domain, note, award] = l.split('|');
  return { name, cc, type, lang, domain, note, award };
});
const country = cc => (window.COUNTRIES[cc] || [cc, '其他'])[0];
const region = cc => (window.COUNTRIES[cc] || [cc, '其他'])[1];

const FRAMEWORKS = {
  '模擬國會（立法程序）': ['提案／一讀', '委員會審查', '黨團協商', '二讀（逐條討論）', '三讀表決', '公布／覆議'],
  '模擬國會（總質詢）': ['施政報告', '質詢', '答詢', '臨時提案', '決議'],
  '模擬聯合國': ['確立議程', '正式發言', '有主持核心磋商', '自由磋商', '工作文件', '決議草案與修正案', '實質性表決']
};

// 新聞形式。欄位：[鍵, 標籤, 類型(省略=單行, a=多行), 必填]
const FORMS = {
  '簡訊': [['body', '快速報導剛發生的重要事件', 'a', 1]],
  '前瞻性報導': [['lead', '導言', 'a', 1], ['body', '分析接下來可能的發展', 'a', 1], ['sources', '消息來源', 'a', 1]],
  '深度報導': [['lead', '導言', 'a', 1], ['body', '內文', 'a', 1], ['sources', '消息來源', 'a', 1]],
  '社論': [['stance', '本台立場', '', 1], ['body', '論述', 'a', 1]],
  '社會評論': [['author', '評論人', '', 1], ['body', '評論內容', 'a', 1]],
  '人物專訪': [['guest', '受訪者', '', 1], ['body', '訪談問答（Q：／A：）', 'a', 1]],
  '記者會提問': [['target', '提問對象', '', 1], ['body', '問題', 'a', 1]],
  '民意調查': [['question', '題目', '', 1], ['options', '選項與百分比（每行一個，例：支持 45）', 'a', 1], ['sample', '樣本數與調查方式', '', 1]],
  '事實查核': [['claim', '待查核言論', 'a', 1], ['speaker', '發言者', '', 1], ['verdict', '查核結果', ['正確', '部分正確', '錯誤', '證據不足'], 1], ['body', '查核依據', 'a', 1]],
  '更正啟事': [['target', '更正哪一則報導', '', 1], ['body', '更正內容', 'a', 1]]
};

let items = [], tab = 'agenda', myStation = localStorage.getItem('newsroom.station') || '';
const by = kind => items.filter(i => i.kind === kind);
const find = id => items.find(i => i.id === id);
const agenda = () => by('agenda').at(-1);
const isPublished = p => (p.data.status || 'published') === 'published';
// 與資料庫規則一致：已發布的稿件只有記者團和主席能刪
const locked = p => isPublished(p) || p.data.status === 'chair_review';
const mine = i => Store.chair || (Store.staff && i.data.status !== 'chair_review') || (Store.own(i) && !(i.kind === 'post' && locked(i)));
// 固定帳號的代表可以直接用代表團身分發言
const stations = () => [...(Store.seat && !Store.chair ? [{ id: 'seat', data: { name: Store.seat.name, color: '#141a2e', type: '代表團', country: Store.seat.name, stance: '以代表團身分發表', real: '' } }] : []),
  ...by('station').filter(i => Store.own(i))];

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

const TABS = [['agenda', '議場'], ['feed', '新聞牆'], ['compose', '編輯台'], ['review', '審稿'], ['crisis', '危機與局勢'], ['ai', 'AI 推演'], ['announce', '公告'], ['notes', '紙條'], ['presscon', '記者會'], ['info', '會務'], ['stations', '我的新聞台'], ['media', '全球媒體庫']];
function render() {
  document.body.classList.toggle('inside', !Store.online || !!Store.room);
  document.body.classList.toggle('on-floor', tab === 'floor' && (!Store.online || !!Store.room));
  floorFollow();
  $('#session').innerHTML = !Store.online ? '單機模式' : Store.room
    ? `房間 ${esc(Store.room)}・${{ chair: Store.main ? '主席' : '共同主席', press: '記者團', member: '代表' }[Store.role]}${Store.seat ? '・' + esc(Store.seat.name) : ''}<button data-act="leave">登出</button>` : '尚未登入';
  if (Store.online && !Store.room) { $('#tabs').innerHTML = ''; return viewJoin(); }
  if (!Store.staff && ['solo', 'review', 'ai'].includes(tab)) tab = 'agenda';
  VIEWS[tab]();
  renderTabs();
  slide();
}
function renderTabs() {
  $('#tabs').innerHTML = TABS.filter(([k]) => k === 'accounts' ? Store.online && Store.main : Store.staff || !['solo', 'review', 'ai'].includes(k))
    .map(([k, t]) => { const n = window.badge?.(k); return `<button class="${k === tab ? 'on' : ''}" data-tab="${k}">${t}${n ? `<span class="dot">${n}</span>` : ''}</button>`; }).join('');
}

function viewJoin() {
  $('#view').innerHTML = `<form class="card" data-form="join" style="max-width:420px;margin:auto"><h2>登入</h2>
  <label>帳號<input name="code" required minlength="4" maxlength="44" autocomplete="username" autocapitalize="none"></label>
  <label>密碼<input name="key" type="password" autocomplete="current-password"></label>
  <button class="primary">進入</button></form>`;
}

/* ---------- 議場 ---------- */
function viewAgenda() {
  const a = agenda();
  const d = a?.data;
  const current = d ? `<div class="card"><div class="mute">${esc(d.framework)}</div><h3>${esc(d.title)}</h3>
    <p class="body">${esc(d.summary)}</p>
    <div class="row">${(FRAMEWORKS[d.framework] || []).map(s => `<span class="stage ${s === d.stage ? 'on' : ''}">${esc(s)}</span>`).join('')}</div>
    <p class="row"><button class="primary" data-tab="compose">撰寫相關新聞</button>
    <a href="https://news.google.com/search?q=${encodeURIComponent(d.keywords || d.title)}&hl=zh-TW&gl=TW&ceid=TW:zh-Hant" target="_blank" rel="noopener">看現實中的相關新聞 ↗</a></p></div>`
    : '<div class="card">主席尚未設定議案。</div>';
  const control = !Store.chair ? '' : `<div>
    ${Store.online && Store.main ? `<form class="card" data-form="press"><h2>主席：記者團密碼</h2><label>至少 8 字，交給記者團登入用。重設後記者需重新加入<input name="key" type="password" required minlength="8"></label><button>設定</button></form>` : ''}
    ${a ? `<form class="card" data-form="stage"><h2>主席：推進程序</h2><label>目前階段<select name="stage">${opts(FRAMEWORKS[d.framework] || [], d.stage)}</select></label><button>更新階段</button></form>` : ''}
    <form class="card" data-form="agenda"><h2>主席：提出新議案</h2>
    <label>討論框架<select name="framework">${opts(Object.keys(FRAMEWORKS))}</select></label>
    <label>議案名稱<input name="title" required maxlength="120"></label>
    <label>議案摘要與爭點<textarea name="summary" required maxlength="3000"></textarea></label>
    <label>現實新聞搜尋關鍵字（選填）<input name="keywords" maxlength="80"></label>
    <button class="primary">公布議案</button></form></div>`;
  $('#view').innerHTML = `<div class="cols">${control || '<div></div>'}<div>${current}</div></div>`;
}

/* ---------- 新聞牆 ---------- */
let feedFilter = { agenda: '', form: '', station: '', q: '' };
function postBody(p) {
  const d = p.data, f = FORMS[d.form] || FORMS['簡訊'];
  if (d.form === '民意調查') {
    const bars = String(d.options).split('\n').filter(x => x.trim()).map(line => {
      const n = Math.min(100, Math.max(0, parseFloat((line.match(/([\d.]+)\s*%?\s*$/) || [])[1]) || 0));
      return `<div>${esc(line)}<div class="bar" style="width:${n}%"></div></div>`;
    }).join('');
    return `<p><b>${esc(d.question)}</b></p>${bars}<p class="mute">${esc(d.sample)}</p>`;
  }
  return f.map(([k, label]) => d[k] ? `<div class="body">${k === 'body' ? '' : `<span class="tag">${esc(label.split('（')[0])}</span> `}${esc(d[k])}</div>` : '').join('');
}
function postCard(p) {
  const d = p.data, s = d.station;
  const replies = by('reply').filter(r => r.data.postId === p.id);
  return `<article class="card post" style="--c:${color(s.color)}">
    <div class="row">${d.headline ? '<span class="tag head">頭條</span>' : ''}<b>${s.real ? '【模擬】' : ''}${esc(s.name)}</b><span class="tag">${esc(d.form)}</span><span class="mute">${esc(d.no)}</span><span class="mute">${esc(new Date(p.created_at).toLocaleString('zh-TW'))}</span></div>
    <h3>${esc(d.title)}</h3><div class="mute">議案：${esc(d.agendaTitle || '—')}　階段：${esc(d.stage || '—')}</div>
    ${postBody(p)}
    ${s.real ? `<div class="disclaimer">模擬內容，非「${esc(s.real)}」之實際報導，亦未獲其授權。</div>` : ''}
    ${replies.map(r => `<div class="reply"><b>${esc(r.data.station)}</b>〔${esc(r.data.type)}〕${esc(r.data.text)}${mine(r) ? ` <button class="noprint" data-act="del" data-id="${esc(r.id)}">刪</button>` : ''}</div>`).join('')}
    <form class="row noprint" data-form="reply" data-id="${esc(p.id)}" style="margin-top:8px">
      <select name="type" style="width:auto">${opts(['回應', '反駁', '追問', '聲明', '讀者投書'])}</select>
      <input name="text" required maxlength="1000" placeholder="以目前的新聞台身分回應" style="flex:1;width:auto">
      <button>送出</button>${Store.staff ? `<button type="button" data-act="headline" data-id="${esc(p.id)}">${d.headline ? '撤下頭條' : '設為頭條'}</button>` : ''}${mine(p) ? `<button type="button" data-act="del" data-id="${esc(p.id)}">刪除報導</button>` : ''}
    </form></article>`;
}
function feedList() {
  const q = feedFilter.q.trim().toLowerCase();
  const posts = by('post').filter(p => isPublished(p) && (!q || [p.data.title, p.data.body, p.data.lead, p.data.claim, p.data.no, p.data.station.name].join(' ').toLowerCase().includes(q)) && (!feedFilter.agenda || p.data.agendaTitle === feedFilter.agenda)
    && (!feedFilter.form || p.data.form === feedFilter.form) && (!feedFilter.station || p.data.station.name === feedFilter.station)).reverse()
    .sort((a, b) => (b.data.headline ? 1 : 0) - (a.data.headline ? 1 : 0));
  $('#posts').innerHTML = posts.map(postCard).join('') || '<div class="card">沒有符合的報導。</div>';
}
function viewFeed() {
  const uniq = f => [...new Set(by('post').filter(isPublished).map(f).filter(Boolean))];
  $('#view').innerHTML = `<div class="filters noprint">
    <input data-q placeholder="搜尋標題、內文或編號" value="${esc(feedFilter.q)}">
    <select data-feed="agenda">${opts([['', '所有議案'], ...uniq(p => p.data.agendaTitle)], feedFilter.agenda)}</select>
    <select data-feed="form">${opts([['', '所有形式'], ...Object.keys(FORMS)], feedFilter.form)}</select>
    <select data-feed="station">${opts([['', '所有新聞台'], ...uniq(p => p.data.station.name)], feedFilter.station)}</select>
    ${stations().length ? `<select data-me title="回應身分">${opts(stations().map(s => [s.id, '回應身分：' + s.data.name]), myStation)}</select>` : ''}
    <button data-act="print">列印／存成 PDF</button></div>
    <div id="posts"></div>`;
  feedList();
}

/* ---------- 編輯台 ---------- */
let formName = '簡訊', editingId = '';
function myDrafts() {
  const list = by('post').filter(p => Store.own(p) && !isPublished(p)).reverse();
  return list.length ? `<h2>我的稿件</h2>` + list.map(p => `<div class="reply"><span class="tag">${STATUS[p.data.status]}</span> ${esc(p.data.title)}
    ${p.data.note && p.data.status === 'returned' ? `<div class="disclaimer">退回理由：${esc(p.data.note)}</div>` : ''}
    ${locked(p) ? '' : `<div class="row"><button data-act="edit" data-id="${esc(p.id)}">修改</button><button data-act="del" data-id="${esc(p.id)}">刪除</button></div>`}</div>`).join('') : '';
}
function viewCompose() {
  const list = stations();
  if (!list.length) { $('#view').innerHTML = `<div class="card">請先建立新聞台。<p class="row"><button data-tab="stations">自訂新聞台</button><button data-tab="media">從現實媒體挑選</button></p></div>`; return; }
  if (!list.some(s => s.id === myStation)) myStation = list[0].id;
  const s = list.find(x => x.id === myStation).data, a = agenda();
  $('#view').innerHTML = `<div class="cols"><div class="card"><h2>${esc(s.name)}</h2>
    <p class="mute">${esc(s.country)}・${esc(s.type)}</p><p>${esc(s.stance)}</p>
    ${s.domain && a ? `<p><a href="https://news.google.com/search?q=${encodeURIComponent((a.data.keywords || a.data.title) + ' site:' + s.domain)}&hl=zh-TW&gl=TW&ceid=TW:zh-Hant" target="_blank" rel="noopener">查這家媒體對本議案的真實報導 ↗</a></p>` : ''}
    <p class="mute">目前議案：${a ? esc(a.data.title + '（' + a.data.stage + '）') : '未設定'}</p>${myDrafts()}</div>
    <form class="card" data-form="post">
    <label>發稿新聞台<select data-me>${opts(list.map(x => [x.id, x.data.name]), myStation)}</select></label>
    <label>新聞形式<select data-formname>${opts(Object.keys(FORMS), formName)}</select></label>
    <label>標題<input name="title" required maxlength="120"></label>
    ${FORMS[formName].map(([k, label, type, req]) => `<label>${esc(label)}${Array.isArray(type) ? `<select name="${k}">${opts(type)}</select>`
      : type === 'a' ? `<textarea name="${k}" ${req ? 'required' : ''} maxlength="8000"></textarea>` : `<input name="${k}" ${req ? 'required' : ''} maxlength="300">`}</label>`).join('')}
    <div class="row"><button class="primary" value="submitted">${Store.staff ? '直接發布' : '送交記者團審核'}</button><button value="draft">存成草稿</button></div></form></div>`;
  const editing = find(editingId);
  if (editing && editing.data.form === formName) {
    for (const [k, v] of Object.entries(editing.data)) { const f = $(`[data-form=post] [name="${k}"]`); if (f && typeof v === 'string') f.value = v; }
  }
}

/* ---------- 新聞台 ---------- */
let preset = null;
function viewStations() {
  const p = preset || {};
  $('#view').innerHTML = `<div class="cols"><form class="card" data-form="station">
    <h2>${p.real ? '扮演現實媒體' : '自訂新聞台'}</h2>
    ${p.real ? `<p class="mute">以「${esc(p.real)}」的現實背景扮演。<button type="button" data-act="clearPreset">改為自訂</button></p>` : ''}
    <label>台名<input name="name" required maxlength="60" value="${esc(p.real || '')}"></label>
    <label>所在國家<input name="country" required maxlength="40" value="${esc(p.country || '')}"></label>
    <label>媒體類型<select name="type">${opts(Object.values(TYPES), p.type)}</select></label>
    <label>編輯立場、受眾與背景<textarea name="stance" required maxlength="1000">${esc(p.stance || '')}</textarea></label>
    <label>代表色<input type="color" name="color" value="#8a1c2b"></label>
    <button class="primary">建立</button></form>
    <div>${stations().reverse().map(s => `<div class="card post" style="--c:${color(s.data.color)}"><h3>${esc(s.data.name)}</h3>
      <div class="row"><span class="tag">${s.data.real ? '現實脈絡' : '自訂'}</span><span class="tag">${esc(s.data.type)}</span><span class="mute">${esc(s.data.country)}</span></div>
      <p class="body">${esc(s.data.stance)}</p><button data-act="use" data-id="${esc(s.id)}">用這台發稿</button> <button data-act="del" data-id="${esc(s.id)}">刪除</button></div>`).join('') || '<div class="card">還沒有新聞台。</div>'}</div></div>`;
}

/* ---------- 媒體庫 ---------- */
let mf = { q: '', region: '', cc: '', type: '', award: false };
function mediaResults() {
  const q = mf.q.trim().toLowerCase();
  const list = MEDIA.filter(m => (!q || [m.name, m.note, m.domain, country(m.cc), m.lang].join(' ').toLowerCase().includes(q))
    && (!mf.region || region(m.cc) === mf.region) && (!mf.cc || m.cc === mf.cc) && (!mf.type || m.type === mf.type) && (!mf.award || m.award));
  $('#results').innerHTML = `<p class="mute">符合 ${list.length}／${MEDIA.length} 家</p><div class="grid">${list.map(m => `<div class="card"><h3>${esc(m.name)}</h3>
    <div class="row"><span class="tag">${esc(country(m.cc))}</span><span class="tag">${TYPES[m.type]}</span></div>
    <div class="mute">${esc(m.note)}｜${esc(m.lang)}</div>${m.award ? `<div><span class="tag award" style="white-space:normal">${esc(m.award)}</span></div>` : ''}
    <p class="row"><button data-act="play" data-i="${MEDIA.indexOf(m)}">扮演</button><a href="https://${esc(m.domain)}" target="_blank" rel="noopener">官網 ↗</a></p></div>`).join('')}</div>`;
}
function viewMedia() {
  const regions = [...new Set(Object.values(window.COUNTRIES).map(c => c[1]))];
  const ccs = Object.keys(window.COUNTRIES).filter(c => MEDIA.some(m => m.cc === c) && (!mf.region || region(c) === mf.region));
  $('#view').innerHTML = `<div class="filters">
    <input data-mf="q" placeholder="搜尋媒體、國家、語言" value="${esc(mf.q)}">
    <select data-mf="region">${opts([['', '所有地區'], ...regions], mf.region)}</select>
    <select data-mf="cc">${opts([['', '所有國家'], ...ccs.map(c => [c, country(c)])], mf.cc)}</select>
    <select data-mf="type">${opts([['', '所有類型'], ...Object.entries(TYPES)], mf.type)}</select>
    <label><input type="checkbox" data-mf="award" style="width:auto" ${mf.award ? 'checked' : ''}> 只看有獎項紀錄</label></div>
    <div id="results"></div>
    <div class="card" style="margin-top:12px"><h2>清單裡找不到？線上查 Wikidata</h2>
    
    <button data-act="wikidata">搜尋所選國家的更多媒體</button><div id="wd"></div></div>`;
  mediaResults();
}

async function wikidata() {
  const cc = mf.cc;
  if (!cc || cc === 'XX') return toast('請先選一個國家');
  const out = $('#wd'); out.textContent = '查詢中…';
  const q = `SELECT ?m ?mLabel (SAMPLE(?site) AS ?web) (MAX(?links) AS ?n) WHERE {
    ?c wdt:P297 "${cc}". VALUES ?t { wd:Q11032 wd:Q1110794 wd:Q2001305 wd:Q1616075 wd:Q192283 wd:Q1153191 }
    ?m wdt:P31 ?t; wdt:P17 ?c; wikibase:sitelinks ?links. FILTER NOT EXISTS { ?m wdt:P576 ?end }
    OPTIONAL { ?m wdt:P856 ?site } SERVICE wikibase:label { bd:serviceParam wikibase:language "zh-tw,zh-hant,zh,en,mul". }
  } GROUP BY ?m ?mLabel ORDER BY DESC(?n) LIMIT 200`;
  try {
    const r = await fetch('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q), { headers: { Accept: 'application/sparql-results+json' } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    wdRows = (await r.json()).results.bindings.map(b => ({ name: b.mLabel.value, web: b.web?.value || b.m.value, cc }));
    out.innerHTML = `<p class="mute">${esc(country(cc))}：${wdRows.length} 筆</p>` + wdRows.map((m, i) => `<div class="row"><button data-act="playWd" data-i="${i}">扮演</button><a href="${esc(/^https?:\/\//.test(m.web) ? m.web : '#')}" target="_blank" rel="noopener">${esc(m.name)}</a></div>`).join('');
  } catch (e) { out.textContent = '查詢失敗（' + e.message + '），請稍後再試。'; }
}
let wdRows = [];

const VIEWS = { agenda: viewAgenda, feed: viewFeed, compose: viewCompose, stations: viewStations, media: viewMedia };

/* ---------- 事件 ---------- */
const ACTIONS = {
  async edit(el) { const p = find(el.dataset.id); editingId = p.id; formName = FORMS[p.data.form] ? p.data.form : '簡訊'; },
  async headline(el) {
    const p = find(el.dataset.id), on = !p.data.headline;
    if (on) for (const o of by('post').filter(x => x.data.headline)) await Store.update(o.id, { ...o.data, headline: false });
    await Store.update(p.id, { ...p.data, headline: on });
  }
};
const SUBMIT = {
  async join(v) { await Store.join(v.code.trim(), v.key); },
  async agenda(v) { await Store.add('agenda', { ...v, stage: FRAMEWORKS[v.framework][0] }); await floorTopic(v.title); toast('議案已公布'); },
  async stage(v) { const a = agenda(); await Store.update(a.id, { ...a.data, stage: v.stage }); toast('階段已更新'); },
  async station(v) {
    const item = await Store.add('station', { ...v, real: preset?.real || '', domain: preset?.domain || '' });
    setStation(item.id); preset = null; tab = 'compose'; toast('新聞台已建立');
  },
  async press(v) { await Store.setPressKey(v.key); toast('記者團密碼已設定'); },
  async post(v, form, btn) {
    const s = stations().find(x => x.id === myStation)?.data, a = agenda()?.data;
    if (!s) throw new Error('找不到新聞台');
    const status = btn?.value === 'draft' ? 'draft' : Store.staff ? 'published' : 'submitted';
    const data = { ...v, form: formName, status, station: { name: s.name, color: s.color, real: s.real }, agendaTitle: a?.title || '', stage: a?.stage || '' };
    const old = find(editingId);
    if (old && !locked(old)) await Store.update(old.id, data); else await Store.add('post', data);
    editingId = '';
    if (status === 'published') tab = 'feed';
    toast({ draft: '草稿已儲存', submitted: '已送審', published: '已發布' }[status]);
  },
  async reply(v, form) {
    const s = stations().find(x => x.id === myStation) || stations()[0];
    if (!s) throw new Error('請先建立新聞台');
    await Store.add('reply', { ...v, postId: form.dataset.id, station: (s.data.real ? '【模擬】' : '') + s.data.name });
  }
};
function setStation(id) { myStation = id; localStorage.setItem('newsroom.station', id); }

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
  const { tab: t, act, id, i } = el.dataset;
  if (t) return go(t);
  if (ACTIONS[act]) return run(async () => { await ACTIONS[act](el); await refresh(true); });
  if (act === 'leave') { Store.leave(); items = []; render(); }
  if (act === 'print') print();
  if (act === 'use') { setStation(id); go('compose'); }
  if (act === 'clearPreset') { preset = null; render(); }
  if (act === 'play') {
    const m = MEDIA[i];
    preset = { real: m.name, domain: m.domain, country: country(m.cc), type: TYPES[m.type],
      stance: `${m.note}。主要語言：${m.lang}。${m.award ? '獎項紀錄：' + m.award + '。' : ''}\n（請補充你研究到的編輯立場）` };
    go('stations');
  }
  if (act === 'playWd') {
    const m = wdRows[i];
    let domain = ''; try { const h = new URL(m.web).hostname; if (!h.endsWith('wikidata.org')) domain = h.replace(/^www\./, ''); } catch {}
    preset = { real: m.name, domain, country: country(m.cc), stance: '' };
    go('stations');
  }
  if (act === 'wikidata') wikidata();
  if (act === 'del' && confirm('確定刪除？無法復原。')) run(async () => { await Store.remove(id); await refresh(true); });
});

document.addEventListener('input', e => {
  const d = e.target.dataset;
  if (d.mf === 'q') { mf.q = e.target.value; mediaResults(); }
  if (d.q !== undefined) { feedFilter.q = e.target.value; feedList(); }
});
document.addEventListener('change', e => {
  const el = e.target, d = el.dataset;
  if (d.mf && d.mf !== 'q') {
    mf[d.mf] = el.type === 'checkbox' ? el.checked : el.value;
    if (d.mf === 'region') { mf.cc = ''; viewMedia(); } else mediaResults();
  }
  if (d.feed) { feedFilter[d.feed] = el.value; viewFeed(); }
  if (d.me !== undefined || d.formname !== undefined) {
    // 切換新聞台或形式時保留已打的內容
    const form = el.closest('form');
    const typed = form ? Object.fromEntries(new FormData(form)) : {};
    if (d.me !== undefined) setStation(el.value); else formName = el.value;
    if (tab === 'compose') {
      viewCompose();
      for (const [k, v] of Object.entries(typed)) { const f = $(`[data-form=post] [name="${k}"]`); if (f) f.value = v; }
    }
  }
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
