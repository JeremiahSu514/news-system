// 文件中心，以及放主持台（chair.html）的框架。在 community.js 之前載入。
TABS.push(['floor', '主持台'], ['docs', '文件']);
const ORDER = ['floor', 'docs', 'solo', 'feed', 'crisis', 'notes', 'announce', 'review', 'compose', 'presscon', 'ai', 'agenda', 'info', 'stations', 'media', 'accounts'];
TABS.sort((a, b) => ORDER.indexOf(a[0]) - ORDER.indexOf(b[0]));
tab = 'floor';

/* ========== 文件中心 ========== */
const DOC_TYPES = ['背景文件', '議事規則', '立場文件', '工作文件', '決議草案', '修正案'];
const DELEGATE_TYPES = ['立場文件', '工作文件', '決議草案', '修正案'];
const DOC_STATUS = { submitted: '待審', returned: '退回', approved: '已公開' };
const MAX_FILE = 2 * 1024 * 1024;
let docType = '', openDoc = '';

const { safeLink } = DocView;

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
      ${Store.staff && d.status === 'approved' ? (showItem()?.data.show === x.id ? '<button data-act="hideDoc">收起投影</button>' : `<button data-act="showDoc" data-id="${esc(x.id)}">投影</button>`) : ''}
      ${Store.staff && d.status !== 'approved' ? `<button data-act="passDoc" data-id="${esc(x.id)}">通過公開</button><button data-act="backDoc" data-id="${esc(x.id)}">退回</button>` : ''}
      ${Store.staff || own ? `<button data-act="del" data-id="${esc(x.id)}">刪除</button>` : ''}</div>
      ${openDoc === x.id ? `<div class="docview">${DocView.body(d)}${d.file ? DocView.file(x.id) : ''}</div>` : ''}</article>`;
  };
  $('#view').innerHTML = `<div class="cols"><form class="card" data-form="doc"><h2>${Store.staff ? '上傳文件' : '繳交文件'}</h2>
    <label>類型<select name="type">${opts(types)}</select></label>
    <label>標題<input name="title" required maxlength="150"></label>
    <label>國家／起草國<input name="country" maxlength="200" value="${esc(Store.chair ? '' : Store.seat?.name || '')}"></label>
    <label>內文<textarea name="text" maxlength="15000"></textarea></label>
    <label>檔案（PDF、圖片或 Word，2 MB 以內）<input name="file" type="file" accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"></label>
    <label>或貼連結（https）<input name="link" type="url" maxlength="500"></label>
    <button class="primary">送出</button></form>
    <div><div class="row chips">${['', ...DOC_TYPES].map(t => `<button data-act="docType" data-v="${t}" class="${docType === t ? 'primary' : ''}">${t || '全部'}</button>`).join('')}</div>
    ${list.map(card).join('') || '<div class="card">目前沒有文件。</div>'}</div></div>`;
  if (open?.data.file && !DocView.has(openDoc)) run(async () => { await DocView.load(openDoc); render(); });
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
  const data = { type: v.type, title: v.title, country: (!Store.chair && Store.seat?.name) || v.country, text: v.text || '', link: v.link || '', status,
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

/* ========== 主持台與投影 ==========
   畫面在 chair.html，放在常駐的框架裡：換到新聞或文件再回來，捲動位置和操作狀態都還在。 */
const floorBox = document.createElement('section');
floorBox.id = 'floor';
document.querySelector('nav').after(floorBox);
const barHeight = new ResizeObserver(() => floorBox.style.setProperty('--top', document.querySelector('header').offsetHeight + document.querySelector('nav').offsetHeight + 'px'));
barHeight.observe(document.querySelector('header')); barHeight.observe(document.querySelector('nav'));
let floorRoom = null;
// 投影中的文件：主席和記者團都能改，另外存一筆，不和議事資料混在一起
const showItem = () => by('floor').at(-1);
async function setShow(id) {
  const old = showItem();
  if (old) await Store.update(old.id, { show: id }); else await Store.add('floor', { show: id });
}
ACTIONS.showDoc = async el => { await setShow(el.dataset.id); toast('已放到投影畫面'); };
ACTIONS.hideDoc = async () => { await setShow(''); toast('已收起文件'); };
ACTIONS.openScreen = async () => { if (!window.open('chair.html#p-main', 'mun-proj-main', 'popup,width=1280,height=720')) throw new Error('瀏覽器擋掉了新視窗，請允許彈出視窗'); };

VIEWS.floor = () => {
  $('#view').innerHTML = '';
  const shown = find(showItem()?.data.show);
  const bar = Store.staff && shown ? `<div class="floor-bar">投影中：<b>${esc(shown.data.no)} ${esc(shown.data.title)}</b><button data-act="hideDoc">收起文件</button></div>` : '';
  const head = floorBox.querySelector('.floor-head');
  if (head && head.innerHTML !== bar) head.innerHTML = bar;
};

// 登入、登出或換房間時重開主持台
function floorFollow() {
  const room = !Store.online || Store.room ? `${Store.room}|${Store.role}|${Store.seat?.id || ''}` : null;
  if (room === floorRoom) return;
  floorRoom = room;
  floorBox.innerHTML = room ? '<div class="floor-head"></div><iframe title="主持台" src="chair.html?v=' + VERSION + '" allow="fullscreen; clipboard-write; window-management"></iframe>' : '';
}
// 主持台直接用這裡已經讀到的文件、危機和新聞，不必再讀一次
window.sharedItems = () => items;
const floorNotify = () => { try { floorBox.querySelector('iframe')?.contentWindow.onSharedItems?.(); } catch { /* 直接開檔案時框架互相讀不到，主持台會自己讀 */ } };

const floorIdle = () => { try { return floorBox.querySelector('iframe').contentWindow.isIdle(); } catch { return true; } };

// 給協作台和 AI 推演用的議事現況
// 用到時才讀一次，平常的同步由主持台自己負責
async function withFloor(fn) {
  const db = FloorDB.open({ load: n => Store.floor.load(n), write: o => Store.floor.write(o), watch: () => () => {} });
  try { await db.sync(); return await fn(db); } finally { db.close(); }
}
const MOTION_NAMES = { adjourn: '終止會議', suspend: '暫停會議', unmod: '自由磋商', cow: '全體諮詢', mod: '有主持核心磋商', draft: '介紹決議草案', introam: '介紹修正案', close: '結束辯論', speak: '修改常設發言時間', extend: '延長上一動議', appeal: '上訴', reorder: '重新排序決議草案', amend: '修正案表決', res: '決議草案表決' };
async function floorState() {
  const list = db => Promise.all(['members', 'motions'].map(async n => (await db.collection('committees/main/' + n).get()).docs.map(d => d.data())));
  const [members, motions] = await withFloor(list).catch(() => [[], []]);
  return {
    countries: members.map(m => m.name),
    present: members.filter(m => m.present).map(m => m.name),
    results: motions.filter(m => ['passed', 'failed'].includes(m.status)).sort((a, b) => (a.at || 0) - (b.at || 0)).slice(-10)
      .map(m => ({ 動議: MOTION_NAMES[m.type] || '自訂動議', 提案: m.by || '', 內容: m.topic || '', 結果: m.status === 'passed' ? '通過' : '未通過', 票數: m.cons ? '共識決' : m.res ? `同意 ${m.res.y || 0}、反對 ${m.res.n || 0}、棄權 ${m.res.a || 0}` : '' }))
  };
}
// 新發的代表帳號自動進代表名單，點名時不用再加一次
async function floorAdd(names) {
  await withFloor(async db => {
    const have = new Set((await db.collection('committees/main/members').get()).docs.map(d => d.data().name));
    const add = [...new Set(names)].filter(n => !have.has(n));
    if (add.length) await db.multi(add.map(name => ({ p: 'committees/main/members/' + crypto.randomUUID(), d: { name, rank: 'std', present: true, voting: true, t: Date.now() } })));
  });
}
// 公布議案時，主持台的議題一起更新
async function floorTopic(topic) {
  await withFloor(db => db.doc('committees/main').update({ topic })).catch(() => {});
}
