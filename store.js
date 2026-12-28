// 資料層：同一套介面，兩種後端（本機 localStorage／Supabase）。
// 每筆資料：{id, kind, data, owner, created_at}；kind = station | post | reply | agenda
(function () {
  const cfg = window.CONFIG || {};
  const online = !!(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY);
  const KEY = 'newsroom.items.v1';
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

  const local = {
    online: false, role: 'chair', chair: true, main: true, staff: true, me: 'local', room: '本機',
    async init() {},
    async list() { return JSON.parse(localStorage.getItem(KEY) || '[]'); },
    _save(a) { localStorage.setItem(KEY, JSON.stringify(a)); },
    async add(kind, data) {
      const item = { id: uid(), kind, data, owner: 'local', created_at: new Date().toISOString() };
      this._number(item);
      this._save([...(await this.list()), item]);
      return item;
    },
    async update(id, data) { this._save((await this.list()).map(i => i.id === id ? this._number({ ...i, data: { ...data } }) : i)); },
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
    async setPressKey() { throw new Error('單機模式不需要記者團密碼'); },
    async tick() {
      let changed = false;
      for (const c of (await this.list()).filter(i => i.kind === 'crisis' && i.data.status === 'active' && Date.parse(i.data.deadline) < Date.now())) {
        const level = Math.min(5, c.data.level + 1);
        await this.update(c.id, { ...c.data, level, status: level >= 5 ? 'exploded' : 'active', deadline: new Date(Date.now() + c.data.minutes * 60000).toISOString() });
        await this.add('event', { title: (level >= 5 ? '全面爆發：' : '局勢惡化：') + c.data.title, text: `未在時限內解決，危機升至 ${level} 級。`, crisisId: c.id });
        changed = true;
      }
      return changed;
    },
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
  const remote = {
    online: true, role: 'member', chair: false, main: false, staff: false, me: null, room: null,
    async init() {
      if (!window.supabase) await new Promise((ok, no) => {
        const s = document.createElement('script');
        s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
        s.onload = ok; s.onerror = () => no(new Error('無法載入 Supabase 函式庫'));
        document.head.append(s);
      });
      sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
      let { session } = check(await sb.auth.getSession());
      if (!session) ({ session } = check(await sb.auth.signInAnonymously()));
      this.me = session.user.id;
      const saved = JSON.parse(localStorage.getItem('newsroom.room') || 'null');
      if (saved) { try { await this.join(saved.code, saved.key); } catch { this.leave(); } }
    },
    // 房間不存在時，第一個進入且填了主席密碼的人會建立房間
    async join(user, key) {
      // 代表填帳號；主席填房間代碼
      const code = (await sb.rpc('account_room', { p_user: user, p_pass: key || '' })).data || user;
      this.setRole(check(await sb.rpc('join_room', { p_code: code, p_key: key || '' })));
      this.seat = (await sb.rpc('who_am_i', { p_code: code })).data || null;
      this.main = this.chair && !this.seat; // 用主席密碼登入的人；共同主席帳號不算
      this.room = code;
      localStorage.setItem('newsroom.room', JSON.stringify({ code: user, key }));
    },
    setRole(r) { this.role = r; this.chair = r === 'chair'; this.staff = r !== 'member'; if (!this.chair) this.main = false; },
    leave() { this.room = null; this.seat = null; this.setRole('member'); localStorage.removeItem('newsroom.room'); },
    seat: null,
    own(i) { return i.seat ? i.seat === this.seat?.id : i.owner === this.me; },
    async listSeats() { return this.room ? (await sb.rpc('list_seats', { p_code: this.room })).data || [] : []; },
    async addSeat(name, kind) { check(await sb.rpc('add_seat', { p_code: this.room, p_name: name, p_kind: kind })); },
    async removeSeat(id) { check(await sb.rpc('remove_seat', { p_code: this.room, p_id: id })); },
    async setPressKey(key) { check(await sb.rpc('set_press_key', { p_code: this.room, p_key: key })); },
    async tick() { if (this.room) check(await sb.rpc('tick', { p_room: this.room })); return false; },
    async list() {
      if (!this.room) return [];
      const all = [];
      for (let from = 0; ; from += 1000) {
        const page = check(await sb.from('items').select('*').eq('room', this.room).order('created_at').order('id').range(from, from + 999));
        all.push(...page);
        if (page.length < 1000) return all;
      }
    },
    async add(kind, data) { return check(await sb.from('items').insert({ room: this.room, kind, data }).select().single()); },
    async update(id, data) {
      if (!check(await sb.from('items').update({ data }).eq('id', id).select()).length) throw new Error('沒有修改權限');
    },
    async remove(id) {
      if (!check(await sb.from('items').delete().eq('id', id).select()).length) throw new Error('沒有刪除權限');
    },
    async addFile(doc, f) { check(await sb.from('files').insert({ room: this.room, doc, name: f.name, type: f.type, data: f.data })); },
    async getFile(doc) { return check(await sb.from('files').select('name,type,data').eq('doc', doc).maybeSingle()); },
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
        let live = false, n = 0;
        const ch = sb.channel('floor-' + Math.random().toString(36).slice(2))
          .on('postgres_changes', { event: '*', schema: 'public', table: 'floor_docs', filter: 'room=eq.' + room }, p => { if (p.new?.path) take([p.new]); })
          .subscribe(st => { live = st === 'SUBSCRIBED'; sync(); });
        // 即時連線斷掉時改成每 2 秒讀一次；連線正常也每 10 秒核對一次
        const timer = setInterval(() => { if (!live || ++n % 5 === 0) sync(); }, 2000);
        const wake = () => { if (document.visibilityState === 'visible') sync(); };
        document.addEventListener('visibilitychange', wake);
        addEventListener('online', wake);
        return () => { clearInterval(timer); sb.removeChannel(ch); document.removeEventListener('visibilitychange', wake); removeEventListener('online', wake); };
      },
      async clock() { return Number(check(await sb.rpc('floor_now'))); }
    },
    subscribe(cb) {
      sb.channel('items').on('postgres_changes', { event: '*', schema: 'public', table: 'items' }, cb).subscribe();
      setInterval(cb, 15000); // 即時連線中斷時的保險
    }
  };

  window.Store = online ? remote : local;
})();
