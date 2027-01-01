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
    for (const f of ['schema', 'upgrade', 'upgrade2', 'upgrade3', 'crisis', 'upgrade4']) await db.exec(await (await fetch(f + '.sql' + q)).text());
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
    await rpc('director', 'cd_set', room, { title: '阿拉伯國家聯盟首腦理事會', timer: 30, deputies: [person('chair_lin').sub] });
    const add = async (n, kind, data) => (await sql(person(n), 'insert into public.items (room, kind, data) values ($1, $2, $3) returning id', [room, kind, JSON.stringify(data)]))[0].id;
    // 每一筆往前挪幾分鐘，通知和投影才分得出先後
    const back = (id, mins) => db.query('update public.items set created_at = now() - make_interval(mins => $2) where id = $1', [id, mins]);
    const ago = mins => new Date(Date.now() - mins * 60000).toISOString(), desk = { name: '記者團', real: '' };
    const t1 = '難民身分與救濟經費', t2 = '加薩的過渡安排';

    // 第一個議程：2027 年上半年，已經推演完
    const a1 = await add('chair_lin', 'agenda', { title: t1, summary: '各國登記標準不同，救濟經費每年都要重新募集。', status: 'closed', from: '2027-01-01', to: '2027-06-30', at: ago(80) });
    await back(a1, 170);
    const S = async (who, text, k) => back(await add('chair_lin', 'note', { type: 'log', agendaId: a1, who, text, t: k }), 150);
    await S('約旦', '我國境內登記的難民最多，願意重新登記，但登記不能影響回歸資格。', 1); await S('沙烏地阿拉伯', '我國可以先出資，帳目要由秘書處管理。', 2); await S('黎巴嫩', '款項必須由我國社會事務部發放。', 3);
    const news = async (title, body, date, a, t, mins, by = 'press_wu') => back(await add(by, 'post', { form: 'Breaking News', title, body, status: 'published', station: desk, agendaTitle: t, agendaId: a, date, at: ago(mins) }), mins);
    await news('約旦宣布重新登記境內難民，邊境出現排隊人潮', '約旦內政部門宣布，三月中起重新登記境內巴勒斯坦難民，登記不影響回歸資格。安曼方面說，這是為了統一救濟配給；部分難民仍擔心新證件的用途，提前到登記站詢問。\n\n黎巴嫩要求約旦說明，新證件是否影響跨境通行。', '2027-03-15', a1, t1, 78);
    const st = await add('press_wu', 'event', { type: 'state', agendaId: a1, agendaTitle: t1, at: ago(79),
      timeline: [['2027-01-18', '安曼', '約旦邀集各國官員開會，提出統一登記表格，並保證登記不影響回歸資格。黎巴嫩沒有派人出席。', ['約旦發言']], ['2027-02-22', '利雅德', '沙烏地阿拉伯公布第一筆救濟款的撥付條件，要求每月把帳目送交阿盟秘書處。', ['沙烏地阿拉伯行動']], ['2027-03-15', '安曼', '五個登記站同日開放，第一天登記約九千人。巴卡營有人質疑新證件的用途，要求書面保證。', ['約旦行動']], ['2027-04-12', '貝魯特', '黎巴嫩內閣同意接受救濟款，條件是由社會事務部發放，秘書處只派人查帳。', ['黎巴嫩發言', '承接 2027/2/22']], ['2027-05-20', '開羅', '秘書處公布第一份帳目，指出三成款項還沒有撥到難民營，要求黎巴嫩在一個月內說明。', ['承接 2027/4/12']], ['2027-06-24', '安曼', '約旦完成第一輪登記。沒有登記的家庭仍領得到配給，但跨境時要另外出示舊證件。', ['承接 2027/3/15']]].map(([date, place, event, by]) => ({ date, place, event, by })),
      rows: [{ place: '約旦河谷', now: '登記大致完成，跨境時仍要出示舊證件。', trend: '降溫' }, { place: '貝魯特南郊', now: '救濟款延遲，難民營自行設置檢查點。', trend: '升溫' }, { place: '拉法', now: '物資車隊每天限量通行。', trend: '持平' }] });
    await back(st, 79);

    // 第二個議程：2027 年下半年，正在進行
    const a2 = await add('chair_lin', 'agenda', { title: t2, summary: '國際穩定部隊的授權到年底，之後由誰接手。', status: 'open', from: '2027-07-01', to: '2027-12-31' });
    await back(a2, 60);
    const local = async (name, city, title, body, mins) => back(await add('press_chen', 'post', { form: '當地報導', title, body, status: 'published', station: { name, city }, agendaTitle: t2, agendaId: a2, date: '2027-07-01', at: ago(mins) }), mins);
    await local('黎巴嫩媒體', '貝魯特', '款項卡在帳目，學校先停課', '南郊難民營的一所學校今天停課。校方說，救濟款還沒撥下來，教師已經兩個月沒有領到薪水。', 50);
    await local('約旦媒體', '安曼', '安曼：登記不等於放棄西岸', '官員說，登記是為了發放配給，約旦河西岸的問題要另外談。', 48);
    await back(await add('egypt', 'post', { form: '代表供稿', title: '埃及提出過渡安排草案，主張授權到期前完成交接', body: '埃及外交部門今天把過渡安排的草案送交阿盟各國，主張在年底授權到期前，把加薩的民政工作分批交給巴勒斯坦人組成的委員會。\n\n草案沒有寫明安全由誰負責。', status: 'submitted', station: { name: '埃及', real: '' }, from: '埃及', agendaTitle: t2, agendaId: a2, date: '2027-07-01' }), 9);
    await back(await add('jordan', 'post', { form: '代表供稿', title: '約旦願意協助訓練警察', body: '約旦表示，願意在境內訓練加薩的民事警察。', status: 'submitted', station: { name: '約旦', real: '' }, from: '約旦', agendaTitle: t2, agendaId: a2, date: '2027-07-01' }), 6);
    const back1 = (await db.query("select id, data from public.items where room = $1 and kind = 'post' and data->>'title' = '約旦願意協助訓練警察'", [room])).rows[0];
    await sql(person('press_wu'), 'update public.items set data = $2 where id = $1', [back1.id, JSON.stringify({ ...back1.data, status: 'returned', reason: '請寫明人數和經費由誰負擔。', by: '吳編輯' })]);
    const say = async (who, text, k) => back(await add('press_wu', 'note', { type: 'log', agendaId: a2, who, text, t: k }), 30);
    await say('埃及', '年底授權到期之前，民政工作要分批交給巴勒斯坦人組成的委員會。我國願意在開羅召集籌備會議。', 11);
    await say('卡達', '我國可以負擔公務員六個月的薪水，但要先看到委員會的名單。', 12);
    await say('伊拉克', '任何外國部隊留在加薩都不能接受，授權不應該再延長。', 13);

    const send = (n, title, text, open, more = {}) => rpc(n, 'cd_send', room, { title, text, open, ...more });
    const act = (n, id, a, p = {}) => rpc(n, 'cd_act', id, a, p);
    const free = () => db.query("update public.cd_items set created_at = created_at - interval '1 hour' where kind = 'directive' and room = $1 and created_at > now() - interval '40 seconds'", [room]);
    const d1 = await send('qatar', '墊付公務員薪水', '從七月起墊付加薩公務員六個月的薪水，由聯合國機構直接匯給個人。', true);
    await act('press_wu', d1, 'claim'); await act('press_wu', d1, 'reply', { text: '第一個月的薪水已經匯出，約兩成的人因為名冊不符沒有領到。', verdict: 'ok' }); await act('press_wu', d1, 'close');
    const d2 = await send('saudi', '救濟款改成按季撥付', '第二期救濟款改成按季撥付，帳目沒有送交的國家暫停下一季。', true);
    await act('press_chen', d2, 'claim'); await act('press_chen', d2, 'reply', { text: '秘書處同意，但黎巴嫩要求給三個月的緩衝。你要接受嗎？', verdict: 'part' });
    await sql(person('saudi'), 'select public.cd_say($1, $2)', [d2, '可以給三個月，之後照規定辦理。']);
    const d3 = await send('iraq', '派人接觸加薩各派', '派三名聯絡人以商務身分入境，了解各派對委員會的態度，回報後再決定支持誰。', false);
    await act('press_wu', d3, 'claim'); await act('press_wu', d3, 'reply', { text: '兩人順利入境，一人在關口被要求說明行程。', verdict: 'part' });
    await free();
    await send('egypt', '在開羅召開籌備會議', '邀請約旦、卡達與巴勒斯坦在開羅討論委員會的名單，會談結果帶回理事會表決。', true, { mode: 'group', with: ['約旦'] });
    await send('jordan', '訓練民事警察', '在安曼近郊訓練五百名民事警察，為期四個月，經費由我國先負擔。', true);

    await add('qatar', 'speech', { type: 'register', status: 'pending', from: '卡達' });
    const doc = async (n, type, title, country, text, status, no, mins) => back(await add(n, 'doc', { type, title, country, text, link: '', status, no, file: null }), mins);
    await doc('chair_lin', '背景文件', '會議背景摘要', '主席團', '（示範）這裡放會議的背景文件。', 'approved', '', 200);
    await doc('chair_lin', '議事規則', '議事規則重點', '主席團', '（示範）這裡放議事規則。', 'approved', '', 199);
    await doc('chair_lin', '決議草案', '關於加薩過渡安排的決議草案', '埃及、約旦', '一、請會員國在授權到期前支持民政工作的交接。\n二、請秘書處每季提出報告。', 'approved', 'DR 1', 20);
    await doc('jordan', '立場文件', '約旦立場文件', '約旦', '我國主張登記不影響回歸資格。', 'submitted', '', 5);
    await db.query("update public.cd_items set created_at = now() - make_interval(mins => (8 - no) * 5) where kind = 'directive' and room = $1", [room]);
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
