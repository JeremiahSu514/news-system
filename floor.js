// 文件中心、主持台、投影畫面。在 community.js 之前載入。
TABS.push(['floor', '主持台'], ['docs', '文件']);
const ORDER = ['floor', 'docs', 'solo', 'feed', 'crisis', 'notes', 'announce', 'review', 'compose', 'presscon', 'ai', 'agenda', 'info', 'stations', 'media', 'accounts'];
TABS.sort((a, b) => ORDER.indexOf(a[0]) - ORDER.indexOf(b[0]));
tab = 'floor';

/* ========== 文件中心 ========== */
const DOC_TYPES = ['背景文件', '議事規則', '立場文件', '工作文件', '決議草案', '修正案'];
const DELEGATE_TYPES = ['立場文件', '工作文件', '決議草案', '修正案'];
const DOC_STATUS = { submitted: '待審', returned: '退回', approved: '已公開' };
const MAX_FILE = 2 * 1024 * 1024;
let docType = '', openDoc = '', fileUrl = {};

const safeLink = u => /^https:\/\//i.test(u || '') ? u : '';
// 只有 PDF 和圖片在頁面內預覽，其他一律下載，避免上傳的網頁檔在本站執行
function toBlobUrl(f) {
  const bytes = Uint8Array.from(atob(f.data.split(',')[1] || ''), c => c.charCodeAt(0));
  const type = ['application/pdf', 'image/png', 'image/jpeg'].includes(f.type) ? f.type : 'application/octet-stream';
  return { url: URL.createObjectURL(new Blob([bytes], { type })), type, name: f.name };
}
async function loadFile(id) {
  if (!fileUrl[id]) {
    const f = await Store.getFile(id);
    if (!f) throw new Error('找不到檔案');
    fileUrl[id] = toBlobUrl(f);
  }
  return fileUrl[id];
}
function fileHtml(id) {
  const f = fileUrl[id];
  if (!f) return '<p class="mute">檔案載入中…</p>';
  const dl = `<p><a href="${f.url}" download="${esc(f.name)}">下載 ${esc(f.name)}</a></p>`;
  if (f.type === 'application/pdf') return `<iframe class="pdf" src="${f.url}#toolbar=0&navpanes=0&view=FitH" title="${esc(f.name)}"></iframe>${dl}`;
  return (f.type.startsWith('image/') ? `<img class="docimg" src="${f.url}" alt="${esc(f.name)}">` : '') + dl;
}
const docBody = d => `${d.text ? `<div class="doctext">${linkify(d.text)}</div>` : ''}
  ${safeLink(d.link) ? `<p><a href="${esc(d.link)}" target="_blank" rel="noopener">開啟連結 ↗</a></p>` : ''}`;

VIEWS.docs = () => {
  const all = by('doc');
  const list = all.filter(x => !docType || x.data.type === docType).slice().reverse();
  const types = Store.staff ? DOC_TYPES : DELEGATE_TYPES;
  const open = all.find(x => x.id === openDoc);
  const card = x => {
    const d = x.data, own = Store.own(x) && d.status !== 'approved';
    return `<article class="card"><div class="row"><span class="tag">${esc(d.type)}</span>${d.no ? `<b>${esc(d.no)}</b>` : ''}<span class="tag">${DOC_STATUS[d.status]}</span><span class="mute">${esc(d.country)}　${esc(time(x.created_at))}</span></div>
      <h3>${esc(d.title)}</h3>${d.reason && d.status === 'returned' ? `<div class="disclaimer">退回理由：${esc(d.reason)}</div>` : ''}
      <div class="row"><button class="primary" data-act="openDoc" data-id="${esc(x.id)}">${openDoc === x.id ? '收合' : '閱讀'}</button>
      ${Store.staff && d.status === 'approved' ? `<button data-act="showDoc" data-id="${esc(x.id)}">投影</button>` : ''}
      ${Store.staff && d.status !== 'approved' ? `<button data-act="passDoc" data-id="${esc(x.id)}">通過公開</button><button data-act="backDoc" data-id="${esc(x.id)}">退回</button>` : ''}
      ${Store.staff || own ? `<button data-act="del" data-id="${esc(x.id)}">刪除</button>` : ''}</div>
      ${openDoc === x.id ? `<div class="docview">${docBody(d)}${d.file ? fileHtml(x.id) : ''}</div>` : ''}</article>`;
  };
  $('#view').innerHTML = `<div class="cols"><form class="card" data-form="doc"><h2>${Store.staff ? '上傳文件' : '繳交文件'}</h2>
    <label>類型<select name="type">${opts(types)}</select></label>
    <label>標題<input name="title" required maxlength="150"></label>
    <label>國家／起草國<input name="country" maxlength="200" value="${esc(Store.seat?.name || '')}"></label>
    <label>內文<textarea name="text" maxlength="15000"></textarea></label>
    <label>檔案（PDF、圖片或 Word，2 MB 以內）<input name="file" type="file" accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"></label>
    <label>或貼連結（https）<input name="link" type="url" maxlength="500"></label>
    <button class="primary">送出</button></form>
    <div><div class="row chips">${['', ...DOC_TYPES].map(t => `<button data-act="docType" data-v="${t}" class="${docType === t ? 'primary' : ''}">${t || '全部'}</button>`).join('')}</div>
    ${list.map(card).join('') || '<div class="card">目前沒有文件。</div>'}</div></div>`;
  if (open?.data.file && !fileUrl[openDoc]) run(async () => { await loadFile(openDoc); render(); });
};

const readFile = f => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(new Error('讀取檔案失敗')); r.readAsDataURL(f); });
function nextNo(type) {
  const prefix = { '工作文件': 'WP', '決議草案': 'DR', '修正案': 'A' }[type];
  if (!prefix) return '';
  const used = by('doc').map(x => String(x.data.no || '')).filter(n => n.startsWith(prefix + ' ')).map(n => Number(n.slice(prefix.length + 1)) || 0);
  return `${prefix} ${Math.max(0, ...used) + 1}`;
}
SUBMIT.doc = async (v, form) => {
  const file = form.elements.file.files[0];
  if (!v.text?.trim() && !v.link?.trim() && !file) throw new Error('請填內文、貼連結或選檔案');
  if (file && file.size > MAX_FILE) throw new Error('檔案超過 2 MB，請壓縮或改貼雲端連結');
  if (v.link && !safeLink(v.link)) throw new Error('連結必須是 https 開頭');
  const status = Store.staff ? 'approved' : 'submitted';
  const data = { type: v.type, title: v.title, country: Store.seat?.name || v.country, text: v.text || '', link: v.link || '', status,
    no: status === 'approved' ? nextNo(v.type) : '', file: file ? { name: file.name.slice(0, 120), size: file.size } : null };
  const item = await Store.add('doc', data);
  if (file) {
    try { await Store.addFile(item.id, { name: data.file.name, type: file.type, data: await readFile(file) }); }
    catch (e) { await Store.remove(item.id); throw e; }
  }
  toast(status === 'approved' ? '文件已公開' : '已送出，等主席審核');
};
ACTIONS.docType = async el => { docType = el.dataset.v; };
ACTIONS.openDoc = async el => { openDoc = openDoc === el.dataset.id ? '' : el.dataset.id; };
ACTIONS.passDoc = async el => {
  const x = find(el.dataset.id);
  await Store.update(x.id, { ...x.data, status: 'approved', no: x.data.no || nextNo(x.data.type), reason: '' });
};
ACTIONS.backDoc = async el => {
  const reason = prompt('退回理由');
  if (reason === null) return;
  const x = find(el.dataset.id);
  await Store.update(x.id, { ...x.data, status: 'returned', reason: reason.slice(0, 300) });
};

/* ========== 主持台 ========== */
const MODES = { idle: '會議進行中', gsl: '正式發言', mod: '有主持核心磋商', unmod: '自由磋商', vote: '表決', break: '休會' };
const MOTIONS = [
  ['有主持核心磋商', '簡單多數'], ['自由磋商', '簡單多數'], ['引介工作文件', '簡單多數'], ['引介決議草案', '簡單多數'],
  ['結束辯論進入表決', '三分之二'], ['暫停會議', '簡單多數'], ['結束會議', '簡單多數']
];
const floorItem = () => by('floor').at(-1);
const floor = () => ({ mode: 'idle', topic: '', speakers: [], current: '', per: 90, roll: {}, motions: [], vote: null, timer: null, speakerTimer: null, show: '',
  countries: (desk.countries || '').split(/[,，、\n]/).map(x => x.trim()).filter(Boolean), ...floorItem()?.data });
async function setFloor(patch) {
  const next = { ...floor(), ...patch }, old = floorItem();
  if (old) await Store.update(old.id, next); else await Store.add('floor', next);
  await refresh(false);
}
const newTimer = sec => ({ total: sec, left: sec, ends: null });
const leftOf = t => !t ? 0 : t.ends ? Math.max(0, (Date.parse(t.ends) - Date.now()) / 1000) : t.left;
const clock = s => `${Math.floor(Math.ceil(s) / 60)}:${String(Math.ceil(s) % 60).padStart(2, '0')}`;
const clockHtml = (key, t, cls = '') => t ? `<span class="clock ${cls}" data-clock="${key}">${clock(leftOf(t))}</span>` : '';
const present = f => f.countries.filter(c => f.roll[c]);
const tally = v => ({ yes: Object.values(v.by).filter(x => x === 'yes').length, no: Object.values(v.by).filter(x => x === 'no').length, abs: Object.values(v.by).filter(x => x === 'abs').length });
function passed(v) {
  const { yes, no } = tally(v);
  return v.rule === '三分之二' ? yes > 0 && yes * 3 >= (yes + no) * 2 : yes > no;
}

// 投影與代表看到的同一塊畫面：只放公開資訊
function stageHtml(f) {
  const a = agenda()?.data, shown = find(f.show);
  const crisis = by('crisis').filter(c => c.data.status === 'active');
  const news = by('post').filter(isPublished).sort((x, y) => (y.data.headline ? 1 : 0) - (x.data.headline ? 1 : 0) || Date.parse(y.created_at) - Date.parse(x.created_at))[0];
  const v = f.vote, t = v && tally(v);
  return `<div class="stage-head"><b>${esc(a?.title || '尚未設定議案')}</b><span>${esc(MODES[f.mode])}${f.topic ? '　' + esc(f.topic) : ''}</span>
      <span>出席 ${present(f).length}　簡單多數 ${Math.floor(present(f).length / 2) + 1}　三分之二 ${Math.ceil(present(f).length * 2 / 3)}</span></div>
    ${crisis.map(c => `<div class="alert">危機 ${c.data.level}／5　${esc(c.data.title)}　<span data-deadline="${esc(c.data.deadline)}"></span></div>`).join('')}
    ${shown ? `<div class="stage-doc"><h3>${esc(shown.data.no)} ${esc(shown.data.title)}</h3><div class="mute">${esc(shown.data.country)}</div>${docBody(shown.data)}${shown.data.file ? fileHtml(shown.id) : ''}</div>` : ''}
    <div class="stage-main">
      ${f.timer ? `<div>${clockHtml('timer', f.timer, 'big')}<div>總時間</div></div>` : ''}
      ${f.current ? `<div><div class="speaker">${esc(f.current)}</div>${clockHtml('speakerTimer', f.speakerTimer, f.timer ? '' : 'big')}</div>` : ''}
    </div>
    ${f.speakers.length ? `<div class="queue"><b>發言名單</b>${f.speakers.map(s => `<span class="tag">${esc(s)}</span>`).join('')}</div>` : ''}
    ${v ? `<div class="vote"><h3>${esc(v.title)}（${esc(v.rule)}）</h3><p>贊成 ${t.yes}　反對 ${t.no}　棄權 ${t.abs}</p>${v.closed ? `<p class="result">${passed(v) ? '通過' : '未通過'}</p>` : ''}</div>` : ''}
    ${news ? `<div class="ticker"><span class="tag head">最新</span> <b>${esc(news.data.station.name)}</b>　${esc(news.data.title)}</div>` : ''}`;
}

VIEWS.floor = () => {
  const f = floor();
  if (f.show && find(f.show)?.data.file && !fileUrl[f.show]) run(async () => { await loadFile(f.show); render(); });
  if (!Store.staff) { $('#view').innerHTML = `<div class="card stage-box">${stageHtml(f)}</div>`; return; }
  const act = (name, text, attrs = '', cls = '') => `<button data-act="${name}" class="${cls}" ${attrs}>${text}</button>`;
  const countryBtns = f.countries.map(c => act('addSpeaker', esc(c), `data-v="${esc(c)}"`)).join('');
  const v = f.vote;
  $('#view').innerHTML = `
    <div class="card row">${act('screen', '開投影視窗', '', 'primary')}${act('fullscreen', '本頁全螢幕投影')}
      <span class="mute">模式</span>${Object.entries(MODES).map(([k, t]) => act('mode', t, `data-v="${k}"`, f.mode === k ? 'primary' : '')).join('')}</div>
    <div class="card stage-box">${stageHtml(f)}</div>
    <div class="deck">
    <div class="card"><h2>發言名單</h2>
      <div class="row">${act('nextSpeaker', '下一位', '', 'primary')}${act('playTimer', '開始／暫停', 'data-v="speakerTimer"')}${act('resetTimer', '重設', 'data-v="speakerTimer"')}
        <label class="inline">每人秒數<input type="number" min="10" max="600" data-per value="${f.per}"></label></div>
      <div class="row pick">${countryBtns || '<span class="mute">先在「點名」填國家</span>'}</div>
      ${f.speakers.map((s, i) => `<div class="reply row"><b>${i + 1}. ${esc(s)}</b>${act('dropSpeaker', '移除', `data-v="${i}"`)}</div>`).join('')}</div>
    <div class="card"><h2>磋商計時</h2>
      <form data-form="caucus"><label>主題<input name="topic" maxlength="120" value="${esc(f.topic)}"></label>
        <div class="row"><label class="inline">分鐘<input name="minutes" type="number" min="1" max="90" value="10" required></label>
        <label class="inline">每人秒數<input name="per" type="number" min="10" max="600" value="${f.per}"></label></div>
        <div class="row"><button name="kind" value="mod">有主持</button><button name="kind" value="unmod">自由磋商</button></div></form>
      <div class="row">${act('playTimer', '開始／暫停', 'data-v="timer"', 'primary')}${act('resetTimer', '重設', 'data-v="timer"')}${act('clearTimer', '收掉計時')}</div></div>
    <div class="card"><h2>動議</h2>
      <form data-form="motion"><label>提案國<input name="from" list="countries" maxlength="60" required></label>
        <label>動議<select name="name">${opts(MOTIONS.map(m => m[0]))}</select></label>
        <label>內容（主題、時間）<input name="note" maxlength="150"></label><button>加入</button></form>
      <datalist id="countries">${f.countries.map(c => `<option value="${esc(c)}">`).join('')}</datalist>
      ${f.motions.map((m, i) => `<div class="reply row"><b>${esc(m.from)}</b> ${esc(m.name)} <span class="mute">${esc(m.note)}　${esc(m.rule)}</span>${act('voteMotion', '付諸表決', `data-v="${i}"`)}${act('dropMotion', '撤', `data-v="${i}"`)}</div>`).join('')}</div>
    <div class="card"><h2>表決</h2>
      <form data-form="vote"><label>事項<input name="title" required maxlength="150"></label><label>門檻<select name="rule">${opts(['簡單多數', '三分之二'])}</select></label><button>開始唱名</button></form>
      ${v ? `<div class="row">${v.closed ? '' : act('closeVote', '結束並公布', '', 'primary')}${act('clearVote', '清除')}</div>
        ${v.closed ? '' : present(f).map(c => `<div class="reply row"><b style="min-width:80px">${esc(c)}</b>${[['yes', '贊成'], ['no', '反對'], ['abs', '棄權']].map(([k, t]) => act('cast', t, `data-c="${esc(c)}" data-v="${k}"`, v.by[c] === k ? 'primary' : '')).join('')}</div>`).join('') || '<p class="mute">還沒有出席國，請先點名。</p>'}` : ''}</div>
    <div class="card"><h2>點名</h2>
      <form data-form="countries"><label>國家名單<textarea name="countries" maxlength="3000">${esc(f.countries.join('、'))}</textarea></label><button>儲存名單</button></form>
      <div class="row pick">${f.countries.map(c => act('roll', esc(c), `data-v="${esc(c)}"`, f.roll[c] ? 'primary' : '')).join('')}</div>
      <div class="row">${act('rollAll', '全部出席')}</div></div>
    <div class="card"><h2>投影文件</h2>
      <div class="row pick">${by('doc').filter(x => x.data.status === 'approved').map(x => act('showDoc', esc((x.data.no || x.data.type) + '｜' + x.data.title), `data-id="${esc(x.id)}"`, f.show === x.id ? 'primary' : '')).join('') || '<span class="mute">還沒有公開文件</span>'}</div>
      ${f.show ? act('hideDoc', '收起文件') : ''}</div>
    </div>`;
  countdown();
};

ACTIONS.mode = async el => { await setFloor({ mode: el.dataset.v, ...(el.dataset.v === 'idle' ? { timer: null, current: '', speakerTimer: null, topic: '', vote: null } : {}) }); };
ACTIONS.addSpeaker = async el => { const f = floor(); if (!f.speakers.includes(el.dataset.v)) await setFloor({ speakers: [...f.speakers, el.dataset.v] }); };
ACTIONS.dropSpeaker = async el => { await setFloor({ speakers: floor().speakers.filter((_, i) => i !== Number(el.dataset.v)) }); };
ACTIONS.nextSpeaker = async () => {
  const f = floor(), [current = '', ...speakers] = f.speakers;
  await setFloor({ current, speakers, speakerTimer: current ? newTimer(f.per) : null });
};
ACTIONS.playTimer = async el => {
  const key = el.dataset.v, t = floor()[key];
  if (!t) throw new Error('還沒有計時器');
  await setFloor({ [key]: t.ends ? { ...t, left: leftOf(t), ends: null } : { ...t, ends: new Date(Date.now() + (t.left || t.total) * 1000).toISOString() } });
};
ACTIONS.resetTimer = async el => { const t = floor()[el.dataset.v]; if (t) await setFloor({ [el.dataset.v]: newTimer(t.total) }); };
ACTIONS.clearTimer = async () => { await setFloor({ timer: null }); };
SUBMIT.caucus = async (v, form, btn) => {
  const per = Math.min(600, Math.max(10, parseInt(v.per) || 60));
  await setFloor({ mode: btn?.value || 'unmod', topic: v.topic, per, timer: newTimer(Math.max(1, parseInt(v.minutes) || 10) * 60), current: '', speakerTimer: null });
};
SUBMIT.motion = async v => { await setFloor({ motions: [...floor().motions, { ...v, rule: MOTIONS.find(m => m[0] === v.name)?.[1] || '簡單多數' }] }); };
ACTIONS.dropMotion = async el => { await setFloor({ motions: floor().motions.filter((_, i) => i !== Number(el.dataset.v)) }); };
ACTIONS.voteMotion = async el => {
  const f = floor(), m = f.motions[Number(el.dataset.v)];
  await setFloor({ mode: 'vote', topic: '', timer: null, vote: { title: `${m.from}：${m.name} ${m.note}`, rule: m.rule, by: {}, closed: false }, motions: f.motions.filter(x => x !== m) });
};
SUBMIT.vote = async v => { await setFloor({ mode: 'vote', topic: '', timer: null, vote: { ...v, by: {}, closed: false } }); };
ACTIONS.cast = async el => { const v = floor().vote; await setFloor({ vote: { ...v, by: { ...v.by, [el.dataset.c]: el.dataset.v } } }); };
ACTIONS.closeVote = async () => { await setFloor({ vote: { ...floor().vote, closed: true } }); };
ACTIONS.clearVote = async () => { await setFloor({ vote: null, mode: 'idle' }); };
SUBMIT.countries = async v => {
  const countries = [...new Set(v.countries.split(/[,，、\n]/).map(x => x.trim()).filter(Boolean))];
  desk.countries = countries.join('、'); localStorage.setItem('newsroom.countries', desk.countries);
  await setFloor({ countries });
};
ACTIONS.roll = async el => { const f = floor(); await setFloor({ roll: { ...f.roll, [el.dataset.v]: !f.roll[el.dataset.v] } }); };
ACTIONS.rollAll = async () => { await setFloor({ roll: Object.fromEntries(floor().countries.map(c => [c, true])) }); };
ACTIONS.showDoc = async el => { if (find(el.dataset.id)?.data.file) await loadFile(el.dataset.id); await setFloor({ show: el.dataset.id }); toast('已放到投影畫面'); };
ACTIONS.hideDoc = async () => { await setFloor({ show: '' }); };
document.addEventListener('change', e => {
  if (e.target.dataset?.per === undefined) return;
  run(() => setFloor({ per: Math.min(600, Math.max(10, parseInt(e.target.value) || 90)) }));
});

/* ========== 投影畫面 ========== */
let screenOn = location.hash === '#screen', screenDrawn = '';
const screenEl = document.createElement('div');
screenEl.id = 'screen';
document.body.append(screenEl);
function drawScreen() {
  document.body.classList.toggle('screening', screenOn);
  if (!screenOn) return;
  const f = floor();
  if (f.show && find(f.show)?.data.file && !fileUrl[f.show]) run(() => loadFile(f.show));
  const html = (location.hash === '#screen' ? '' : '<button data-act="exitScreen">結束投影</button>') + stageHtml(f);
  // 時間另外更新，內容沒變就不重畫，PDF 才不會一直重載
  const key = html.replace(/(data-clock="\w+">|data-deadline="[^"]*">)[^<]*/g, '$1');
  if (key !== screenDrawn) { screenDrawn = key; screenEl.innerHTML = html; countdown(); }
}
ACTIONS.screen = async () => { if (!window.open(location.pathname + location.search + '#screen', 'newsroom-screen')) throw new Error('瀏覽器擋掉了新視窗，請允許彈出視窗'); };
ACTIONS.fullscreen = async () => { screenOn = true; screenDrawn = ''; drawScreen(); document.documentElement.requestFullscreen?.().catch(() => {}); };
ACTIONS.exitScreen = async () => { screenOn = false; drawScreen(); if (document.fullscreenElement) await document.exitFullscreen(); };
addEventListener('keydown', e => { if (e.key === 'Escape' && screenOn && location.hash !== '#screen') run(async () => ACTIONS.exitScreen()); });
setInterval(() => {
  if (screenOn && Store.room) drawScreen();
  const f = floorItem()?.data;
  document.querySelectorAll('[data-clock]').forEach(el => {
    const t = f?.[el.dataset.clock];
    if (!t) return;
    const left = leftOf(t);
    el.textContent = clock(left);
    el.classList.toggle('over', left <= 0);
  });
}, 250);
