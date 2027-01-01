// 傳信：國家之間的信要記者團放行才會送到；記者團也可以單向寫給任何一國。公告也在這裡。
const msgs = () => CD.items('msg');
const MSG = { wait: ['等待放行', 'orange'], sent: ['已送達', 'green'], no: ['已擋下', 'red'] };
const pairKey = m => m.data.from ? [m.data.from, m.data.to].sort().join('|') : '|' + m.data.to;
const threads = () => { const t = new Map(); for (const m of msgs()) { const k = pairKey(m); t.set(k, [...(t.get(k) || []), m]); } return [...t].map(([k, l]) => ({ k, l, last: l.at(-1), wait: l.filter(m => m.data.status === 'wait').length })); };
const threadName = k => { const [a, b] = k.split('|'), me = myLand(); return !a ? (Store.staff ? `記者團給${b}` : '記者團') : Store.staff ? `${a} 與 ${b}` : a === me ? b : a; };
let openThread = '', talkFind = '';
const usedNow = () => { const h = new Date(); h.setMinutes(0, 0, 0); return msgs().filter(m => m.data.from === myLand() && Date.parse(m.created_at) >= h).length; };
VIEWS.talks = () => {
  const s = Store.staff, c = conf(), me = myLand();
  const list = threads().filter(t => !talkFind || t.k.split('|').includes(talkFind)).sort((a, b) => (s ? !!b.wait - !!a.wait : 0) || Date.parse(b.last.created_at) - Date.parse(a.last.created_at));
  if (openThread !== 'new' && !list.some(t => t.k === openThread)) openThread = innerWidth > 900 ? list[0]?.k || 'new' : openThread === 'new' ? 'new' : '';
  const t = list.find(x => x.k === openThread), [a, b] = openThread.split('|'), other = a === me ? b : a, gone = t && a && [a, b].find(n => casts().some(x => x.data.country === n) && !castOf(n));
  const pane = openThread === 'new' ? `<form class="card" data-form="letter"><h3>${s ? '以記者團名義寄信' : '寫信'}</h3>${!s && !c.open ? '<p class="note">總監目前關閉指令和傳信。</p>' : ''}<label>寄給</label>${landPick('to', { skip: [me] })}
      <label>內容<textarea name="text" required maxlength="2000"></textarea></label><button class="primary"${!s && !c.open ? ' disabled' : ''}>寄出</button>${s ? '<p class="mute gap">收件國不能回覆。</p>' : ''}</form>`
    : t ? `<section class="card pane"><div class="row"><button class="only-s round" data-act="thread" data-v="" aria-label="回到列表">‹</button><h3>${esc(threadName(t.k))}</h3>${gone ? `<span class="tag">${esc(gone)}的人物已退場</span>` : ''}</div><div class="thread">${t.l.map(m => { const d = m.data, st = MSG[d.status];
        return `<div class="bubble ${s ? (d.from === a ? '' : 'me') : d.from === me ? 'me' : ''}"><small>${esc(d.from || '記者團')}　${esc(clock(m.created_at))}</small>${s || d.from === me ? `<span class="tag ${st[1]}">${st[0]}</span>` : ''}<p class="body">${esc(d.text)}</p>
        ${s && d.status !== 'sent' ? `<div class="row"><button class="primary" data-act="letPass" data-v="1" data-id="${esc(m.id)}">放行</button>${d.status === 'wait' ? `<button data-act="letPass" data-v="" data-id="${esc(m.id)}">擋下</button>` : ''}</div>` : ''}</div>`; }).join('')}</div>
      ${!s && a && c.open ? `<form class="say" data-form="letter" data-to="${esc(other)}"><input name="text" required maxlength="2000" placeholder="寫給${esc(other)}" aria-label="內容"><button class="primary">寄出</button></form>` : ''}</section>`
    : empty('還沒有信。');
  $('#view').innerHTML = head('傳信', s ? (c.approval ? '每一封都要放行才會送到' : '目前直接送達，不用放行') : `這個小時還能寄 <b class="num">${Math.max(0, c.credits - usedNow())}</b> 封${c.approval ? '，記者團放行後送達' : ''}`, `${s ? `<select data-talkfind aria-label="國家">${opts([['', '所有國家'], ...lands()], talkFind)}</select>` : ''}<button class="primary" data-act="thread" data-v="new">寫信</button>`)
    + `<div class="mail${openThread ? ' open' : ''}"><div class="mlist">${list.map(x => `<button class="mrow${x.k === openThread ? ' on' : ''}" data-act="thread" data-v="${esc(x.k)}"><b>${esc(threadName(x.k))}</b>${s && x.wait ? `<span class="dot">${x.wait}</span>` : ''}<small>${ago(x.last.created_at)}</small><span>${esc(x.last.data.text)}</span></button>`).join('') || '<p class="mute">還沒有信。</p>'}</div>${pane}</div>`;
};
ACTIONS.thread = async el => { openThread = el.dataset.v; };
ACTIONS.letPass = async el => { await CD.call('cd_pass', { p_id: el.dataset.id, p_ok: !!el.dataset.v }); toast(el.dataset.v ? '已放行' : '已擋下'); };
document.addEventListener('change', e => { if (e.target.dataset.talkfind !== undefined) { talkFind = e.target.value; render(true, false); } });
SUBMIT.letter = async (v, form) => {
  const to = form.dataset.to ? [form.dataset.to] : many(form, 'to');
  await CD.call('cd_msg', { p_room: Store.room, p_to: to, p_text: v.text });
  if (!form.dataset.to) openThread = Store.staff ? '|' + to[0] : [myLand(), to[0]].sort().join('|');
  toast(!Store.staff && conf().approval ? '已交給記者團放行' : '已送達');
};

/* ---------- 公告 ---------- */
VIEWS.announce = () => {
  const list = CD.items('announce').reverse();
  $('#view').innerHTML = head('公告', Store.staff ? '選陣營時，只有那個陣營看得到' : '') + `<div class="${Store.staff ? 'cols' : 'narrow'}">${Store.staff ? `<form class="card" data-form="announce"><h3>發公告</h3><label>給誰<select name="cabinet">${opts([['', '全場'], ...cabinets().map(c => [c.id, c.data.name])])}</select></label><label>標題<input name="title" required maxlength="120"></label><label>內容<textarea name="text" required maxlength="6000"></textarea></label><button class="primary">發布</button></form>` : ''}
    <div>${list.map(a => `<article class="card"><div class="row"><span class="tag ${a.cabinet ? 'blue' : ''}">${a.cabinet ? esc(cabName(a.cabinet) || '陣營') : '全場'}</span><span class="mute">${esc(a.data.by)}　${esc(clock(a.created_at))}</span></div><h3>${esc(a.data.title)}</h3><p class="body">${linkify(a.data.text)}</p>${Store.staff ? `<button class="link red" data-act="drop" data-id="${esc(a.id)}">刪除</button>` : ''}</article>`).join('') || empty('還沒有公告。')}</div></div>`;
};
SUBMIT.announce = async v => { await CD.call('cd_put', { p_room: Store.room, p_kind: 'announce', p_id: null, p: v }); toast('公告已發布'); };
