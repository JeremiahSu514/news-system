// 文件中心，以及放主持台（chair.html）的框架。
/* ========== 文件中心 ==========
   主席團文件（背景文件、議事規則）和各國文件（立場文件、工作文件、決議草案、修正案）分成兩頁。
   公開的文件全場都能讀；代表繳交的要主席團或記者團通過才公開。 */
const CHAIR_TYPES = ['背景文件', '議事規則'], DELEGATE_TYPES = ['立場文件', '工作文件', '決議草案', '修正案'];
const isChairDoc = x => CHAIR_TYPES.includes(x.data.type);
const DOC_STATUS = { submitted: ['待審', 'orange'], returned: ['退回', 'red'], approved: ['已公開', 'green'] };
const MAX_FILE = 2 * 1024 * 1024;
let docPage = 'chair', docType = '', openDoc = '';

const { safeLink } = DocView;

function docCard(x) {
  const d = x.data, own = Store.own(x) && d.status !== 'approved', open = openDoc === x.id, [t, c] = DOC_STATUS[d.status] || DOC_STATUS.approved;
  return `<article class="card" data-doc="${esc(x.id)}"><div class="row"><span class="tag">${esc(d.type)}</span>${d.no ? `<b class="num">${esc(d.no)}</b>` : ''}${d.status === 'approved' ? '' : `<span class="tag ${c}">${t}</span>`}<span class="mute">${esc(d.country)}　${esc(clock(x.created_at))}</span></div>
    <h3>${esc(d.title)}</h3>${d.reason && d.status === 'returned' ? `<p class="note">退回：${esc(d.reason)}</p>` : ''}
    <div class="row"><button class="${d.status === 'submitted' && Store.staff ? '' : 'primary'}" data-act="openDoc" data-id="${esc(x.id)}">${open ? '收合' : '閱讀'}</button>
    ${Store.staff && d.status !== 'approved' ? `<button class="primary" data-act="passDoc" data-id="${esc(x.id)}">通過公開</button>${d.status === 'submitted' ? `<button data-act="backDoc" data-id="${esc(x.id)}">退回</button>` : ''}` : ''}
    ${Store.staff && d.status === 'approved' ? (showItem()?.data.show === x.id ? '<button data-act="hideDoc">收起投影</button>' : `<button data-act="showDoc" data-id="${esc(x.id)}">投影</button>`) : ''}
    ${Store.staff || own ? `<button class="link red" data-act="del" data-id="${esc(x.id)}">刪除</button>` : ''}</div>
    ${open ? `<div class="docview">${DocView.body(d)}${d.file ? DocView.file(x.id) : ''}</div>` : ''}</article>`;
}
VIEWS.docs = () => {
  const all = by('doc'), chairs = docPage === 'chair', types = chairs ? CHAIR_TYPES : DELEGATE_TYPES, wait = Store.staff ? all.filter(x => x.data.status === 'submitted') : [];
  const list = all.filter(x => isChairDoc(x) === chairs && !wait.includes(x) && (!types.includes(docType) || x.data.type === docType)).reverse();
  const form = Store.staff || !chairs ? `<form class="card" data-form="doc"><h3>${Store.staff ? '上傳文件' : '繳交文件'}</h3>
    <label>類型<select name="type">${opts(types)}</select></label>
    <label>標題<input name="title" required maxlength="150"></label>
    ${chairs ? '' : `<label>國家／起草國<input name="country" maxlength="200" value="${esc(myLand())}"${Store.staff ? '' : ' readonly'}></label>`}
    <label>內文<textarea name="text" maxlength="15000"></textarea></label>
    <label>檔案（PDF、圖片或 Word，2 MB 以內）<input name="file" type="file" accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"></label>
    <label>或貼連結（https）<input name="link" type="url" maxlength="500"></label>
    <button class="primary">${Store.staff ? '公開' : '送審'}</button></form>` : '';
  const body = `${types.length > 1 && !chairs ? `<div class="chips">${['', ...types].map(t => `<button data-act="docType" data-v="${t}" class="${(types.includes(docType) ? docType : '') === t ? 'on' : ''}">${t || '全部'}</button>`).join('')}</div>` : ''}${list.map(docCard).join('') || empty(chairs ? '主席團還沒有放文件。' : '還沒有文件。')}`;
  $('#view').innerHTML = head('文件', '', seg('docPage', [['chair', '主席團文件'], ['land', '各國文件']], docPage))
    + (wait.length ? `<h3 class="sec">待審<b class="num">${wait.length}</b></h3>${wait.map(docCard).join('')}` : '')
    + (form ? `<div class="cols">${form}<div>${body}</div></div>` : `<div class="reading">${body}</div>`);
  const open = find(openDoc);
  if (open?.data.file && !DocView.has(openDoc)) run(async () => { await DocView.load(openDoc); render(); });
};
ACTIONS.docPage = async el => { docPage = el.dataset.v; };
// 從首頁或通知點進來：換到對的分頁、打開、捲到那一份
ACTIONS.readDoc = async el => {
  const x = find(el.dataset.id); if (!x) throw new Error('文件已經刪除');
  closeSheet(); docPage = isChairDoc(x) ? 'chair' : 'land'; docType = ''; openDoc = x.id; go('docs');
  document.querySelector(`[data-doc="${x.id}"]`)?.scrollIntoView({ block: 'start' });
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
  const data = { type: v.type, title: v.title, country: myLand() || v.country || '主席團', at: stamp(), text: v.text || '', link: v.link || '', status,
    no: status === 'approved' ? nextNo(v.type) : '', file: file ? { name: file.name.slice(0, 120), size: file.size } : null };
  const item = await Store.add('doc', data);
  if (file) {
    try { await Store.addFile(item.id, { name: data.file.name, type: file.type, data: await readFile(file) }); }
    catch (e) { await Store.remove(item.id); throw e; }
  }
  toast(status === 'approved' ? '文件已公開' : '已送出，等待審核');
};
ACTIONS.docType = async el => { docType = el.dataset.v; };
ACTIONS.openDoc = async el => { openDoc = openDoc === el.dataset.id ? '' : el.dataset.id; };
ACTIONS.passDoc = async el => {
  const x = find(el.dataset.id);
  await Store.update(x.id, { ...x.data, status: 'approved', no: x.data.no || nextNo(x.data.type), reason: '', at: stamp() }, x.data.status);
  toast('文件已公開');
};
ACTIONS.backDoc = async el => {
  const reason = prompt('退回理由');
  if (reason === null) return;
  const x = find(el.dataset.id);
  await Store.update(x.id, { ...x.data, status: 'returned', reason: reason.slice(0, 300), at: stamp() }, 'submitted');
  toast('已退回');
};

/* ========== 主持台與投影 ==========
   畫面在 chair.html，放在常駐的框架裡：換到新聞或文件再回來，捲動位置和操作狀態都還在。 */
const floorBox = document.createElement('section');
floorBox.id = 'floor';
$('#top').after(floorBox);
new ResizeObserver(() => document.documentElement.style.setProperty('--top', $('#top').offsetHeight + 'px')).observe($('#top'));
// 投影平常自己換畫面（規則在 chair.html 的 pjPick）。這一筆只記「指定要放什麼」，主席和記者團都能改：
// '' 自動；'@agenda' 這類是指定畫面，主持台下一個動作就回到自動；其他是文件或新聞的 id，開始新議程或發布推演時自動收起
const showItem = () => by('floor').at(-1);
async function setShow(show) {
  const old = showItem(), data = { show, at: Date.now() + live.skew };
  if (old) await Store.update(old.id, data); else await Store.add('floor', data);
}
ACTIONS.showDoc = async el => { await setShow(el.dataset.id); toast('已放到投影畫面'); };
ACTIONS.hideDoc = async () => { await setShow(''); toast('已收起投影'); };
// 接了投影機時直接開在投影機那個螢幕（Chrome、Edge）；已經開過就換到那個視窗
window.openScreen = async () => {
  let o = null;
  try { const d = await window.getScreenDetails?.(); o = d?.screens.find(x => x !== d.currentScreen); } catch { /* 沒有允許管理視窗，就開一般視窗 */ }
  const w = window.open('chair.html#p-main', 'mun-proj-main', o ? `popup,left=${o.availLeft},top=${o.availTop},width=${o.availWidth},height=${o.availHeight},fullscreen` : 'popup,width=1280,height=720');
  if (!w) throw new Error('瀏覽器擋掉了新視窗，請允許彈出視窗');
  w.focus();
};
ACTIONS.openScreen = async () => { await window.openScreen(); return 'still'; };

/* 側欄底部的小畫面：和現場投影同一個頁面縮小，主席不用回頭看投影幕 */
let screenNow = { name: '', manual: '' }, monRoom = null;
function monitor() {
  const el = $('#mon'), on = Store.chair && innerWidth > 900;
  const key = on ? `${Store.room}|${Store.seat?.id || ''}` : '';
  if (key === monRoom) return;
  monRoom = key; el.hidden = !on;
  el.innerHTML = on ? `<button data-act="sheet" data-s="screen"><span class="monbox"><iframe id="monframe" title="現場投影" tabindex="-1" src="chair.html?v=${VERSION}#p-main"></iframe></span><span class="montext"><small>投影中</small><b></b></span></button>` : '';
  if (on) window.onScreen(screenNow);
}
addEventListener('resize', () => { if (Store.room) monitor(); });
// 小畫面換畫面時由 chair.html 呼叫
window.onScreen = now => {
  const was = JSON.stringify(screenNow); screenNow = now;
  const b = $('#mon .montext b'); if (b) b.textContent = now.name;
  if (was !== JSON.stringify(now) && sheet?.name === 'screen') renderSheet();
};
const SCREENS = [['agenda', '議程'], ['spk', '發言'], ['mot', '動議'], ['att', '出席'], ['news', '最新新聞'], ['sim', '推演結果']];
SHEETS.screen = () => {
  const on = screenNow.manual, docs = by('doc').filter(x => x.data.status === 'approved').reverse(), pick = (v, t) => `<button type="button" data-act="screen" data-v="${esc(v)}" class="${on === v ? 'on' : ''}" aria-pressed="${on === v}">${esc(t)}</button>`;
  return { title: '投影', body: `<div class="inset"><div class="row"><span>現在投影　<b>${esc(screenNow.name || '還沒開始')}</b></span><button class="primary push" data-act="openScreen">開啟投影視窗</button></div></div>
    <div class="screens">${pick('', '自動')}${SCREENS.map(([k, t]) => pick('@' + k, t)).join('')}</div><p class="mute">自動會跟著議程、點名、計時、表決、新聞和推演換。指定的畫面在主持台有下一個動作時回到自動。</p>
    ${docs.length ? `<h4>文件</h4><div class="screens docs">${docs.map(x => pick(x.id, `${x.data.no ? x.data.no + '　' : ''}${x.data.title}`)).join('')}</div>` : ''}` };
};
ACTIONS.screen = async el => { await setShow(el.dataset.v); };

VIEWS.floor = () => {
  $('#view').innerHTML = '';
  // 第一次打開這一頁才載入主持台，沒用到的電腦不必多跑一份
  if (!floorBox.innerHTML) floorBox.innerHTML = `<div class="floor-head"></div><iframe title="${Store.chair ? '主持台' : '會場'}" src="chair.html?v=${VERSION}" allow="fullscreen; clipboard-write; window-management"></iframe>`;
  const shown = find(showItem()?.data.show);
  const bar = Store.staff && shown ? `<div class="floor-bar">投影中：<b>${esc(shown.data.title)}</b><button data-act="hideDoc">收起投影</button></div>` : '';
  const top = floorBox.querySelector('.floor-head');
  if (top.innerHTML !== bar) top.innerHTML = bar;
};

// 整個網站共用一份議事資料（一條連線）；登入、登出或換房間時重開
let floorRoom = null, fdb = null;
function floorFollow() {
  const room = !Store.online || Store.room ? `${Store.room}|${Store.role}|${Store.seat?.id || ''}` : null;
  if (room === floorRoom) return;
  floorRoom = room;
  floorBox.innerHTML = ''; $('#mon').innerHTML = ''; monRoom = null;
  fdb?.close(); fdb = null;
  if (room) { fdb = FloorDB.open(Store.floor); fdb.sync().catch(() => {}); }
  floorWatch(fdb);
}
window.sharedFloor = () => fdb?.lease();
// 主持台直接用這裡已經讀到的文件和新聞，不必再讀一次
window.sharedItems = () => items;
const floorNotify = () => { for (const w of [floorBox.querySelector('iframe')?.contentWindow, $('#monframe')?.contentWindow, ...(window.screens || [])]) try { w?.onSharedItems?.(); } catch { /* 視窗已經關掉 */ } };
const floorIdle = () => { try { return floorBox.querySelector('iframe').contentWindow.isIdle(); } catch { return true; } };

const MOTION_NAMES = { adjourn: '終止會議', suspend: '暫停會議', unmod: '自由磋商', cow: '全體諮詢', mod: '有主持核心磋商', draft: '介紹決議草案', introam: '介紹修正案', close: '結束辯論', speak: '修改常設發言時間', extend: '延長上一動議', appeal: '上訴', reorder: '重新排序決議草案', amend: '修正案表決', res: '決議草案表決' };
async function floorState() {
  await fdb.sync().catch(() => {});
  const [members, motions] = await Promise.all(['members', 'motions'].map(async n => (await fdb.collection('committees/main/' + n).get()).docs.map(d => d.data())));
  return {
    countries: members.map(m => m.name),
    present: members.filter(m => m.present).map(m => m.name),
    results: motions.filter(m => ['passed', 'failed'].includes(m.status)).sort((a, b) => (a.at || 0) - (b.at || 0)).slice(-10)
      .map(m => ({ 動議: MOTION_NAMES[m.type] || '自訂動議', 提案: m.by || '', 內容: m.topic || '', 結果: m.status === 'passed' ? '通過' : '未通過', 票數: m.cons ? '共識決' : m.res ? `同意 ${m.res.y || 0}、反對 ${m.res.n || 0}、棄權 ${m.res.a || 0}` : '' }))
  };
}
// 開始新議程時，主持台的議題一起更新；主持台還沒開過就先建立
async function floorTopic(topic) {
  try {
    await fdb.sync();
    const main = fdb.doc('committees/main');
    if ((await main.get()).exists) await main.update({ topic });
    else await main.set({ name: '阿拉伯國家聯盟首腦理事會', topic, conf: '', t: Date.now(), pct: {} });
  } catch { /* 議題可以在主持台自己改 */ }
}
