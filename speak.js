// 發言登記：代表登記 → 主席團排入發言名單 → 主持台計時。名單和計時直接讀主持台的資料，不另外存一份。
const live = { com: null, lists: new Map(), queue: [], lid: '', ready: false, skew: 0 };
let liveOff = [], queueOff = null;
const LIST_NAMES = { draft: '介紹決議草案', introam: '修正案辯論', reply: '答辯權', mod: '有主持核心磋商', unmod: '自由磋商', cow: '全體諮詢' };

function floorWatch(db) {
  liveOff.forEach(f => f()); queueOff?.(); liveOff = []; queueOff = null;
  Object.assign(live, { com: null, lists: new Map(), queue: [], lid: '', ready: false });
  if (!db) return;
  liveOff = [
    db.doc('committees/main').onSnapshot(s => { live.com = s.exists ? s.data() : null; live.ready = true; follow(db); }),
    db.collection('committees/main/lists').onSnapshot(s => { live.lists = new Map(s.docs.map(d => [d.id, d.data()])); follow(db); })
  ];
  syncSkew();
}
// 計時以資料庫時間為準，五十幾台電腦顯示才會一致
async function syncSkew() {
  try {
    const a = Date.now(), t = await Store.floor.clock(), b = Date.now();
    live.skew = Math.abs(t - (a + b) / 2) > 250 ? t - (a + b) / 2 : 0;
  } catch { /* 用電腦自己的時間 */ }
}
const activeList = () => { const id = live.com?.active; return id && live.lists.has(id) ? id : 'gsl'; };
const listOf = id => live.lists.get(id) || {};
const speakSec = id => listOf(id).speak || live.com?.speakTime || 60;
const hasQueue = L => L.kind !== 'caucus' || L.type === 'mod' || L.mode === 'mod' || ['draft', 'introam', 'reply'].includes(L.type);
const listName = id => { const L = listOf(id); return L.kind === 'caucus' ? LIST_NAMES[L.type] || L.topic || '核心磋商' : '常設發言名單'; };
// 登記的發言只排進一般名單；草案介紹、修正案、答辯權各有自己的規則，留給主持台處理
const targetList = () => { const id = activeList(), L = listOf(id); return L.kind === 'caucus' && !(L.type === 'mod' || L.mode === 'mod') ? 'gsl' : id; };
function follow(db) {
  const id = activeList();
  if (id !== live.lid) {
    queueOff?.(); live.lid = id; live.queue = [];
    queueOff = db.collection(`committees/main/lists/${id}/q`).onSnapshot(s => {
      live.queue = s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (a.o || 0) - (b.o || 0));
      floorChanged();
    });
  }
  floorChanged();
}
let turn = '';
function floorChanged() {
  const cur = listOf(live.lid).cur?.name || '';
  if (cur !== turn) { turn = cur; if (cur && cur === Store.seat?.name) toast('輪到你發言'); }
  if (tab === 'speak') refreshSoon();
  else if (['home', 'feed'].includes(tab)) document.querySelectorAll('[data-live=speaker]').forEach(el => { el.innerHTML = speakerTile(); });
}

const remain = t => t ? (t.run ? t.rem - (Date.now() + live.skew - t.at) : t.rem) : 0;
const mmss = ms => { const over = ms < 0, v = over ? Math.floor(-ms / 1000) : Math.ceil(ms / 1000); return `${over ? '+' : ''}${Math.floor(v / 60)}:${pad2(v % 60)}`; };
const timerOf = id => listOf(id).sT || { run: false, rem: speakSec(id) * 1000 };
const timer = id => `<b class="time" data-time="${esc(id)}">${mmss(remain(timerOf(id)))}</b>`;
setInterval(() => document.querySelectorAll('[data-time]').forEach(el => {
  const ms = remain(timerOf(el.dataset.time)), text = mmss(ms);
  if (el.textContent !== text) el.textContent = text;
  el.classList.toggle('over', ms < 0);
}), 250);
function speakerTile() {
  const id = activeList(), cur = listOf(id).cur?.name, next = live.queue[0]?.name;
  return `${cur ? `<h3>${esc(cur)}</h3>${timer(id)}` : '<h3>目前沒有人發言</h3>'}<p class="mute">${next ? `下一位　${esc(next)}　` : ''}名單 <b class="num">${live.queue.length}</b> 位</p>`;
}

/* ---------- 登記 ---------- */
const signups = () => by('speech').filter(s => s.data.type === 'register');
const pendingSpeech = () => signups().filter(s => s.data.status === 'pending');
const speechName = s => seats.find(x => x.id === s.seat)?.name || s.data.from;
function standing(name) {
  if (!name) return null;
  if (listOf(live.lid).cur?.name === name) return { k: 'now' };
  const at = live.queue.findIndex(q => q.name === name);
  if (at >= 0) return { k: 'queued', at: at + 1 };
  const p = pendingSpeech().find(s => speechName(s) === name);
  return p ? { k: 'pending', id: p.id, at: pendingSpeech().indexOf(p) + 1 } : null;
}
const autoKey = 'newsroom.autoSpeak';
const auto = () => Store.chair && localStorage.getItem(autoKey) === '1';
VIEWS.speak = () => {
  const id = activeList(), L = listOf(id), cur = L.cur?.name, wait = pendingSpeech(), me = Store.seat?.name, st = standing(me);
  const mineTile = Store.staff ? '' : `<section class="card tile half me">${
    st?.k === 'now' ? '<small>我的發言</small><h3 class="big">正在發言</h3>'
    : st?.k === 'queued' ? `<small>我的順位</small><b class="figure">${st.at}</b><p class="mute">已排入${esc(listName(live.lid))}</p>`
    : st?.k === 'pending' ? `<small>我的登記</small><h3 class="big">等待主席團排入</h3><p><button data-act="speakDrop" data-id="${esc(st.id)}">撤回登記</button></p>`
    : `<small>我要發言</small><form data-form="speak">${me ? '' : '<label>國家<input name="from" required maxlength="40"></label>'}<button class="primary huge">登記發言</button></form>`}</section>`;
  const chairTile = Store.staff ? `<section class="card tile half"><div class="row"><small>等待排入</small>${Store.chair ? `<label class="switch push">自動排入<input type="checkbox" data-auto${auto() ? ' checked' : ''}></label>` : ''}</div>
    ${wait.length ? `<ol class="order">${wait.map(s => `<li><span>${esc(speechName(s))}</span>${Store.chair ? `<button data-act="speakPass" data-id="${esc(s.id)}">排入</button>` : ''}<button class="link red" data-act="speakDrop" data-id="${esc(s.id)}">刪除</button></li>`).join('')}</ol>${Store.chair && wait.length > 1 ? '<button class="primary" data-act="speakPassAll">全部排入</button>' : ''}` : '<p class="mute">沒有新的登記。</p>'}</section>` : '';
  $('#view').innerHTML = head('發言登記', esc(listName(id))) + `<div class="bento">
    <section class="card tile half stagecard"><small>正在發言</small><h3 class="big">${esc(cur || '目前沒有人發言')}</h3>${cur ? timer(id) : ''}</section>${mineTile}${chairTile}
    <section class="card tile full"><div class="row"><small>發言順序</small><b class="num push">${live.queue.length} 位</b></div>
      ${live.queue.length ? `<ol class="order cols3">${live.queue.map(q => `<li class="${q.name === me ? 'on' : ''}"><span>${esc(q.name)}</span></li>`).join('')}</ol>` : `<p class="mute">${hasQueue(L) ? '名單是空的。' : '現在不需要登記發言。'}</p>`}
      ${!Store.staff && wait.length ? `<p class="mute">另有 <b class="num">${wait.length}</b> 國等待排入</p>` : ''}</section></div>`;
};
SUBMIT.speak = async v => {
  const from = (Store.seat?.name || v.from).trim();
  if (standing(from)) throw new Error('已經登記過了');
  await Store.add('speech', { type: 'register', status: 'pending', from });
  toast('已登記');
};
ACTIONS.speakDrop = async el => { await Store.remove(el.dataset.id); toast(Store.staff ? '已刪除' : '已撤回'); };
// 先把登記改成已排入再寫名單：兩位主席同時按，只有一位會成功，名單不會重複
async function enqueue(s) {
  const lid = targetList(), name = speechName(s), L = listOf(lid);
  if (L.closed) throw new Error('發言名單已關閉');
  const q = (await fdb.collection(`committees/main/lists/${lid}/q`).get()).docs.map(d => d.data());
  await Store.update(s.id, { ...s.data, status: 'queued', list: lid }, 'pending');
  if (q.some(x => x.name === name) || (L.last?.name === name && !L.last.done)) return; // 主席已經手動加過
  try { await fdb.doc(`committees/main/lists/${lid}/q/${s.id}`).set({ name, o: Math.max(0, ...q.map(x => x.o || 0)) + 1 }); }
  catch (e) { await Store.update(s.id, s.data); throw e; }
}
ACTIONS.speakPass = async el => { await enqueue(find(el.dataset.id)); toast('已排入'); };
// 一筆一筆排；別的主席剛排過的就跳過
async function enqueueAll() {
  let n = 0;
  for (const s of pendingSpeech()) try { await enqueue(s); n++; } catch (e) { if (!/處理過/.test(e.message)) throw e; }
  return n;
}
ACTIONS.speakPassAll = async () => { toast(`已排入 ${await enqueueAll()} 位`); };
document.addEventListener('change', e => {
  if (e.target.dataset.auto === undefined) return;
  localStorage.setItem(autoKey, e.target.checked ? '1' : '');
  autoPass();
});
let passing = false;
async function autoPass() {
  if (passing || !auto() || !live.ready) return;
  passing = true;
  try { await enqueueAll(); } catch { /* 名單已關閉，留給主席處理 */ }
  passing = false;
}
// 主持台畫面上也看得到等待排入的名單
window.speechDesk = { names: () => pendingSpeech().map(speechName), passAll: () => run(async () => { await ACTIONS.speakPassAll(); refresh(false); }) };
