// 當地媒體：同一件事，各國媒體各自怎麼報。報導由記者團撰寫，用「國家＋媒體」署名，不冒用真實媒體的名字。
// links 是現實中的媒體，供記者團和代表對照立場。要增加國家，照格式加一行。
const OUTLETS = [
  { name: '巴勒斯坦媒體', city: '拉馬拉', c: '#248a3d', links: [['WAFA 通訊社', 'wafa.ps'], ["Ma'an", 'maannews.net']] },
  { name: '以色列媒體', city: '特拉維夫', c: '#0071e3', links: [['Haaretz', 'haaretz.com'], ['Kan', 'kan.org.il']] },
  { name: '埃及媒體', city: '開羅', c: '#b25000', links: [['Al-Ahram', 'ahram.org.eg'], ['Mada Masr', 'madamasr.com']] },
  { name: '約旦媒體', city: '安曼', c: '#d70015', links: [['Petra 通訊社', 'petra.gov.jo'], ['7iber', '7iber.com']] },
  { name: '黎巴嫩媒體', city: '貝魯特', c: '#1d7f4f', links: [["L'Orient-Le Jour", 'lorientlejour.com'], ['Daraj', 'daraj.media']] },
  { name: '敘利亞媒體', city: '大馬士革', c: '#6e6e73', links: [['SANA 通訊社', 'sana.sy'], ['Enab Baladi', 'enabbaladi.net']] },
  { name: '沙烏地媒體', city: '利雅德', c: '#00703c', links: [['SPA 通訊社', 'spa.gov.sa'], ['Al Arabiya', 'alarabiya.net']] },
  { name: '卡達媒體', city: '杜哈', c: '#8944ab', links: [['Al Jazeera', 'aljazeera.com']] },
  { name: '阿聯媒體', city: '阿布達比', c: '#a05a00', links: [['WAM 通訊社', 'wam.ae'], ['The National', 'thenationalnews.com']] },
  { name: '伊拉克媒體', city: '巴格達', c: '#c93400', links: [['INA 通訊社', 'ina.iq'], ['Rudaw', 'rudaw.net']] },
  { name: '伊朗媒體', city: '德黑蘭', c: '#0e7c86', links: [['IRNA 通訊社', 'irna.ir']] },
  { name: '葉門媒體', city: '亞丁', c: '#a2452f', links: [['Saba 通訊社', 'sabanew.net']] },
  { name: '土耳其媒體', city: '伊斯坦堡', c: '#c5003e', links: [['Anadolu 通訊社', 'aa.com.tr']] }
];
const outlet = name => OUTLETS.find(o => o.name === name) || { name, city: '', c: '#6e6e73', links: [] };
const outletColor = p => outlet(p.data.station?.name).c;
const localPost = (name, title, body, a = agenda(), date = today()) => ({ form: '當地報導', title, body, status: 'published', station: { name, city: outlet(name).city }, agendaTitle: a?.data.title || '', agendaId: a?.id || '', date, at: stamp() });
const localPosts = () => by('post').filter(p => isPublished(p) && isLocal(p));
let mediaPick = '';
VIEWS.media = () => {
  const all = localPosts().reverse(), have = OUTLETS.filter(o => all.some(p => p.data.station.name === o.name));
  if (mediaPick && !have.some(o => o.name === mediaPick)) mediaPick = '';
  const list = all.filter(p => !mediaPick || p.data.station.name === mediaPick);
  $('#view').innerHTML = head('當地媒體', '同一件事，各國媒體怎麼報')
    + (Store.staff ? fold('local', '撰寫當地報導', `<form data-form="local"><label>媒體<select name="outlet" required>${opts([['', '請選擇'], ...OUTLETS.map(o => [o.name, `${o.name}（${o.city}）`])])}</select></label>
      <label>標題<input name="title" required maxlength="120"></label><label>內文<textarea name="body" required maxlength="8000"></textarea></label><button class="primary">發布</button></form>`, 'card compose') : '')
    + (have.length > 1 ? `<div class="chips">${[['', '全部'], ...have.map(o => [o.name, o.name])].map(([v, t]) => `<button data-act="mediaPick" data-v="${esc(v)}" class="${v === mediaPick ? 'on' : ''}">${esc(t)}</button>`).join('')}</div>` : '')
    + `<div class="grid wide">${list.map(p => `<article class="card lift outlet" style="--c:${outletColor(p)}"><div class="row"><b class="source">${esc(p.data.station.name)}</b><small>${esc(p.data.station.city || outlet(p.data.station.name).city)}</small><span class="tag push">模擬</span></div>
      <h3>${esc(p.data.title)}</h3><div class="body">${linkify(p.data.body)}</div><small>${esc(p.data.agendaTitle)}　${esc(dayOf(p))}</small>${showTools(p)}${replies(p.id)}</article>`).join('') || empty('還沒有當地報導。')}</div>
    <h3 class="sec">現實中的媒體</h3><div class="card flat links">${OUTLETS.map(o => `<div><b>${esc(o.name.replace('媒體', ''))}</b>${o.links.map(([n, u]) => `<a href="https://${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`).join('')}</div>`).join('')}</div>`;
};
ACTIONS.mediaPick = async el => { mediaPick = el.dataset.v; };
SUBMIT.local = async v => { await Store.add('post', localPost(v.outlet, v.title, v.body)); opened.delete('local'); toast('報導已發布'); };
