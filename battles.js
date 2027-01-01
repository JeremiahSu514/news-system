// 戰役：後台設定雙方，指揮官各自交作戰計畫，兩份同時攤開來裁決，再做成新聞。部隊數量也在這裡分配。
const units = () => CD.items('unit');
const planOf = (b, k) => CD.items('plan').find(p => p.data.ref === b.id && p.data.side === k);
let battlePage = 'list';
const force = s => { const sum = new Map(); for (const n of [s.lead, ...s.with]) for (const u of partOf('dossier', castOf(n))?.data.units || []) sum.set(u.name, (sum.get(u.name) || 0) + u.n); return [...sum].map(([n, c]) => `${n} ${c}`).join('、'); };
VIEWS.battles = () => {
  const s = Store.staff, list = CD.items('battle').reverse();
  const card = b => `<button class="card battle" data-act="sheet" data-s="battle" data-id="${esc(b.id)}"><span class="row"><span class="tag ${b.data.done ? '' : 'red'}">${b.data.done ? '已結束' : '進行中'}</span><span class="mute">${esc(clock(b.created_at))}</span></span><b class="t">${esc(b.data.title)}</b>
    <span class="versus">${b.data.sides.map((x, k) => `<span><b>${esc(x.lead)}</b><small>${x.with.length ? esc(x.with.join('、')) : '沒有協同國'}</small>${s || planOf(b, k) ? `<span class="tag ${planOf(b, k) ? 'green' : 'orange'}">${planOf(b, k) ? '計畫已交' : '還沒交計畫'}</span>` : ''}</span>`).join('<i>對</i>')}</span></button>`;
  const grid = () => { const l = casts().filter(c => !c.data.out); return `<div class="cols"><form class="card" data-form="unit"><h3>部隊種類</h3><div class="say"><input name="name" required maxlength="30" placeholder="例如：裝甲營" aria-label="部隊名稱"><button class="primary">新增</button></div>
      <ul class="plain">${units().map(u => `<li><span>${esc(u.data.name)}</span><button type="button" class="link" data-act="renameUnit" data-id="${esc(u.id)}">改名</button><button type="button" class="link red" data-act="drop" data-id="${esc(u.id)}">刪除</button></li>`).join('')}</ul></form>
      <form class="card" data-form="army"><h3>各國數量</h3>${!units().length || !l.length ? `<p class="mute">${units().length ? '先到「人物」建立人物卡。' : '先新增部隊種類。'}</p>` : `<p class="mute">填 0 的種類，該國不會看到。</p><div class="scroll"><table><thead><tr><th>國家</th>${units().map(u => `<th>${esc(u.data.name)}</th>`).join('')}</tr></thead><tbody>${l.map(c => { const have = partOf('dossier', c)?.data.units || []; return `<tr><th>${esc(c.data.country || c.data.name)}</th>${units().map(u => `<td><input type="number" min="0" max="1000000" name="n|${esc(c.id)}|${esc(u.id)}" value="${have.find(x => x.name === u.data.name)?.n || 0}" aria-label="${esc(c.data.country + u.data.name)}"></td>`).join('')}</tr>`; }).join('')}</tbody></table></div><button class="primary gap">儲存</button>`}</form></div>`; };
  $('#view').innerHTML = head('戰役', '', s ? seg('battlePage', [['list', '戰役'], ['units', '部隊']], battlePage) + '<button class="primary" data-act="sheet" data-s="battleEdit" data-id="">新增戰役</button>' : '')
    + (s && battlePage === 'units' ? grid() : `<div class="grid wide">${list.map(card).join('') || empty(s ? '還沒有戰役。按「新增戰役」設定雙方。' : '目前沒有和你有關的戰役。')}</div>`);
};
ACTIONS.battlePage = async el => { battlePage = el.dataset.v; };
SUBMIT.unit = async v => { await CD.call('cd_put', { p_room: Store.room, p_kind: 'unit', p_id: null, p: v }); toast('已新增'); };
ACTIONS.renameUnit = async el => { const n = prompt('部隊名稱', CD.find(el.dataset.id).data.name); if (!n) return 'still'; await CD.call('cd_put', { p_room: Store.room, p_kind: 'unit', p_id: el.dataset.id, p: { name: n } }); };
SUBMIT.army = async v => {
  const per = {};
  for (const [k, n] of Object.entries(v)) { const [, c, u] = k.split('|'); (per[c] ||= []).push({ name: CD.find(u)?.data.name, n: Math.round(Number(n)) || 0 }); }
  let done = 0;
  for (const [id, list] of Object.entries(per)) {
    const c = CD.find(id), have = partOf('dossier', c)?.data.units || [], want = list.filter(x => x.n > 0);
    if (!c || JSON.stringify(have.map(x => [x.name, x.n]).sort()) === JSON.stringify(want.map(x => [x.name, x.n]).sort())) continue;
    await CD.call('cd_put', { p_room: Store.room, p_kind: 'cast', p_id: id, p: { name: c.data.name, country: c.data.country, cabinet: c.cabinet, units: want } }); done++;
  }
  toast(done ? `已更新 ${done} 國` : '沒有變動');
};
SHEETS.battleEdit = id => {
  const b = id && CD.find(id); if (id && !b) return null;
  const side = k => { const x = b?.data.sides[k]; return `<fieldset><legend>${k ? '另一方' : '一方'}</legend><label>指揮官<select name="lead${k}" required>${opts([['', '請選擇'], ...lands()], x?.lead || '')}</select></label><label>協同國</label>${landPick('with' + k, { on: x?.with || [] })}</fieldset>`; };
  return { title: b ? '修改戰役' : '新增戰役', body: `<form data-form="battle" data-id="${esc(id)}"><label>名稱<input name="title" required maxlength="120" value="${esc(b?.data.title || '')}"></label>${side(0)}${side(1)}${b ? '<p class="note">更動任一方的國家，已交的計畫會清掉。</p>' : '<p class="mute gapb">計畫由指揮官寫；協同國的部隊算進同一方。</p>'}<button class="primary">${b ? '儲存' : '建立並通知雙方'}</button></form>` };
};
SUBMIT.battle = async (v, form) => {
  const old = form.dataset.id && CD.find(form.dataset.id).data;
  await CD.call('cd_put', { p_room: Store.room, p_kind: 'battle', p_id: form.dataset.id || null, p: { title: v.title, sides: [0, 1].map(k => ({ lead: v['lead' + k], with: many(form, 'with' + k) })), done: !!old?.done, news: old?.news || '' } });
  closeSheet(); toast(old ? '已儲存' : '戰役已建立');
};
SHEETS.battle = id => {
  const b = CD.find(id); if (!b) return null;
  const s = Store.staff, me = myLand(), d = b.data;
  const plan = (x, k) => { const p = planOf(b, k), mine_ = !s && (x.lead === me || x.with.includes(me)), f = force(x);
    return `<section class="inset"><h3>${esc(x.lead)}</h3><p class="mute">${x.with.length ? '協同：' + esc(x.with.join('、')) : '沒有協同國'}${(s || mine_) && f ? `<br>部隊：${esc(f)}` : ''}</p>
      ${s || mine_ ? (!s && x.lead === me && !d.done ? `<form data-form="plan" data-id="${esc(id)}"><label>作戰計畫<textarea class="tall" name="text" required maxlength="6000" placeholder="用什麼部隊、從哪裡、先做什麼，遇到抵抗怎麼辦">${esc(p?.data.text || '')}</textarea></label><button class="primary">${p ? '更新計畫' : '送出計畫'}</button></form>` : p ? `<p class="body read">${esc(p.data.text)}</p><p class="mute">${esc(clock(p.updated_at))}</p>` : '<p class="mute">還沒交計畫。</p>') : ''}</section>`; };
  return { title: esc(d.title), body: `<div class="duel">${d.sides.map(plan).join('')}</div>${s ? `<div class="row gap"><button class="primary" data-act="writeNews" data-from="${esc(id)}">裁決並寫成新聞</button><button data-act="sheet" data-s="battleEdit" data-id="${esc(id)}">修改</button><button data-act="battleDone" data-id="${esc(id)}">${d.done ? '重新開啟' : '結束戰役'}</button><button class="link red push" data-act="drop" data-id="${esc(id)}" data-ask="刪除這場戰役和雙方計畫？無法復原。">刪除</button></div>` : ''}` };
};
ACTIONS.battleDone = async el => { const b = CD.find(el.dataset.id); await CD.call('cd_put', { p_room: Store.room, p_kind: 'battle', p_id: b.id, p: { ...b.data, done: !b.data.done } }); toast(b.data.done ? '已重新開啟' : '戰役已結束'); };
SUBMIT.plan = async (v, form) => { await CD.call('cd_plan', { p_id: form.dataset.id, p_text: v.text }); toast('計畫已送出'); };
