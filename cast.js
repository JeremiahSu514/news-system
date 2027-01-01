// 人物卡、代表的「我的人物」、退場名冊，以及總覽上的地圖。
let castPick = false, picked = new Set();
const resSummary = c => { const d = partOf('dossier', c)?.data; return d ? [d.place && `在${d.place}`, d.units?.length && d.units.map(u => `${u.name} ${u.n}`).join('、')].filter(Boolean).join('　') : ''; };
const castCard = c => { const s = Store.staff, on = picked.has(c.id);
  return `<button class="card cast1${on ? ' on' : ''}" data-act="${castPick ? 'pickCast' : 'sheet'}" data-s="cast" data-id="${esc(c.id)}"${castPick ? ` aria-pressed="${on}"` : ''}>${face(c)}<span><b class="t">${esc(c.data.name)}</b><small>${esc(c.data.country || '沒有指定國家')}${c.data.out ? '　已退場' : ''}</small>${s && resSummary(c) ? `<small>${esc(resSummary(c))}</small>` : ''}</span></button>`; };
const groupCast = list => [...cabinets().map(c => [c.data.name, list.filter(x => x.cabinet === c.id)]), ['未分陣營', list.filter(x => !x.cabinet || !CD.find(x.cabinet))]].filter(([, l]) => l.length)
  .map(([t, l]) => `<h3 class="sec">${esc(t)}<b class="num">${l.length}</b></h3><div class="grid cards">${l.sort((a, b) => a.data.out - b.data.out).map(castCard).join('')}</div>`).join('');
VIEWS.cast = () => {
  if (!Store.staff) return myCast();
  const list = casts(), missing = [...new Set([...COUNTRIES, ...lands()])].filter(n => !castOf(n));
  $('#view').innerHTML = head('人物', `${list.filter(c => !c.data.out).length} 位在場`, `<button data-act="castPick">${castPick ? '完成' : '多選'}</button><button data-act="sheet" data-s="castImport">批次匯入</button><button class="primary" data-act="sheet" data-s="cast" data-id="">新增人物</button>`)
    + (castPick ? `<div class="card flat bulk row"><b>已選 ${picked.size} 位</b><button data-act="bulkAll">${picked.size ? '全部取消' : '全選'}</button><span class="push row"><button data-act="bulk" data-v="move">換陣營</button><button data-act="bulk" data-v="msg">寄信</button><button data-act="bulk" data-v="back">復出</button><button data-act="bulk" data-v="out">退場</button></span></div>` : '')
    + (groupCast(list) || `<div class="card"><h3>還沒有人物</h3><p class="body">每個國家一張人物卡，代表會在「我的人物」看到自己的身分、位置、資源和部隊。</p><div class="row gap"><button class="primary" data-act="castFill">帶入阿盟 22 國</button></div></div>`)
    + (list.length && missing.length ? `<p class="gap"><button class="link" data-act="castFill">替還沒有人物卡的 ${missing.length} 國各建一張</button></p>` : '');
};
function myCast() {
  const me = myLand(), c = castOf(me), p = partOf('profile', c)?.data, d = partOf('dossier', c), same = casts().filter(x => c?.cabinet && x.cabinet === c.cabinet && x.id !== c.id && !x.data.out), rest = casts().filter(x => x.id !== c?.id && !same.includes(x) && !x.data.out && x.data.country !== me), cab = CD.find(c?.cabinet);
  const gone = !c && casts().filter(x => x.data.country === me && x.data.out).at(-1);
  $('#view').innerHTML = head(c ? c.data.name : me, c ? `${esc(me)}${cab ? `　${esc(cab.data.name)}` : ''}` : '')
    + (c ? `<div class="bento"><section class="card hero dossier">${face(c, 'big')}<div><p class="body read">${esc(p?.about || '還沒有簡介。')}</p>${d?.data.file ? `<button data-act="openFile" data-id="${esc(d.id)}">下載人物檔案</button>` : ''}</div></section>
      <section class="card tile"><small>位置</small><h3>${esc(d?.data.place || '未設定')}</h3>${cab?.data.map ? `<a href="${esc(cab.data.map)}" target="_blank" rel="noopener">開啟地圖</a>` : ''}</section>
      <section class="card tile"><small>部隊</small>${d?.data.units?.length ? `<ul class="plain">${d.data.units.map(u => `<li><span>${esc(u.name)}</span><b class="num">${u.n}</b></li>`).join('')}</ul>` : '<p class="mute">沒有部隊。</p>'}</section>
      <section class="card tile full"><small>資源</small><p class="body read">${esc(d?.data.assets || '還沒有列出資源。')}</p></section></div>`
      : `<div class="card"><h3>${gone ? `${esc(gone.data.name)}已退場` : '還沒有人物卡'}</h3><p class="body">${gone ? `原因：${esc(gone.data.cause)}。等總監安排新的人物後，就可以繼續送指令。` : '沒有人物卡也可以照常送指令和傳信。'}</p></div>`)
    + (same.length ? `<h3 class="sec">同陣營</h3><div class="grid cards">${same.map(castCard).join('')}</div>` : '') + (rest.length ? `<h3 class="sec">其他人物</h3><div class="grid cards">${rest.map(castCard).join('')}</div>` : '');
}
SHEETS.cast = id => {
  const c = id && CD.find(id); if (id && !c) return null;
  const p = partOf('profile', c)?.data, d = partOf('dossier', c);
  if (!Store.staff) return { title: esc(c.data.name), body: `<div class="dossier">${face(c, 'big')}<div><p class="mute">${esc(c.data.country)}${c.cabinet ? `　${esc(cabName(c.cabinet))}` : ''}</p><p class="body read">${esc(p?.about || (p ? '還沒有簡介。' : ''))}</p></div></div>` };
  const have = d?.data.units || [], btn = (a, t, k = '') => `<button type="button" class="${k}" data-act="oneCast" data-v="${a}" data-id="${esc(id)}">${t}</button>`;
  return { title: c ? esc(c.data.name) : '新增人物', body: `${c ? `<div class="row gapb">${face(c, 'big')}<span class="push row">${c.data.country ? btn('msg', '寄信') : ''}${c.data.out ? btn('back', '復出') : btn('out', '退場')}</span></div>${c.data.out ? `<p class="note">已退場：${esc(c.data.cause)}</p>` : ''}` : ''}
    <form data-form="cast" data-id="${esc(id)}"><div class="two"><label>國家<input name="country" list="countries" maxlength="40" value="${esc(c?.data.country || '')}" autocomplete="off"></label><label>姓名或職稱<input name="name" maxlength="60" value="${esc(c?.data.name || '')}" placeholder="例如：埃及總統"></label></div>${countryList()}
    <label>陣營<select name="cabinet" data-was="${esc(c?.cabinet || '')}">${opts([['', '未分陣營'], ...cabinets().map(x => [x.id, x.data.name])], c?.cabinet || '')}</select></label>
    <label>簡介<textarea name="about" maxlength="4000">${esc(p?.about || '')}</textarea></label>
    <fieldset><legend>只有本人和後台看得到</legend><label>位置<input name="place" maxlength="200" value="${esc(d?.data.place || '')}"></label><label>資源<textarea name="assets" maxlength="4000">${esc(d?.data.assets || '')}</textarea></label>
      ${units().length ? `<div class="unitin">${units().map(u => `<label>${esc(u.data.name)}<input type="number" min="0" max="1000000" name="u|${esc(u.data.name)}" value="${have.find(x => x.name === u.data.name)?.n || 0}"></label>`).join('')}</div>` : ''}
      <label>人物檔案（PDF，2 MB 以內）<input name="bio" type="file" accept="application/pdf"></label>${d?.data.file ? `<p class="mute gapb">目前：${esc(d.data.file)}　<button type="button" class="link" data-act="openFile" data-id="${esc(d.id)}">下載</button></p>` : ''}</fieldset>
    <label>頭像<input name="pic" type="file" accept="image/*"></label>
    <div class="row"><button class="primary">儲存</button>${c ? `<button type="button" class="link red push" data-act="drop" data-id="${esc(id)}" data-ask="刪除這張人物卡？指令和信件會保留。無法復原。">刪除</button>` : ''}</div></form>` };
};
SUBMIT.cast = async (v, form) => {
  const c = form.dataset.id && CD.find(form.dataset.id), old = partOf('profile', c)?.data, bio = form.elements.bio.files[0], pic = form.elements.pic.files[0];
  if (!v.country.trim() && !v.name.trim()) throw new Error('請填國家或姓名');
  if (bio && (bio.size > MAX_FILE || bio.type !== 'application/pdf')) throw new Error('人物檔案請用 2 MB 以內的 PDF');
  const p = { country: v.country, name: v.name, cabinet: v.cabinet, about: v.about, place: v.place, assets: v.assets, pic: pic ? await shrink(pic, 256, true) : old?.pic || '' };
  const u = Object.entries(v).filter(([k]) => k.startsWith('u|')); if (u.length) p.units = u.map(([k, n]) => ({ name: k.slice(2), n: Math.round(Number(n)) || 0 }));
  const id = await CD.call('cd_put', { p_room: Store.room, p_kind: 'cast', p_id: c?.id || null, p });
  if (bio) await CD.upload(partOf('dossier', { id }).id, { name: bio.name, type: bio.type, data: await readFile(bio) });
  closeSheet(); toast('已儲存');
};
ACTIONS.openFile = async el => { const f = await CD.file(el.dataset.id); const a = document.createElement('a'); a.href = blobOf(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return 'still'; };
// 退場、復出、換陣營、寄信：單張和多選共用
async function castAct(a, ids) {
  if (!ids.length) throw new Error('還沒有選人');
  const names = ids.map(i => CD.find(i)?.data.name).join('、');
  if (a === 'msg') { openSheet('castMsg', '', { to: [...new Set(ids.map(i => CD.find(i)?.data.country).filter(Boolean))] }); return 'still'; }
  if (a === 'move') { openSheet('castMove', '', { ids }); return 'still'; }
  let v = '';
  if (a === 'out') { v = prompt(`${names}退場的原因（例如：遇刺、政變下台、辭職）`); if (!v) return 'still'; }
  await CD.call('cd_cast', { p_room: Store.room, p_ids: ids, p_act: a, p_val: v });
  toast(a === 'out' ? '已退場' : '已復出');
}
ACTIONS.oneCast = async el => castAct(el.dataset.v, [el.dataset.id]);
ACTIONS.bulk = async el => castAct(el.dataset.v, [...picked]);
ACTIONS.castPick = async () => { castPick = !castPick; picked.clear(); };
ACTIONS.pickCast = async el => { const i = el.dataset.id; picked.has(i) ? picked.delete(i) : picked.add(i); };
ACTIONS.bulkAll = async () => { picked = new Set(picked.size ? [] : casts().map(c => c.id)); };
SHEETS.castMsg = (_, o) => ({ title: '以記者團名義寄信', body: `<form data-form="castMsg"><p class="gapb">寄給 <b>${esc(o.to.join('、'))}</b></p><label>內容<textarea name="text" required maxlength="2000" class="tall"></textarea></label><button class="primary">寄出</button></form>` });
SUBMIT.castMsg = async v => { await CD.call('cd_msg', { p_room: Store.room, p_to: sheet.to, p_text: v.text }); closeSheet(); toast('已送達'); };
SHEETS.castMove = (_, o) => ({ title: '換陣營', body: `<form data-form="castMove"><p class="gapb">${esc(o.ids.map(i => CD.find(i)?.data.name).join('、'))}</p><label>陣營<select name="cabinet">${opts([['', '未分陣營'], ...cabinets().map(x => [x.id, x.data.name])])}</select></label><button class="primary">儲存</button></form>` });
SUBMIT.castMove = async v => { await CD.call('cd_cast', { p_room: Store.room, p_ids: sheet.ids, p_act: 'move', p_val: v.cabinet }); picked.clear(); closeSheet(); toast('已換陣營'); };
ACTIONS.castFill = async () => {
  const list = [...new Set([...COUNTRIES, ...lands()])].filter(n => !castOf(n));
  if (!confirm(`替 ${list.length} 國各建一張人物卡？名稱先用國名，之後可以改。`)) return 'still';
  for (const [i, country] of list.entries()) { toast(`建立中 ${i + 1}／${list.length}`); await CD.call('cd_put', { p_room: Store.room, p_kind: 'cast', p_id: null, p: { country, name: country } }); }
  toast(`已建立 ${list.length} 張`);
};
SHEETS.castImport = () => ({ title: '批次匯入', body: `<form data-form="castImport"><p class="body gapb">在 Excel 或 Google 試算表排好四欄，選取後直接貼上：國家、姓名或職稱、陣營、簡介。</p><label>貼上表格<textarea name="rows" class="tall" required placeholder="埃及	埃及總統	北非	主導停火談判"></textarea></label><p class="mute gapb">已有人物卡的國家會更新，不會重複。${isDir() ? '沒有的陣營會自動建立。' : '陣營要先由總監建立。'}</p><button class="primary">匯入</button></form>` });
SUBMIT.castImport = async v => {
  const rows = v.rows.split(/\r?\n/).map(l => l.split('\t').map(s => s.trim().replace(/^"|"$/g, ''))).filter(r => r[0] && r[0] !== '國家');
  const cab = {};
  for (const n of new Set(rows.map(r => r[2]).filter(Boolean))) {
    cab[n] = cabinets().find(c => c.data.name === n)?.id;
    if (!cab[n]) { if (!isDir()) throw new Error(`沒有「${n}」這個陣營`); cab[n] = await CD.call('cd_put', { p_room: Store.room, p_kind: 'cabinet', p_id: null, p: { name: n } }); }
  }
  for (const [i, [country, name, c, about]] of rows.entries()) {
    const old = castOf(country), pr = partOf('profile', old)?.data;
    toast(`匯入中 ${i + 1}／${rows.length}`);
    await CD.call('cd_put', { p_room: Store.room, p_kind: 'cast', p_id: old?.id || null, p: { country, name: name || old?.data.name || country, cabinet: cab[c] || old?.cabinet || '', about: about || pr?.about || '', pic: pr?.pic || '' } });
  }
  closeSheet(); toast(`已匯入 ${rows.length} 筆`);
};

/* ---------- 退場名冊 ---------- */
VIEWS.gone = () => {
  const list = casts().filter(c => c.data.out).sort((a, b) => Date.parse(b.data.outAt) - Date.parse(a.data.outAt));
  $('#view').innerHTML = head('退場名冊') + `<div class="grid cards">${list.map(c => `<article class="card tomb">${face(c, 'big')}<b class="t">${esc(c.data.name)}</b>${c.data.country ? `<small>${esc(c.data.country)}</small>` : ''}<p>${esc(c.data.cause)}</p><small>${esc(clock(c.data.outAt))}</small>${Store.staff ? `<button data-act="oneCast" data-v="back" data-id="${esc(c.id)}">復出</button>` : ''}</article>`).join('') || empty('目前沒有人退場。')}</div>`;
};
