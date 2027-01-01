// 資料層：同一套介面，兩種後端（本機 localStorage／Supabase）。
// 每筆資料：{id, kind, data, owner, created_at}
// kind = agenda | note（國家行動） | event（公開的行動、局勢） | reply | post（新聞、當地報導） | speech（發言登記） | doc | floor
(function () {
  const cfg = window.CONFIG || {};
  const online = !!(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY);
  const KEY = 'newsroom.items.v1';
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

  const local = {
    online: false, role: 'chair', chair: true, main: true, staff: true, me: 'local', room: '本機',
    async init() {},
    items() { return JSON.parse(localStorage.getItem(KEY) || '[]'); },
    async list() { return this.items(); },
    async pull() { return this.items(); },
    _save(a) { localStorage.setItem(KEY, JSON.stringify(a)); },
    async add(kind, data) {
      const item = { id: uid(), kind, data, owner: 'local', created_at: new Date().toISOString() };
      this._number(item);
      this._save([...(await this.list()), item]);
      return item;
    },
    async update(id, data, status) {
      if (status && this.items().find(i => i.id === id)?.data.status !== status) throw new Error('這一筆已經有人處理過了');
      this._save((await this.list()).map(i => i.id === id ? this._number({ ...i, data: { ...data } }) : i));
    },
    _number(i) {
      if (i.kind === 'post' && i.data.status === 'published' && !i.data.no) {
        const n = Number(localStorage.getItem('newsroom.seq') || 0) + 1, d = new Date();
        localStorage.setItem('newsroom.seq', n);
        i.data = { ...i.data, no: `MPC-${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${String(n).padStart(3, '0')}` };
      }
      return i;
    },
    seat: null,
    own(i) { return i.owner === 'local'; },
    async listSeats() { return []; },
    async addSeat() { throw new Error('單機模式沒有固定帳號'); },
    async removeSeat() {},
    async remove(id) { this._save((await this.list()).filter(i => i.id !== id && i.data.postId !== id)); },
    subscribe(cb) { addEventListener('storage', e => { if (e.key === KEY) cb(); }); },
    async addFile(doc, f) { try { localStorage.setItem('newsroom.file.' + doc, JSON.stringify(f)); } catch { throw new Error('這台電腦的瀏覽器空間不足'); } },
    async getFile(doc) { return JSON.parse(localStorage.getItem('newsroom.file.' + doc) || 'null'); },
    leave() {},
    // 主持台資料：{rev, rows: {路徑: {data, rev}}}
    floor: {
      _read() { return JSON.parse(localStorage.getItem('newsroom.floor') || '{"rev":0,"rows":{}}'); },
      async load(since) { return Object.entries(this._read().rows).filter(([, r]) => r.rev > since).map(([path, r]) => ({ path, ...r })); },
      async write(ops) {
        const f = this._read(), hit = {};
        for (const o of ops) {
          if (o.t === 'up' && !f.rows[o.p]?.data) continue;
          hit[o.p] = f.rows[o.p] = { data: FloorDB.applyOp(f.rows[o.p]?.data ?? null, o), rev: ++f.rev };
        }
        localStorage.setItem('newsroom.floor', JSON.stringify(f));
        return Object.entries(hit).map(([path, r]) => ({ path, ...r }));
      },
      watch(take, sync) {
        const on = e => { if (e.key === 'newsroom.floor') sync(); };
        addEventListener('storage', on);
        return () => removeEventListener('storage', on);
      },
      async clock() { return Date.now(); }
    }
  };

  let sb;
  const check = r => { if (r.error) throw new Error(r.error.message); return r.data; };
  const jitter = ms => ms * (.8 + Math.random() * .4); // 五十幾台電腦錯開，不要同一秒一起讀
  const norm = i => ({ ...i, created_at: String(i.created_at).replace(' ', 'T').replace(/([+-]\d\d)$/, '$1:00') });
  // 每台電腦只在登入時完整讀一次，之後靠即時通知逐筆更新
  const cache = new Map();
  const remote = {
    online: true, role: 'member', chair: false, main: false, staff: false, me: null, room: null, seat: null,
    init() { return this._init ||= this._start().catch(e => { this._init = null; throw e; }); },
    async _start() {
      if (!window.supabase) await new Promise((ok, no) => {
        const s = document.createElement('script');
        s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
        s.onload = ok; s.onerror = () => no(new Error('無法載入 Supabase 函式庫'));
        document.head.append(s);
      });
      sb ||= window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
      const saved = JSON.parse(localStorage.getItem('newsroom.room') || 'null');
      if (!saved) return;
      try { await this.join(saved.code, saved.key, { group: saved.group || 'chair' }); }
      catch (e) { if (/錯誤|不存在|沒有這個房間|固定帳號/.test(e.message)) this.leave(); else throw e; } // 只是斷線就不要登出
    },
    // 真的要登入時才建立裝置身分：同一個網路每小時能建立的數量有上限
    async _session() {
      let { session } = check(await sb.auth.getSession());
      if (!session) {
        const r = await sb.auth.signInAnonymously();
        if (r.error) throw new Error(r.error.status === 429 ? '這個網路一小時內登入的電腦太多，請通知主席團調高上限' : r.error.message);
        session = r.data.session;
      }
      this.me = session.user.id;
    },
    // 代表團、記者團填帳號；主席團可以填帳號，或房間代碼加主席密碼
    async join(user, key, { group = 'member', create = false } = {}) {
      await this._session();
      // 先確認房間存在，打錯帳號才不會變成開了一個新房間。看起來是房間代碼就和查帳號同時問，少等一次來回
      const ask = () => sb.rpc('join_room', { p_code: user, p_key: '' });
      const [found, early] = await Promise.all([sb.rpc('account_room', { p_user: user, p_pass: key || '' }), /-\d+$/.test(user) ? null : ask()]);
      let code = check(found);
      if (!code) {
        const probe = early || await ask();
        if (probe.error && /房間不存在/.test(probe.error.message)) {
          if (group !== 'chair') throw new Error('帳號或密碼錯誤');
          if (!create) throw Object.assign(new Error('沒有這個房間'), { noRoom: true });
        }
        code = user;
      }
      const role = check(await sb.rpc('join_room', { p_code: code, p_key: key || '' }));
      this.room = code;
      const first = this._pages('*'); // 和查身分同時讀
      first.catch(() => {});
      let seat;
      try { seat = check(await sb.rpc('who_am_i', { p_code: code })) || null; }
      catch (e) { this.room = null; throw e; }
      this._first = first;
      this.setRole(role);
      this.seat = seat;
      this.main = this.chair && !seat; // 用主席密碼登入的人；共同主席帳號不算
      localStorage.setItem('newsroom.room', JSON.stringify({ code: user, key, group }));
    },
    setRole(r) { this.role = r; this.chair = r === 'chair'; this.staff = r !== 'member'; if (!this.chair) this.main = false; },
    leave() { this.stop?.(); cache.clear(); this._first = null; this.room = null; this.seat = null; this.setRole('member'); localStorage.removeItem('newsroom.room'); },
    own(i) { return i.seat ? i.seat === this.seat?.id : i.owner === this.me; },
    async listSeats() { return this.room ? (await sb.rpc('list_seats', { p_code: this.room })).data || [] : []; },
    async addSeat(name, kind) { check(await sb.rpc('add_seat', { p_code: this.room, p_name: name, p_kind: kind })); },
    async removeSeat(id) { check(await sb.rpc('remove_seat', { p_code: this.room, p_id: id })); },
    items() { return [...cache.values()].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at) || (a.id < b.id ? -1 : 1)); },
    async _pages(cols) {
      const all = [];
      for (let from = 0; ; from += 1000) {
        const page = check(await sb.from('items').select(cols).eq('room', this.room).order('created_at').order('id').range(from, from + 999));
        all.push(...page);
        if (page.length < 1000) return all;
      }
    },
    async list() {
      if (!this.room) return [];
      const first = this._first;
      this._first = null;
      const all = await (first || this._pages('*'));
      cache.clear();
      for (const i of all) cache.set(i.id, norm(i));
      return this.items();
    },
    // 送出前只重讀需要的幾種資料
    async pull(kinds) {
      for (const i of check(await sb.from('items').select('*').eq('room', this.room).in('kind', kinds))) cache.set(i.id, norm(i));
      return this.items();
    },
    // 核對：只比對編號和狀態，缺的或不同的才補讀。回傳有沒有變動
    async reconcile() {
      if (!this.room) return false;
      const room = this.room, before = [...cache.keys()], seen = new Set(), want = [];
      for (const r of await this._pages('id,st:data->>status,sh:data->>show')) {
        seen.add(r.id);
        const c = cache.get(r.id)?.data;
        if (!c || (c.status ?? null) !== r.st || (c.show ?? null) !== r.sh) want.push(r.id);
      }
      if (room !== this.room) return false;
      const gone = before.filter(id => !seen.has(id));
      gone.forEach(id => cache.delete(id));
      for (let n = 0; n < want.length; n += 80)
        for (const i of check(await sb.from('items').select('*').in('id', want.slice(n, n + 80)))) cache.set(i.id, norm(i));
      return !!(gone.length || want.length);
    },
    async add(kind, data) {
      const i = norm(check(await sb.from('items').insert({ room: this.room, kind, data }).select().single()));
      cache.set(i.id, i);
      return i;
    },
    // status 有填時，只有目前還是那個狀態才改得動：兩個人同時按，只有一個會成功
    async update(id, data, status) {
      let q = sb.from('items').update({ data }).eq('id', id);
      if (status) q = q.eq('data->>status', status);
      const [i] = check(await q.select());
      if (!i) throw new Error(status ? '這一筆已經有人處理過了' : '沒有修改權限');
      cache.set(id, norm(i));
    },
    async remove(id) {
      if (!check(await sb.from('items').delete().eq('id', id).select('id')).length) throw new Error('沒有刪除權限');
      cache.delete(id);
    },
    async addFile(doc, f) { check(await sb.from('files').insert({ room: this.room, doc, name: f.name, type: f.type, data: f.data })); },
    async getFile(doc) { return check(await sb.from('files').select('name,type,data').eq('doc', doc).maybeSingle()); },
    subscribe(cb) {
      this.stop?.();
      let live = false, timer, last = Date.now(), off = false;
      const verify = async () => { last = Date.now(); try { if (await this.reconcile() && !off) cb(); } catch { /* 下一輪再試 */ } };
      const ch = sb.channel('items-' + Math.random().toString(36).slice(2))
        .on('postgres_changes', { event: '*', schema: 'public', table: 'items' }, p => {
          if (p.eventType === 'DELETE') { if (cache.delete(p.old?.id)) cb(); return; }
          if (!p.new?.id || p.new.room !== this.room) return;
          if (!p.new.data || p.errors?.length) return void verify();
          cache.set(p.new.id, norm(p.new)); cb();
        })
        .subscribe(st => { const was = live; live = st === 'SUBSCRIBED'; if (live && !was) setTimeout(verify, Math.random() * 2000); });
      // 連線正常時約每 2 分鐘核對一次；斷線時約每 12 秒
      const loop = () => { timer = setTimeout(async () => { await verify(); if (!off) loop(); }, jitter(live ? 120000 : 12000)); };
      loop();
      const wake = () => { if (document.visibilityState === 'visible' && Date.now() - last > 30000) verify(); };
      document.addEventListener('visibilitychange', wake);
      addEventListener('online', verify);
      this.stop = () => { off = true; clearTimeout(timer); sb.removeChannel(ch); document.removeEventListener('visibilitychange', wake); removeEventListener('online', verify); this.stop = null; };
    },
    floor: {
      async load(since) {
        const all = [];
        for (let from = since; ;) {
          const page = check(await sb.from('floor_docs').select('path,data,rev').eq('room', remote.room).gt('rev', from).order('rev').limit(1000));
          all.push(...page);
          if (page.length < 1000) return all;
          from = page.at(-1).rev;
        }
      },
      async write(ops) {
        const r = await sb.rpc('floor_write', { p_room: remote.room, p_ops: ops }).abortSignal(AbortSignal.timeout(10000));
        if (r.error) throw Object.assign(new Error(r.error.message), { code: !r.status || r.status >= 500 ? 'unavailable' : r.error.code === '42501' ? 'invalid_argument' : 'failed' });
        return r.data;
      },
      watch(take, sync) {
        const room = remote.room;
        let live = false, timer, off = false;
        const ch = sb.channel('floor-' + Math.random().toString(36).slice(2))
          .on('postgres_changes', { event: '*', schema: 'public', table: 'floor_docs', filter: 'room=eq.' + room }, p => { if (p.new?.path) take([p.new]); })
          .subscribe(st => { live = st === 'SUBSCRIBED'; sync(); });
        // 即時連線斷掉時約每 3 秒讀一次；連線正常也約每 30 秒核對一次
        const loop = () => { timer = setTimeout(() => { sync(); if (!off) loop(); }, jitter(live ? 30000 : 3000)); };
        loop();
        const wake = () => { if (document.visibilityState === 'visible') sync(); };
        document.addEventListener('visibilitychange', wake);
        addEventListener('online', wake);
        return () => { off = true; clearTimeout(timer); sb.removeChannel(ch); document.removeEventListener('visibilitychange', wake); removeEventListener('online', wake); };
      },
      async clock() { return Number(check(await sb.rpc('floor_now'))); }
    }
  };

  window.Store = online ? remote : local;
})();
