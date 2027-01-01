// 危機資料層：指令、傳信、人物、戰役等都在 cd_items 這張表。讀取看資料庫權限，寫入一律呼叫資料庫函式。
window.CD = (() => {
  const map = new Map(), files = {};
  let ready = '', stop = null, since = '', cb = () => {}, again;
  const check = r => { if (r.error) throw Object.assign(new Error(r.error.message), { code: r.error.code }); return r.data; };
  const norm = i => ({ ...i, created_at: fix(i.created_at), updated_at: fix(i.updated_at) });
  const fix = t => String(t).replace(' ', 'T').replace(/([+-]\d\d)$/, '$1:00');
  const jitter = ms => ms * (.8 + Math.random() * .4);
  const keep = i => { const n = norm(i); if (map.get(n.id)?.updated_at !== n.updated_at) delete files[n.id]; map.set(n.id, n); if (n.updated_at > since) since = n.updated_at; };
  async function pages(cols, room) {
    const all = [];
    for (let from = 0; ; from += 1000) {
      const page = check(await Store.client().from('cd_items').select(cols).eq('room', room).order('created_at').order('id').range(from, from + 999));
      all.push(...page);
      if (page.length < 1000) return all;
    }
  }
  const api = {
    // ok 可以用｜missing 後台還沒執行 crisis.sql
    get state() { return ready; },
    items: kind => [...map.values()].filter(i => i.kind === kind).sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at) || (a.id < b.id ? -1 : 1)),
    find: id => map.get(id),
    async load() {
      const room = Store.room;
      if (!room) return;
      try {
        const all = await pages('*', room);
        if (room !== Store.room) return;
        map.clear(); since = '';
        all.forEach(keep);
        ready = 'ok';
      } catch (e) {
        if (!/PGRST205|42P01/.test(e.code)) throw e;
        ready = 'missing';
      }
    },
    // 自己按完之後馬上補讀剛才的變動，不等即時通知
    async pull() {
      for (const i of check(await Store.client().from('cd_items').select('*').eq('room', Store.room).gt('updated_at', since || '1970-01-01').order('updated_at').limit(1000))) keep(i);
    },
    async call(name, args) {
      const r = check(await Store.client().rpc(name, args));
      if (Store.room) await api.pull();
      return r;
    },
    async drop(id) {
      check(await Store.client().rpc('cd_drop', { p_id: id }));
      for (const i of [...map.values()]) if (i.id === id || i.data.ref === id) map.delete(i.id);
      await api.pull();
    },
    async file(id) { return files[id] ||= check(await Store.client().from('cd_files').select('name,type,data').eq('item', id).maybeSingle()); },
    async upload(id, f) { delete files[id]; await api.call('cd_file', { p_item: id, p_name: f.name, p_type: f.type, p_data: f.data }); },
    // 看得到的範圍變了（總監改設定、換陣營、換人物）：整份重讀。五十幾台電腦錯開，不要同一秒一起讀
    reload() { clearTimeout(again); again = setTimeout(async () => { try { await api.load(); cb(); } catch { /* 定時核對會再補 */ } }, 200 + Math.random() * 2500); },
    async verify() {
      if (!Store.room || ready !== 'ok') return;
      const room = Store.room, had = new Set(map.keys());
      let changed = false;
      const want = [];
      for (const r of await pages('id,updated_at', room)) { had.delete(r.id); if (map.get(r.id)?.updated_at !== fix(r.updated_at)) want.push(r.id); }
      if (room !== Store.room) return;
      for (const id of had) { map.delete(id); changed = true; }
      for (let n = 0; n < want.length; n += 80) for (const i of check(await Store.client().from('cd_items').select('*').in('id', want.slice(n, n + 80)))) { keep(i); changed = true; }
      if (changed) cb();
    },
    watch(f) {
      stop?.(); cb = f;
      if (ready !== 'ok') return;
      const sb = Store.client();
      let live = false, off = false, timer;
      const verify = () => { if (!off) api.verify().catch(() => {}); };
      const ch = sb.channel('cd-' + Math.random().toString(36).slice(2))
        .on('postgres_changes', { event: '*', schema: 'public', table: 'cd_items' }, p => {
          if (p.eventType === 'DELETE') { if (map.delete(p.old?.id)) cb(); return; }
          if (!p.new?.id || p.new.room !== Store.room) return;
          if (!p.new.data || p.errors?.length) return void verify();
          const old = map.get(p.new.id), wide = !Store.staff && (p.new.kind === 'setting' ? old?.data.visible !== p.new.data.visible : p.new.kind === 'cast' && p.new.data.country === Store.seat?.name && old?.cabinet !== p.new.cabinet);
          keep(p.new);
          if (wide) api.reload();
          cb();
        })
        .subscribe(st => { const was = live; live = st === 'SUBSCRIBED'; if (live && !was) setTimeout(verify, Math.random() * 2000); });
      const loop = () => { timer = setTimeout(() => { verify(); if (!off) loop(); }, jitter(live ? 120000 : 12000)); };
      loop();
      const wake = () => { if (document.visibilityState === 'visible') verify(); };
      document.addEventListener('visibilitychange', wake); addEventListener('online', verify);
      stop = () => { off = true; clearTimeout(timer); sb.removeChannel(ch); document.removeEventListener('visibilitychange', wake); removeEventListener('online', verify); stop = null; };
    },
    close() { stop?.(); map.clear(); since = ''; ready = ''; }
  };
  return api;
})();
