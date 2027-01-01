// 情境時間：全部用真實日期。每個議程推進一段時間（預設半年），每段再切成六小段；
// 推演時每一小段都要有事件，離今天再遠也一樣細。主網站和投影共用這一份。
window.Timeline = (() => {
  const BASE = { start: '2027-01-01', months: 6, facts: '' }, PARTS = 6, PLAN = 6;
  // 已經排定的真實日程，逐條核對過原文（2027-01-01）。只寫到月份的用 YYYY-MM
  const FIXED = [
    { d: '2027-12-31', t: '安理會對加薩「和平委員會」和國際穩定部隊的授權到期（第 2803 號決議）', u: 'https://www.un.org/unispal/en/document/security-council-meeting-coverage-17nov25' },
    { d: '2027-12', t: '聯合國駐黎巴嫩臨時部隊預定在年底前撤離', u: 'https://unifil.unmissions.org/en/unifil-mandate' },
    { d: '2028-11-07', t: '美國總統選舉', u: 'https://www.law.cornell.edu/uscode/text/3/21' },
    { d: '2029-06-30', t: '近東救濟工程處（UNRWA）的授權到期（大會第 80/78 號決議）', u: 'https://www.un.org/unispal/document/assistance-to-palestine-refugees-a-res-80-78-ga-res-5dec25/' }
  ];
  // 起點之前已經發生的事，推演時當作事實
  const FACTS = [
    '2025-11-17 安理會通過第 2803 號決議，授權加薩「和平委員會」和國際穩定部隊到 2027-12-31。',
    '2025-12-05 聯合國大會通過第 80/78 號決議，把 UNRWA 的授權延長到 2029-06-30。',
    '2026-12-07 聯合國大會以 148 票贊成、11 票反對、20 票棄權，再次決議支持 UNRWA。',
    '2026-12-31 聯合國駐黎巴嫩臨時部隊的任務結束，2027 年進行撤離。'
  ];
  const at = s => new Date(s + 'T00:00:00Z'), iso = d => d.toISOString().slice(0, 10);
  const ok = s => /^\d{4}-\d\d-\d\d$/.test(s || '') && !isNaN(at(s)) && iso(at(s)) === s;
  const addDays = (s, n) => { const d = at(s); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
  // 1 月 31 日加一個月是 2 月底，不會跑到 3 月
  const addMonths = (s, n) => { const [y, m, d] = s.split('-').map(Number), last = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate(); return iso(new Date(Date.UTC(y, m - 1 + n, Math.min(d, last)))); };
  const days = (a, b) => Math.round((at(b) - at(a)) / 864e5) + 1;
  const full = s => { const [y, m, d] = s.split('-').map(Number); return `${y} 年 ${m} 月${d ? ` ${d} 日` : ''}`; };
  const short = s => s.split('-').map(Number).join('/');
  const range = (a, b) => `${short(a)}–${a.slice(0, 4) === b.slice(0, 4) ? short(b).slice(5) : short(b)}`;
  const conf = items => ({ ...BASE, ...items.filter(i => i.kind === 'info' && i.data.type === 'timeline').at(-1)?.data });
  const span = (from, c) => ({ from, to: addDays(addMonths(from, c.months), -1) });
  // 每個議程的起訖日：開始時就寫進議程裡；舊議程沒有寫的，照順序往後排
  function list(items) {
    const c = conf(items); let next = c.start;
    return items.filter(i => i.kind === 'agenda').map((item, i) => {
      const from = ok(item.data.from) ? item.data.from : next, to = ok(item.data.to) && item.data.to >= from ? item.data.to : span(from, c).to;
      next = addDays(to, 1);
      return { item, id: item.id, no: i + 1, from, to, title: item.data.title, closed: item.data.status === 'closed' };
    });
  }
  const next = items => { const c = conf(items), l = list(items).at(-1); return span(l ? addDays(l.to, 1) : c.start, c); };
  // 現在的情境日期：議程進行中是這段的第一天，結束後是最後一天
  const now = items => { const l = list(items).at(-1); return l ? (l.closed ? l.to : l.from) : conf(items).start; };
  // 已經開的議程，加上還沒開的，至少排滿六個
  function plan(items) {
    const c = conf(items), l = list(items);
    for (let from = next(items).from; l.length < PLAN; from = addDays(l.at(-1).to, 1)) l.push({ no: l.length + 1, ...span(from, c), title: '', future: true });
    return l;
  }
  // 切成六小段：剛好是六的倍數個月時照月份切，其他照天數平均切
  function parts(from, to) {
    const end = addDays(to, 1), n = days(from, to);
    let m = 0; while (addMonths(from, m + PARTS) <= end) m += PARTS;
    const cut = m && addMonths(from, m) === end ? k => addMonths(from, m / PARTS * k) : k => addDays(from, Math.floor(n * k / PARTS));
    return Array.from({ length: PARTS }, (_, k) => ({ no: k + 1, from: cut(k), to: addDays(cut(k + 1), -1) }));
  }
  // 這段時間裡已經排定的真實日程；阿盟首腦理事會常會每年三月，往後幾年都算得出來
  function fixed(from, to) {
    const l = [...FIXED];
    for (let y = Number(from.slice(0, 4)); y <= Number(to.slice(0, 4)); y++) l.push({ d: `${y}-03`, t: '阿盟首腦理事會年度常會（憲章附件第 2 條，每年三月）' });
    const day = d => d.length === 7 ? d + '-15' : d;
    return l.filter(x => day(x.d) >= from && day(x.d) <= to).sort((a, b) => day(a.d) < day(b.d) ? -1 : 1);
  }
  return { PARTS, FACTS, ok, addDays, days, full, short, range, conf, list, next, now, plan, parts, fixed };
})();
