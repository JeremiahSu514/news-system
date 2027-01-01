// 直接呼叫 Claude 推演。金鑰由使用者自己填，只存在這台電腦的瀏覽器，不會上傳到房間或 GitHub。
const AI_MODEL = 'claude-opus-5-6', AI_SDK = 'https://cdn.jsdelivr.net/npm/@anthropic-ai/sdk@1.25.0/+esm', AI_SLOT = 'newsroom.aikey';
const aiKey = () => { try { return localStorage.getItem(AI_SLOT) || ''; } catch { return ''; } };
let job = null; // 正在跑的推演：{id:議程, n:已寫字數, at:開始時間, stop}
const aiClient = async key => { const { default: A } = await import(AI_SDK); return [new A({ apiKey: key, dangerouslyAllowBrowser: true }), A]; };
function aiError(e, A) {
  const t = String(e?.message || '');
  if (!A) return '載入不了 AI 元件，請檢查網路';
  if (e instanceof A.APIUserAbortError) return '已停止';
  if (/credit balance|billing/i.test(t)) return 'Claude API 帳戶沒有額度，請到 platform.claude.com 的 Billing 儲值';
  if (e instanceof A.AuthenticationError) return '金鑰不對或已經停用，請重新填';
  if (e instanceof A.PermissionDeniedError || e instanceof A.NotFoundError) return '這把金鑰不能使用這個模型';
  if (e instanceof A.RateLimitError) return '用量到上限，等一分鐘再按一次';
  if (e instanceof A.APIConnectionError) return '連不上 Claude，請檢查網路';
  if (e instanceof A.InternalServerError) return 'Claude 現在忙線，等一下再按一次';
  return t || '推演沒有完成';
}
// 回覆的格式。網站照這個格式讀，AI 不能自己改欄位
function aiSchema() {
  const obj = p => ({ type: 'object', properties: p, required: Object.keys(p), additionalProperties: false }), list = items => ({ type: 'array', items }), s = { type: 'string' }, one = v => ({ enum: v });
  const land = Object.keys(WarMap.LAND), all = [...land, ...Object.keys(WarMap.OUT)];
  return obj({
    timeline: list(obj({ date: s, place: s, event: s, basis: list(s) })),
    news: list(obj({ date: s, title: s, body: s, wars: list(obj({ kind: one(Object.keys(WarMap.KIND)), a: one(all), b: one(land), c: one(['', ...all]), share: one([0.25, 0.4, 0.6, 0.8]), damage: one([-1, 0, 1, 2, 3]), places: list(s) })) })),
    situation: list(obj({ place: s, now: s, trend: one(Object.keys(TREND)) })),
    local: list(obj({ outlet: one(OUTLETS.map(o => o.name)), date: s, title: s, body: s }))
  });
}
async function askClaude(messages, me) {
  const [client, A] = await aiClient(aiKey());
  const send = format => {
    me.n = 0;
    const s = client.beta.messages.stream({ model: AI_MODEL, max_tokens: 64000, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default', thinking: { type: 'adaptive' }, output_config: { effort: 'medium', ...(format ? { format } : {}) }, messages }, { signal: me.stop.signal });
    s.on('text', t => { me.n += t.length; });
    return s.finalMessage();
  };
  try {
    const format = { type: 'json_schema', schema: aiSchema() };
    let m;
    try { m = await send(format); } catch (e) { if (!(e instanceof A.BadRequestError && /schema|grammar|format/i.test(e.message))) throw e; m = await send(); }
    if (m.stop_reason === 'schema_enforcement_failed') m = await send(format);
    if (m.stop_reason === 'refusal') throw new Error('Claude 不寫這次的內容，請改一下發言或現場補充再試');
    if (m.stop_reason !== 'end_turn') throw new Error('回覆沒有寫完，請再按一次');
    return m;
  } catch (e) { throw new Error(aiError(e, A)); }
}
// 跑一次推演；more 是要補寫的地方，接在同一個對話後面
async function think(a, more) {
  if (job) throw new Error('正在推演，請等這次跑完');
  const mine = sim, me = job = { id: a.id, n: 0, at: Date.now(), stop: new AbortController() }, tick = setInterval(jobTick, 1000);
  try {
    const talk = more ? [...mine.talk, { role: 'user', content: more }] : [{ role: 'user', content: await buildPrompt(a) }];
    refresh(true);
    const m = await askClaude(talk, me), d = parseAI(m.content.filter(b => b.type === 'text').at(-1)?.text || '', a);
    mine.talk = [...talk, { role: 'assistant', content: m.content }]; mine.drafts = d;
    simPage = 'ai'; toast('推演寫好了，看過再發布');
  } catch (e) { if (!me.stop.signal.aborted) throw e; toast('已停止'); } finally { clearInterval(tick); job = null; refresh(true); }
}
const jobText = () => job ? `${job.n ? `正在寫，已經 ${job.n} 字` : '正在想'}　${Math.round((Date.now() - job.at) / 1000)} 秒` : '';
function jobTick() { const el = $('[data-job]'); if (el) el.textContent = jobText(); }
SUBMIT.simRun = async v => {
  const a = simAgenda(), key = (v.key || '').trim();
  sim.notes = v.notes || '';
  if (key) {
    let A; try { let c; [c, A] = await aiClient(key); await c.models.retrieve(AI_MODEL); } catch (e) { throw new Error(aiError(e, A)); }
    try { localStorage.setItem(AI_SLOT, key); } catch { throw new Error('這個瀏覽器不給存金鑰'); }
  }
  if (sim.drafts && !confirm('重新推演會蓋掉現在的草稿，確定？')) return 'keep';
  run(() => think(a));
  return 'keep';
};
ACTIONS.simStop = async () => { job?.stop.abort(); return 'still'; };
ACTIONS.keyDrop = async () => { localStorage.removeItem(AI_SLOT); toast('金鑰已從這台電腦移除'); };
function runCard(a) {
  const n = logs(a.id).length, m = passed(a.id).length, wait = actions(a.id).filter(x => x.data.status === 'submitted').length;
  if (job) return `<section class="card runcard"><div class="row"><b data-job>${jobText()}</b><button class="push" data-act="simStop">停止</button></div></section>`;
  return `<form class="card runcard" data-form="simRun"><p>會讀 <b>${n}</b> 段發言、<b>${m}</b> 則國家行動、表決結果和之前的局勢，寫出時間軸、新聞、各地局勢、當地報導和地圖戰況。${wait ? `還有 ${wait} 則國家行動沒判定，不會列入。` : ''}</p>
    <label>現場補充（選填）<textarea name="notes" maxlength="3000" rows="2">${esc(sim.notes)}</textarea></label>
    ${aiKey() ? '' : '<label>Claude API 金鑰<small>只存在這台電腦，填一次就好</small><input name="key" type="password" required autocomplete="off" spellcheck="false"></label>'}
    <div class="row"><button class="primary">${sim.drafts ? '重新推演' : '開始推演'}</button>${aiKey() ? '<button type="button" class="link push" data-act="keyDrop">移除這台電腦的金鑰</button>' : '<a class="push" href="https://platform.claude.com/settings/keys" target="_blank" rel="noopener">去拿金鑰</a>'}</div></form>`;
}
