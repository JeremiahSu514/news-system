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
    async remove(id) { this._save((await this.list()).filter(i => i.id !== id && i.data.postId !== id)); },
    subscribe(cb) { addEventListener('storage', e => { if (e.key === KEY) cb(); }); },
    async addFile(doc, f) { try { localStorage.setItem('newsroom.file.' + doc, JSON.stringify(f)); } catch { throw new Error('這台電腦的瀏覽器空間不足'); } },
    async getFile(doc) { return JSON.parse(localStorage.getItem('newsroom.file.' + doc) || 'null'); },
    user: null, waiting: null,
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
  // 帳號只用英文和數字；Supabase 需要 Email 格式，所以在後面補上網站的網域，不會真的寄信
  const mail = name => {
    const n = name.trim().toLowerCase();
    if (!/^[a-z0-9_]{3,30}$/.test(n)) throw new Error('帳號請用 3 到 30 個英文字母、數字或底線');
    return n + '@jeremiahsu514.github.io';
  };
  const AUTH = [[/already registered|already exists/i, '這個帳號已經有人用了'], [/invalid login/i, '帳號或密碼錯誤'], [/not confirmed/i, '後台還沒關閉 Confirm email，請通知主席'], [/weak|at least|should contain/i, '密碼太簡單，請換一個']];
  const signed = r => {
    if (!r.error) return r.data.session;
    throw new Error(r.error.status === 429 ? '這個網路同時登入的人太多，請過一分鐘再試' : AUTH.find(([re]) => re.test(r.error.message))?.[1] || r.error.message);
  };
  // user = 登入的帳號；room = 已有職位的房間；waiting = 已進入、還沒選國家的房間；main = 房主
  const remote = {
    online: true, role: 'member', chair: false, main: false, staff: false, me: null, room: null, seat: null,
    user: null, waiting: null,
    init() { return this._init ||= this._start().catch(e => { this._init = null; throw e; }); },
    async _start() {
      if (!window.supabase) await new Promise((ok, no) => {
        const s = document.createElement('script');
        s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
        s.onload = ok; s.onerror = () => no(new Error('無法載入 Supabase 函式庫'));
        document.head.append(s);
      });
      sb ||= window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
      this._who(check(await sb.auth.getSession()).session);
      if (!this.user) return;
      await this.restore();
    },
    // 回到上次的房間；這台電腦沒有紀錄時問資料庫，換電腦不必再輸入邀請碼
    async restore() {
      const code = JSON.parse(localStorage.getItem('newsroom.room') || 'null')?.code || null;
      if (!code && localStorage.getItem('newsroom.want')) return; // 剛點了邀請連結，先讓他用新的邀請碼
      const first = code && this._pages('*', code); // 和查權限同時讀，少等一次來回
      if (first) first.catch(() => {});
      const place = check(await sb.rpc('my_place', { p_code: code }));
      if (!place) return this.leave();
      this._enter(place);
      if (this.room && first) this._first = first;
    },
    _who(session) {
      const u = session?.user;
      if (!u || u.is_anonymous) return; // 舊版留下的匿名身分不算登入
      this.user = u.email.split('@')[0];
      this.me = u.id;
    },
    async login(name, password) { this._who(signed(await sb.auth.signInWithPassword({ email: mail(name), password }))); },
    async register(name, password) {
      const session = signed(await sb.auth.signUp({ email: mail(name), password }));
      if (!session) throw new Error('後台還沒關閉 Confirm email，請通知主席');
      this._who(session);
    },
    async logout() {
      check(await sb.auth.signOut({ scope: 'local' })); // 只登出這台電腦
      this.leave();
      this.user = this.me = null;
    },
    _enter(p) { localStorage.setItem('newsroom.room', JSON.stringify({ code: p.room })); this._take(p.room, p); },
    async openRoom() { this._enter(check(await sb.rpc('open_room'))); },
    async useCode(code) { this._enter(check(await sb.rpc('use_code', { p_code: code }))); },
    async pickCountry(name) { this._enter(check(await sb.rpc('pick_country', { p_code: this.waiting, p_name: name }))); },
    async codes(renew = null) { return check(await sb.rpc('room_codes', { p_code: this.room, p_renew: renew })); },
    _take(code, p) {
      this._place = this._key(p);
      this.room = p.role ? code : null;
      this.waiting = p.role ? null : code;
      this.seat = p.seat;
      this.setRole(p.role || 'member');
      this.main = p.owner;
    },
    _key: p => p && [p.role, p.seat?.id, p.seat?.name].join('|'),
    // 房主剛改過我的權限，或把我移出房間了嗎？
    async moved() {
      const code = this.room || this.waiting;
      if (!code) return false;
      const p = check(await sb.rpc('my_place', { p_code: code }));
      if (code !== (this.room || this.waiting) || this._key(p) === this._place) return false;
      if (!p) this.leave();
      return true;
    },
    async listPeople() { return check(await sb.rpc('list_people', { p_code: this.room })); },
    async setPlaces(list) { check(await sb.rpc('set_places', { p_code: this.room, p_list: list })); },
    async dropPerson(id) { check(await sb.rpc('drop_person', { p_code: this.room, p_user: id })); },
    setRole(r) { this.role = r; this.chair = r === 'chair'; this.staff = r !== 'member'; if (!this.chair) this.main = false; },
    leave() { this.stop?.(); cache.clear(); this._first = this._place = null; this.room = this.waiting = this.seat = null; this.setRole('member'); localStorage.removeItem('newsroom.room'); },
    own(i) { return i.seat ? i.seat === this.seat?.id : i.owner === this.me; },
    async listSeats() { return this.room ? (await sb.rpc('list_seats', { p_code: this.room })).data || [] : []; },
    items() { return [...cache.values()].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at) || (a.id < b.id ? -1 : 1)); },
    async _pages(cols, room = this.room) {
      const all = [];
      for (let from = 0; ; from += 1000) {
        const page = check(await sb.from('items').select(cols).eq('room', room).order('created_at').order('id').range(from, from + 999));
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
