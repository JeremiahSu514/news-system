// 主持台的資料層：把 Store 的 floor 連線包成「文件／集合」介面給 chair.html 用。
// 寫入先在畫面上生效，再依序送出；資料庫回覆或其他裝置的更新到了再對齊。
window.FloorDB = (() => {
  const clone = x => JSON.parse(JSON.stringify(x));
  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  // 與資料庫的 floor_merge 同一套規則：物件逐層合併，空物件不動，其餘直接取代
  function merge(a, b) {
    const r = isObj(a) ? { ...a } : {};
    for (const [k, v] of Object.entries(b)) {
      if (isObj(v)) { if (Object.keys(v).length) r[k] = merge(r[k], v); } else r[k] = v;
    }
    return r;
  }
  const applyOp = (cur, op) => op.t === 'set' ? op.d : op.t === 'del' ? null : cur ? merge(cur, op.d) : null;
  const parentOf = p => p.slice(0, p.lastIndexOf('/'));
  const wait = ms => new Promise(r => setTimeout(r, ms));

  function open(link) {
    const server = new Map(), view = new Map(), kids = new Map();
    const docSubs = new Map(), colSubs = new Map();
    let pending = [], queue = [], busy = false, loaded = false, closed = false, synced = 0, dirty = new Set();

    const put = (map, k, v) => { if (!map.has(k)) map.set(k, new Set()); map.get(k).add(v); };
    const snapDoc = p => { const d = view.get(p); return { id: p.slice(p.lastIndexOf('/') + 1), exists: d != null, data: () => d == null ? undefined : d, metadata: { fromCache: false } }; };
    const snapCol = c => { const docs = [...(kids.get(c) || [])].map(snapDoc); return { docs, size: docs.length, empty: !docs.length, metadata: { fromCache: false } }; };

    function recompute(p) {
      let v = server.get(p)?.data ?? null;
      for (const op of pending) if (op.p === p) v = applyOp(v, op);
      const old = view.get(p) ?? null;
      if (JSON.stringify(old) === JSON.stringify(v)) return;
      if (v === null) { view.delete(p); kids.get(parentOf(p))?.delete(p); } else { view.set(p, v); put(kids, parentOf(p), p); }
      if (!dirty.size) queueMicrotask(flush);
      dirty.add(p);
    }
    function flush() {
      const paths = dirty; dirty = new Set();
      if (!loaded || closed) return;
      for (const p of paths) docSubs.get(p)?.forEach(s => s.next(snapDoc(p)));
      for (const c of new Set([...paths].map(parentOf))) colSubs.get(c)?.forEach(s => s.next(snapCol(c)));
    }
    function take(rows) {
      const hit = new Set();
      for (const r of rows || []) {
        const rev = Number(r.rev);
        if (rev > (server.get(r.path)?.rev || 0)) { server.set(r.path, { data: r.data, rev }); hit.add(r.path); }
      }
      hit.forEach(recompute);
    }

    // synced 只由完整讀取推進，即時通知漏掉時下次讀取會補上
    let syncing = null;
    const sync = () => syncing ||= (async () => {
      try {
        const rows = await link.load(synced);
        for (const r of rows) synced = Math.max(synced, Number(r.rev));
        take(rows);
        if (!loaded) {
          loaded = true;
          docSubs.forEach((s, p) => s.forEach(x => x.next(snapDoc(p))));
          colSubs.forEach((s, c) => s.forEach(x => x.next(snapCol(c))));
        }
      } finally { syncing = null; }
    })();

    async function send(ops) {
      for (let i = 0; ; i++) {
        try { return await link.write(ops); }
        catch (e) { if (e.code !== 'unavailable' || i >= 5 || closed) throw e; await wait(400 * 2 ** i); }
      }
    }
    const settle = (jobs, rows) => {
      const done = new Set(jobs.flatMap(j => j.ops));
      pending = pending.filter(o => !done.has(o));
      take(rows);
      new Set([...done].map(o => o.p)).forEach(recompute);
    };
    async function pump() {
      if (busy) return;
      busy = true;
      while (queue.length) {
        const jobs = [queue.shift()];
        let n = jobs[0].ops.length;
        while (queue.length && n + queue[0].ops.length <= 200) { n += queue[0].ops.length; jobs.push(queue.shift()); }
        try { settle(jobs, await send(jobs.flatMap(j => j.ops))); jobs.forEach(j => j.ok()); }
        catch (e) {
          if (jobs.length > 1 && e.code !== 'unavailable') {
            // 其中一筆被拒絕時，逐筆重送，不連累其他動作
            for (const j of jobs) { try { settle([j], await send(j.ops)); j.ok(); } catch (x) { settle([j], []); j.no(x); } }
          } else { settle(jobs, []); jobs.forEach(j => j.no(e)); }
        }
      }
      busy = false;
    }
    function write(ops) {
      ops = ops.map(clone);
      pending.push(...ops);
      new Set(ops.map(o => o.p)).forEach(recompute);
      return new Promise((ok, no) => { queue.push({ ops, ok, no }); pump(); });
    }

    function listen(map, key, snap, next, error) {
      const s = { next, error };
      put(map, key, s);
      if (loaded) queueMicrotask(() => { if (map.get(key).has(s)) next(snap(key)); });
      return () => map.get(key).delete(s);
    }
    const doc = path => ({
      id: path.slice(path.lastIndexOf('/') + 1), path,
      get: async () => snapDoc(path),
      set: d => write([{ t: 'set', p: path, d }]),
      update: d => write([{ t: 'up', p: path, d }]),
      delete: () => write([{ t: 'del', p: path }]),
      onSnapshot: (next, error) => listen(docSubs, path, snapDoc, next, error),
      collection: p => collection(path + '/' + p)
    });
    const collection = path => ({
      path, doc: id => doc(path + '/' + id),
      get: async () => snapCol(path),
      onSnapshot: (next, error) => listen(colSubs, path, snapCol, next, error)
    });

    const stop = link.watch(take, () => sync().catch(() => {}));
    const multi = ops => write(ops.map(o => o.del ? { t: 'del', p: o.p } : { t: 'set', p: o.p, d: o.d }));
    return {
      doc, collection, sync, multi,
      close() { closed = true; stop?.(); },
      // 借給主持台的框架用：共用同一條連線，框架關掉時只退掉它自己的訂閱
      lease() {
        const subs = new Set();
        const track = ref => ({ ...ref, onSnapshot: (next, error) => { const un = ref.onSnapshot(next, error); subs.add(un); return () => { subs.delete(un); un(); }; } });
        const col = p => ({ ...track(collection(p)), doc: id => one(p + '/' + id) });
        const one = p => ({ ...track(doc(p)), collection: c => col(p + '/' + c) });
        return { doc: one, collection: col, sync, multi, close() { subs.forEach(un => un()); subs.clear(); } };
      }
    };
  }
  return { open, merge, applyOp };
})();
