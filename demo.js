// 示範版（網址加 ?demo）：不連真正的資料庫，在這個瀏覽器裡跑一份 PostgreSQL（PGlite），執行和正式版相同的 SQL 檔。
// 資料只在這個分頁，重新整理就還原。
window.DEMO = true;
(function () {
  const PG = 'https://cdn.jsdelivr.net/npm/@electric-sql/pglite@0.3.14/dist/index.js';
  const person = n => n && ({ sub: '00000000-0000-4000-8000-' + [...new TextEncoder().encode(n)].map(b => b.toString(16).padStart(2, '0')).join('').padEnd(12, '0').slice(-12), email: n + '@jeremiahsu514.github.io', role: 'authenticated' });
  const copy = x => x === undefined ? null : JSON.parse(JSON.stringify(x));

  async function boot(seeded) {
    const { PGlite } = await import(PG), db = new PGlite(), subs = new Set(), users = {}, kinds = {};
    const sql = (who, text, p = []) => db.transaction(async tx => {
      await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(who || {})]);
      await tx.exec('set local role ' + (who ? 'authenticated' : 'anon'));
      return (await tx.query(text, p)).rows;
    });
    // Supabase 本來就有的角色和登入函式
    await db.exec(`create role anon; create role authenticated; create schema auth; grant usage on schema auth, public to anon, authenticated;
      create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
      create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt()->>'sub')::uuid $$; grant execute on all functions in schema auth to anon, authenticated;
      alter default privileges in schema public grant all on tables to anon, authenticated; alter default privileges in schema public grant execute on functions to anon, authenticated;
      create publication supabase_realtime;`);
    const q = new URL(document.querySelector('script[src*="demo.js"]')?.src || location).search;
    for (const f of ['schema', 'upgrade', 'upgrade2', 'upgrade3', 'crisis']) await db.exec(await (await fetch(f + '.sql' + q)).text());
    for (const r of (await db.query("select proname n, proretset s, prorettype::regtype::text t from pg_proc where pronamespace = 'public'::regnamespace")).rows) kinds[r.n] = r;
    // 即時通知：每筆變動發一次，讀得到的人才收到
    await db.exec(`create function demo_ping() returns trigger language plpgsql as $$ declare r jsonb := to_jsonb(coalesce(new, old)); begin
      perform pg_notify('ping', jsonb_build_object('t', tg_table_name, 'op', tg_op, 'id', r->>'id', 'room', r->>'room', 'path', r->>'path')::text); return null; end $$;`);
    for (const t of ['items', 'cd_items', 'floor_docs']) await db.exec(`create trigger demo_ping after insert or update or delete on public.${t} for each row execute function demo_ping()`);
    await db.listen('ping', text => setTimeout(async () => {
      const m = JSON.parse(text);
      for (const c of [...subs]) for (const h of c.h) {
        if (h.f.table !== m.t || (h.f.filter && h.f.filter !== 'room=eq.' + m.room)) continue;
        if (m.op === 'DELETE') { h.cb({ eventType: 'DELETE', new: {}, old: { id: m.id } }); continue; }
        const [r] = await sql(c.who(), m.t === 'floor_docs' ? 'select to_jsonb(q) r from public.floor_docs q where room = $1 and path = $2' : `select to_jsonb(q) r from public.${m.t} q where id = $1`, m.t === 'floor_docs' ? [m.room, m.path] : [m.id]).catch(() => []);
        if (r) h.cb({ eventType: m.op, new: copy(r.r), old: {}, errors: null });
      }
    }, 15));
    const host = { db, sql, subs, users, kinds, person };
    if (seeded) await seed(host);
    return host;
  }

  /* ---------- 示範資料 ---------- */
  async function seed({ db, sql, person, kinds }) {
    const rpc = async (n, f, ...a) => (await sql(person(n), `select ${kinds[f].t === 'void' ? '' : 'to_json'}(public.${f}(${a.map((_, i) => '$' + (i + 1)).join(',')}))${kinds[f].t === 'void' ? '::text' : ''} r`, a.map(x => x && typeof x === 'object' ? JSON.stringify(x) : x)))[0].r;
    const room = (await rpc('director', 'open_room')).room, codes = await rpc('director', 'room_codes', room, null);
    await rpc('chair_lin', 'use_code', codes.chair);
    for (const n of ['press_wu', 'press_chen']) await rpc(n, 'use_code', codes.press);
    const who = { egypt: '埃及', jordan: '約旦', saudi: '沙烏地阿拉伯', palestine: '巴勒斯坦', lebanon: '黎巴嫩', yemen: '葉門', qatar: '卡達', iraq: '伊拉克', syria: '敘利亞', algeria: '阿爾及利亞' };
    for (const [n, c] of Object.entries(who)) { await rpc(n, 'use_code', codes.member); await rpc(n, 'pick_country', room, c); }
    await rpc('director', 'set_places', room, [{ id: person('press_wu').sub, kind: 'press', name: '吳編輯' }, { id: person('press_chen').sub, kind: 'press', name: '陳編輯' }, { id: person('chair_lin').sub, kind: 'chair', name: '林主席' }]);
    await rpc('director', 'cd_set', room, { title: '阿拉伯國家聯盟首腦理事會', clock: '1974 年 10 月 27 日', timer: 30, credits: 20 });
    const cab = {};
    for (const n of ['前線國家', '海灣國家', '北非與紅海']) cab[n] = await rpc('director', 'cd_put', room, 'cabinet', null, { name: n });
    for (const n of ['步兵營', '運輸機', '醫療隊']) await rpc('press_wu', 'cd_put', room, 'unit', null, { name: n });
    const cards = [['埃及', '埃及總統', '北非與紅海', '主導停火談判，也要顧及國內對巴勒斯坦的支持。', '開羅', '蘇伊士運河管理權、外交斡旋管道', [['步兵營', 6], ['運輸機', 4]]], ['約旦', '約旦國王', '前線國家', '境內有大量巴勒斯坦難民，最在意難民身分與邊界。', '安曼', '難民營行政、約旦河西岸聯絡人', [['步兵營', 4], ['醫療隊', 3]]],
      ['沙烏地阿拉伯', '沙烏地國王', '海灣國家', '以資金和石油影響各國立場。', '利雅德', '石油基金、兩聖地的宗教地位', [['運輸機', 8]]], ['巴勒斯坦', '巴解組織主席', '前線國家', '爭取唯一合法代表地位與難民回歸權。', '貝魯特', '各國難民營的組織網絡', []],
      ['黎巴嫩', '黎巴嫩總統', '前線國家', '國內教派平衡脆弱，擔心戰事外溢。', '貝魯特', '', []], ['葉門', '葉門主席', '北非與紅海', '控制曼德海峽出口。', '沙那', '紅海沿岸哨站', [['步兵營', 2]]], ['卡達', '卡達埃米爾', '海灣國家', '願意出資，也願意當中間人。', '杜哈', '', []],
      ['伊拉克', '伊拉克總統', '前線國家', '反對任何讓步。', '巴格達', '', [['步兵營', 7]]], ['敘利亞', '敘利亞總統', '前線國家', '戈蘭高地是底線。', '大馬士革', '', [['步兵營', 8]]], ['阿爾及利亞', '阿爾及利亞主席', '北非與紅海', '以反殖民經驗支持解放運動。', '阿爾及爾', '', []]];
    const ids = {};
    for (const [country, name, c, about, place, assets, units] of cards) ids[country] = await rpc('press_wu', 'cd_put', room, 'cast', null, { country, name, cabinet: cab[c], about, place, assets, units: units.map(([name, n]) => ({ name, n })) });
    const gone = await rpc('press_wu', 'cd_put', room, 'cast', null, { country: '', name: '黎巴嫩前總理', cabinet: cab['前線國家'], about: '主張中立，任內無法壓住各派民兵。' });
    await rpc('press_wu', 'cd_cast', room, [gone], 'out', '內閣總辭');
    const add = async (n, kind, data) => (await sql(person(n), 'insert into public.items (room, kind, data) values ($1, $2, $3) returning id', [room, kind, JSON.stringify(data)]))[0].id;
    const title1 = '難民身分由誰認定', title2 = '誰能代表巴勒斯坦', desk = { name: '記者團', real: '' };
    const a1 = await add('chair_lin', 'agenda', { title: title1, summary: '各國登記標準不同，同一個家庭在不同國家有不同身分。', status: 'closed' });
    await add('press_wu', 'post', { form: 'Breaking News', title: '約旦宣布重新登記境內難民，邊境出現排隊人潮', body: '約旦內政部門今天開始重新登記境內巴勒斯坦難民。安曼方面說，這是為了統一糧食配給；部分難民擔心登記後會失去回歸資格，連夜前往登記站詢問。\n\n黎巴嫩與敘利亞要求約旦說明新證件是否影響跨境通行。', status: 'published', station: desk, agendaTitle: title1, agendaId: a1 });
    await add('press_wu', 'event', { type: 'state', agendaId: a1, agendaTitle: title1, rows: [{ place: '約旦河谷', now: '登記站外排隊人數增加，秩序大致平穩。', trend: '升溫' }, { place: '貝魯特南郊', now: '難民營自行設置檢查點。', trend: '升溫' }, { place: '西奈半島', now: '停火線沒有新的交火。', trend: '降溫' }] });
    const a2 = await add('chair_lin', 'agenda', { title: title2, summary: '理事會是否承認單一代表，以及由誰在國際場合發言。', status: 'open' });
    await add('press_chen', 'post', { form: '當地報導', title: '代表權之爭牽動難民營', body: '貝魯特的難民營今天張貼出兩份互相矛盾的公告，各自宣稱代表居民。多名居民說，他們只想知道孩子能不能上學。', status: 'published', station: { name: '黎巴嫩媒體', city: '貝魯特' }, agendaTitle: title2, agendaId: a2 });
    await add('press_chen', 'post', { form: '當地報導', title: '安曼：承認代表不等於放棄西岸', body: '官員說，約旦可以支持巴勒斯坦人在國際場合發言，但約旦河西岸的行政安排要另外談。', status: 'published', station: { name: '約旦媒體', city: '安曼' }, agendaTitle: title2, agendaId: a2 });
    await add('press_wu', 'post', { form: 'Breaking News', title: '多國代表團在會前密集接觸，代表權議題升溫', body: '理事會開議前一晚，至少四國代表團在飯店內往返。埃及提議先處理難民救助再談代表權；伊拉克與敘利亞表示不接受任何附帶條件的承認。\n\n巴勒斯坦代表團說，代表權沒有解決，難民回歸就沒有人能簽字。', status: 'published', station: desk, agendaTitle: title2, agendaId: a2 });
    const send = (n, title, text, cat, open, more = {}) => rpc(n, 'cd_send', room, { title, text, cat, open, ...more });
    const act = (n, id, a, p = {}) => rpc(n, 'cd_act', id, a, p);
    const free = () => db.query("update public.cd_items set created_at = created_at - interval '1 hour' where kind = 'directive' and room = $1 and created_at > now() - interval '40 seconds'", [room]);
    const d1 = await send('jordan', '開放五個登記站', '我國在安曼、札爾卡、伊爾比德、巴卡與傑拉什設登記站，登記不影響回歸資格，並邀請阿盟派員觀察。', '外交', true);
    await act('press_wu', d1, 'claim'); await act('press_wu', d1, 'reply', { text: '五站都已開放，第一天登記約九千人。巴卡營有人質疑新證件的用途，要求書面保證。', verdict: 'ok' }); await act('press_wu', d1, 'close');
    const d2 = await send('saudi', '成立難民救助基金', '我國先出資一億美元，由阿盟秘書處管理，優先用於黎巴嫩與約旦的難民營。', '經濟', true);
    await act('press_chen', d2, 'claim'); await act('press_chen', d2, 'reply', { text: '秘書處接受第一筆款項，但黎巴嫩要求自行分配。你要接受嗎？', verdict: 'part' });
    await sql(person('saudi'), 'select public.cd_say($1, $2)', [d2, '可以由黎巴嫩執行，但帳目每月送秘書處。']);
    const d3 = await send('iraq', '派聯絡官到貝魯特', '派三名聯絡官以商務身分入境，了解各派對代表權的態度，回報後再決定支持對象。', '情報', false);
    await act('press_wu', d3, 'claim');
    await act('press_wu', d3, 'reply', { text: '兩人順利入境，一人在機場被要求說明行程。', verdict: 'part' });
    await free();
    const d4 = await send('egypt', '在開羅召開四方會談', '邀請約旦、敘利亞與巴勒斯坦在會外先談代表權文字，會談結果帶回理事會表決。', '外交', true);
    const d5 = await send('yemen', '曼德海峽臨時檢查', '對經過曼德海峽的商船實施臨時檢查，為期三天，不扣留貨物。', '軍事', true);
    await send('syria', '加強戈蘭停火線巡邏', '在停火線我方一側增加兩個巡邏班次，不越線。', '軍事', false);
    await act('press_chen', d5, 'claim');
    await send('palestine', '前線國家共同聲明', '前線國家共同聲明：巴勒斯坦解放組織是巴勒斯坦人民唯一合法代表。', '新聞稿', true, { mode: 'cabinet' });
    await rpc('press_wu', 'cd_put', room, 'reading', null, { ref: d4, text: '四方會談會影響下一則新聞，要不要讓它成局？' });
    await rpc('egypt', 'cd_msg', room, ['約旦', '敘利亞'], '今晚八點在開羅會館，先談代表權的用字，可以嗎？');
    await rpc('lebanon', 'cd_msg', room, ['沙烏地阿拉伯'], '基金的款項請撥到我國社會事務部，我們負責發放。');
    for (const r of (await db.query("select id from public.cd_items where room = $1 and kind = 'msg' and data->>'to' = '約旦'", [room])).rows) await rpc('press_wu', 'cd_pass', r.id, true);
    await rpc('jordan', 'cd_msg', room, ['埃及'], '我國會出席，但希望議程只談代表權，不談西岸行政。');
    const b = await rpc('press_wu', 'cd_put', room, 'battle', null, { title: '紅海護航', sides: [{ lead: '埃及', with: ['沙烏地阿拉伯'] }, { lead: '葉門', with: [] }] });
    await sql(person('yemen'), 'select public.cd_plan($1, $2)', [b, '兩艘巡邏艇在海峽最窄處待命，只用無線電要求停船。對方軍艦靠近到三海里就後撤，避免先開火。']);
    await rpc('press_wu', 'cd_put', room, 'announce', null, { title: '前線國家請於本議程結束前提出共同立場', text: '共同聲明需經主席核可，請推一國代表送出陣營指令。', cabinet: cab['前線國家'] });
    await rpc('chair_lin', 'cd_put', room, 'note', null, { country: '約旦', text: '發言緊扣難民登記，能回應別國質疑。' });
    await rpc('chair_lin', 'cd_put', room, 'note', null, { country: '埃及', text: '主動促成會外會談，帶動議程。' });
    await rpc('qatar', 'cd_tell', room, '希望每個議程開始前先公布討論時間。', true);
    await add('qatar', 'speech', { type: 'register', status: 'pending', from: '卡達' });
    await add('chair_lin', 'doc', { type: '背景文件', title: '託管遺緒：會議背景摘要', country: '主席團', text: '（示範）這裡放會議的背景文件。', link: '', status: 'approved', no: '', file: null });
    // 把時間往前攤開，統計圖才有東西看
    await db.query("update public.cd_items set created_at = now() - make_interval(mins => (26 - no * 3) * 5) where kind = 'directive' and room = $1", [room]);
    await db.query("update public.cd_items t set created_at = d.created_at + interval '4 minutes' + make_interval(secs => 60 * (t.data->>'staff' = 'false')::int) from public.cd_items d where t.kind = 'talk' and t.room = $1 and d.id::text = t.data->>'ref'", [room]);
  }

  /* ---------- 和 supabase-js 相同的介面 ---------- */
  const as = new URLSearchParams(location.search).get('as');
  let me = person(as === null ? 'director' : as);
  const shared = window.top !== window && window.top.demoDB;
  window.bootDemo = boot;
  if (!shared && !window.DEMO_HOST) window.demoDB = boot(true);
  const host = () => shared || window.demoDB;
  const ans = async f => { try { return { data: copy(await f(await host())), error: null, status: 200 }; } catch (e) { return { data: null, error: { message: e.message, code: e.code }, status: 400 }; } };
  const col = c => { const [a, k] = c.split('->>'); return k ? `${a}->>'${k}'` : a; };
  const cols = c => c === '*' ? '*' : c.split(',').map(x => x.includes(':') ? `${col(x.split(':')[1])} as ${x.split(':')[0]}` : x).join(',');
  function from(t) {
    const s = { op: 'select', cols: null, w: [], p: [], tail: '', one: 0 }, arg = v => { s.p.push(v); return '$' + s.p.length; }, j = v => v && typeof v === 'object' ? JSON.stringify(v) : v;
    const run = () => ans(async h => {
      let sql;
      if (s.op === 'insert') { const k = Object.keys(s.v); sql = `insert into public.${t} (${k}) values (${k.map(x => arg(j(s.v[x])))})`; }
      const where = s.w.length ? ' where ' + s.w.map(w => w()).join(' and ') : '';
      if (s.op === 'select') sql = `select ${cols(s.cols)} from public.${t}${where}${s.tail}`;
      if (s.op === 'update') sql = `update public.${t} set data = ${arg(j(s.v.data))}${where}`;
      if (s.op === 'delete') sql = `delete from public.${t}${where}`;
      if (s.op !== 'select' && s.cols) sql += ` returning ${s.op === 'delete' ? 'id' : '*'}`;
      const out = (await h.sql(me, s.op === 'select' ? `select to_jsonb(q) r from (${sql}) q` : s.cols ? `with q as (${sql}) select to_jsonb(q) r from q` : sql, s.p)).map(r => r.r);
      return s.one ? out[0] ?? null : out;
    });
    const o = { select(c = '*') { s.cols = c; return o; }, insert(v) { s.op = 'insert'; s.v = v; return o; }, update(v) { s.op = 'update'; s.v = v; return o; }, delete() { s.op = 'delete'; return o; },
      eq(k, v) { s.w.push(() => `(${col(k)})::text = ${arg(String(v))}`); return o; }, in(k, v) { s.w.push(() => `(${col(k)})::text = any(string_to_array(${arg(v.join('|'))},'|'))`); return o; }, gt(k, v) { s.w.push(() => `${k} > ${arg(v)}`); return o; },
      order(k) { s.tail += (s.tail ? ',' : ' order by ') + k; return o; }, range(a, b) { s.tail += ` limit ${b - a + 1} offset ${a}`; return o; }, limit(n) { s.tail += ' limit ' + n; return o; },
      single() { s.one = 1; return o; }, maybeSingle() { s.one = 1; return o; }, then(a, b) { return run().then(a, b); } };
    return o;
  }
  const rpc = (n, p = {}) => { let go; const o = { abortSignal: () => o, then: (a, b) => (go ||= ans(async h => {
    const k = Object.keys(p), call = `public.${n}(${k.map((x, i) => `${x} => $${i + 1}`)})`, v = k.map(x => p[x] && typeof p[x] === 'object' ? JSON.stringify(p[x]) : p[x]), f = h.kinds[n];
    if (!f) throw new Error('沒有這個函式 ' + n);
    const [r] = await h.sql(me, f.s ? `select coalesce(json_agg(t),'[]') r from ${call} t` : f.t === 'void' ? `select ${call}::text r` : `select to_json(${call}) r`, v);
    return f.t === 'void' ? null : r.r;
  })).then(a, b) }; return o; };
  const session = () => me ? { user: { id: me.sub, email: me.email, is_anonymous: false } } : null;
  window.supabase = { createClient: () => ({
    auth: {
      async getSession() { await host(); return { data: { session: session() }, error: null }; },
      async signUp({ email, password }) { const h = await host(); if (h.users[email]) return { data: {}, error: { status: 422, message: 'User already registered' } }; h.users[email] = password; me = person(email.split('@')[0]); return { data: { session: session() }, error: null }; },
      async signInWithPassword({ email, password }) { const h = await host(); if (h.users[email] !== password) return { data: {}, error: { status: 400, message: 'Invalid login credentials' } }; me = person(email.split('@')[0]); return { data: { session: session() }, error: null }; },
      async updateUser({ password }) { (await host()).users[me.email] = password; return { data: {}, error: null }; },
      async signOut() { me = null; return { error: null }; }
    },
    rpc, from,
    channel() { const c = { h: [], who: () => me, on(t, f, cb) { c.h.push({ f, cb }); return c; }, subscribe(cb) { host().then(h => { h.subs.add(c); cb?.('SUBSCRIBED'); }); return c; } }; addEventListener('pagehide', async () => (await host()).subs.delete(c)); return c; },
    removeChannel(c) { host().then(h => h.subs.delete(c)); }
  }) };

  // 切換身分：和正式版一樣重新讀一次自己看得到的資料
  window.DEMO_ROLES = [['director', '總監'], ['press_wu', '記者團'], ['chair_lin', '主席團'], ['egypt', '代表 埃及'], ['jordan', '代表 約旦']];
  window.demoBar = !shared && as === null;
  window.demoAs = () => me?.email.split('@')[0];
  window.demoSwitch = async n => { Store.leave(); CD.close(); me = person(n); Store._who(session()); await Store.restore(); };
  // 示範版不要和正式版共用這台電腦上的紀錄
  const mem = new Map();
  Object.defineProperty(window, 'localStorage', { configurable: true, value: { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) } });
})();
