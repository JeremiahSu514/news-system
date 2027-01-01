-- 危機主持系統：在議場新聞系統的資料庫上多加兩張表（cd_items、cd_files）和一組 cd_ 開頭的函式。
-- 不改動原本的任何資料表、函式和權限，原本的網站照常使用，兩邊用同一組帳號和房間。
-- 先有 schema.sql、upgrade.sql、upgrade2.sql、upgrade3.sql，再整份貼上執行。可重複執行。
-- 想移除：drop table public.cd_files, public.cd_items cascade;

-- who 放「看得到這一筆的國家」；scope 決定其他人看不看得到：
--   all 全場｜cabinet 同陣營｜names 依總監設定公開姓名｜full 依總監設定公開簡介｜seats 只有 who｜staff 主席團與記者團｜dir 只有總監
create table if not exists public.cd_items (
  id uuid primary key default gen_random_uuid(),
  room text not null references public.rooms(code) on delete cascade,
  kind text not null check (kind in ('setting','cabinet','cast','profile','dossier','unit','directive','talk','msg','battle','plan','announce','note','reading','feedback','pic')),
  data jsonb not null check (pg_column_size(data) < 60000),
  scope text not null default 'staff' check (scope in ('all','cabinet','names','full','seats','staff','dir')),
  who text[] not null default '{}',
  cabinet uuid,
  no int,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default clock_timestamp()
);
create index if not exists cd_items_room on public.cd_items (room, kind, created_at);
create index if not exists cd_items_ref on public.cd_items ((data->>'ref'));
create unique index if not exists cd_setting_one on public.cd_items (room) where kind = 'setting';
create unique index if not exists cd_plan_one on public.cd_items ((data->>'ref'), (data->>'side')) where kind = 'plan';

-- 附檔（人物檔案 PDF、新聞圖片）：看得到那一筆才看得到檔案
create table if not exists public.cd_files (
  item uuid primary key references public.cd_items(id) on delete cascade,
  name text not null check (char_length(name) <= 120),
  type text not null default '',
  data text not null check (octet_length(data) < 2900000)
);

/* ---------- 身分 ---------- */
-- 我代表的國家；主席團和記者團沒有國家，回傳空字串
create or replace function public.cd_me(r text) returns text
language sql security definer set search_path = '' stable as
$$ select coalesce((select s.name from public.members m join public.seats s on s.id = m.seat_id
     where m.room = r and m.user_id = auth.uid() and not m.is_chair and not m.is_press), '') $$;

create or replace function public.cd_conf(r text) returns jsonb
language sql security definer set search_path = '' stable as
$$ select '{"open":true,"timer":120,"credits":20,"visible":"names","clock":"","approval":true,"autoclose":false,"title":"","deputies":[]}'::jsonb
     || coalesce((select data from public.cd_items where room = r and kind = 'setting'), '{}'::jsonb) $$;

-- 總監：房主，或房主指定的副總監（必須是主席團或記者團）
create or replace function public.cd_dir(r text) returns boolean
language sql security definer set search_path = '' stable as
$$ select public.is_main(r) or (public.is_staff(r) and public.cd_conf(r)->'deputies' ? auth.uid()::text) $$;

create or replace function public.cd_cab(r text, n text) returns uuid
language sql security definer set search_path = '' stable as
$$ select cabinet from public.cd_items where room = r and kind = 'cast' and data->>'country' = n and n <> ''
     order by (data->>'out')::boolean, created_at desc limit 1 $$;

create or replace function public.cd_name(r text) returns text
language sql security definer set search_path = '' stable as
$$ select coalesce((select s.name from public.members m join public.seats s on s.id = m.seat_id where m.room = r and m.user_id = auth.uid()), public.my_account(), '') $$;

create or replace function public.cd_can(r text, s text, w text[], c uuid) returns boolean
language plpgsql security definer set search_path = '' stable as $$
declare me text; v text;
begin
  if public.is_staff(r) then return s <> 'dir' or public.cd_dir(r); end if;
  if s in ('staff','dir') or not public.is_member(r) then return false; end if;
  if s = 'all' then return true; end if;
  me := public.cd_me(r);
  if me = any(w) then return true; end if;
  if s = 'seats' then return false; end if;
  if c is not null and c = public.cd_cab(r, me) then return true; end if;
  if s = 'cabinet' then return false; end if;
  v := public.cd_conf(r)->>'visible';
  return v = 'full' or (s = 'names' and v = 'names');
end $$;

/* ---------- 讀取權限。寫入一律走下面的函式 ---------- */
alter table public.cd_items enable row level security;
alter table public.cd_files enable row level security;
revoke all on public.cd_items, public.cd_files from anon, authenticated;
grant select on public.cd_items, public.cd_files to authenticated;
drop policy if exists cd_read on public.cd_items;
create policy cd_read on public.cd_items for select to authenticated using (public.cd_can(room, scope, who, cabinet));
drop policy if exists cd_read_files on public.cd_files;
create policy cd_read_files on public.cd_files for select to authenticated using (exists (select 1 from public.cd_items i where i.id = item));

/* ---------- 小工具（不對外開放） ---------- */
create or replace function public.cd_lock(r text) returns void
language sql security definer set search_path = '' as $$ select pg_advisory_xact_lock(hashtextextended('cd:' || r, 0)) $$;

create or replace function public.cd_text(v text, n int, label text) returns text
language plpgsql immutable set search_path = '' as $$
begin
  v := trim(coalesce(v, ''));
  if v = '' then raise exception '請填%', label; end if;
  if char_length(v) > n then raise exception '%最多 % 字', label, n; end if;
  return v;
end $$;

create or replace function public.cd_need_staff(r text) returns void
language plpgsql security definer set search_path = '' as $$
begin if not public.is_staff(r) then raise exception '只有主席團和記者團可以操作'; end if; end $$;
create or replace function public.cd_need_dir(r text) returns void
language plpgsql security definer set search_path = '' as $$
begin if not public.cd_dir(r) then raise exception '只有總監可以操作'; end if; end $$;

-- 代表送指令或傳信之前：系統要開著，人物要還在場上
create or replace function public.cd_ready(r text) returns text
language plpgsql security definer set search_path = '' as $$
declare me text := public.cd_me(r);
begin
  if not public.is_member(r) or me = '' then raise exception '沒有權限'; end if;
  if not (public.cd_conf(r)->>'open')::boolean then raise exception '總監目前關閉指令和傳信'; end if;
  if exists (select 1 from public.cd_items where room = r and kind = 'cast' and data->>'country' = me)
     and not exists (select 1 from public.cd_items where room = r and kind = 'cast' and data->>'country' = me and not (data->>'out')::boolean)
    then raise exception '你的人物已經退場，請等總監安排新的人物'; end if;
  return me;
end $$;

/* ---------- 總監設定 ---------- */
create or replace function public.cd_set(p_room text, p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare d jsonb := '{}'::jsonb; old jsonb;
begin
  perform public.cd_need_dir(p_room);
  perform public.cd_lock(p_room);
  if p ? 'title' then d := d || jsonb_build_object('title', left(trim(p->>'title'), 80)); end if;
  if p ? 'clock' then d := d || jsonb_build_object('clock', left(trim(p->>'clock'), 60)); end if;
  if p ? 'open' then d := d || jsonb_build_object('open', (p->>'open')::boolean); end if;
  if p ? 'approval' then d := d || jsonb_build_object('approval', (p->>'approval')::boolean); end if;
  if p ? 'autoclose' then d := d || jsonb_build_object('autoclose', (p->>'autoclose')::boolean); end if;
  if p ? 'timer' then d := d || jsonb_build_object('timer', greatest(0, least(7200, (p->>'timer')::int))); end if;
  if p ? 'credits' then d := d || jsonb_build_object('credits', greatest(0, least(500, (p->>'credits')::int))); end if;
  if p ? 'visible' then
    if p->>'visible' not in ('none','names','full') then raise exception '沒有這個選項'; end if;
    d := d || jsonb_build_object('visible', p->>'visible');
  end if;
  if p ? 'deputies' then
    if not public.is_main(p_room) then raise exception '只有房主可以指定副總監'; end if;
    d := d || jsonb_build_object('deputies', (select coalesce(jsonb_agg(m.user_id), '[]'::jsonb) from public.members m
      where m.room = p_room and (m.is_chair or m.is_press) and p->'deputies' ? m.user_id::text));
  end if;
  insert into public.cd_items (room, kind, scope, data) values (p_room, 'setting', 'all', d)
    on conflict (room) where kind = 'setting' do update set data = public.cd_items.data || excluded.data, updated_at = clock_timestamp();
end $$;

/* ---------- 後台建立或修改：陣營、人物、部隊、公告、戰役、閱讀清單、評註、新聞圖片 ---------- */
create or replace function public.cd_put(p_room text, p_kind text, p_id uuid, p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare x uuid := p_id; d jsonb; s text := 'staff'; w text[] := '{}'; c uuid; n text; old public.cd_items; side jsonb; sides jsonb := '[]'; names text[];
begin
  if p_kind = 'cabinet' then perform public.cd_need_dir(p_room);
  elsif p_kind = 'note' then if not public.is_chair(p_room) then raise exception '只有主席團可以寫評註'; end if;
  else perform public.cd_need_staff(p_room); end if;
  perform public.cd_lock(p_room);
  if x is not null then
    select * into old from public.cd_items where id = x and room = p_room and kind = p_kind;
    if not found then raise exception '這一筆已經被刪除'; end if;
  end if;
  c := nullif(p->>'cabinet', '')::uuid;
  if c is not null and not exists (select 1 from public.cd_items where id = c and room = p_room and kind = 'cabinet') then raise exception '這個陣營已經被刪除'; end if;

  if p_kind = 'cabinet' then
    if coalesce(p->>'map', '') <> '' and p->>'map' !~* '^https://' then raise exception '地圖連結必須是 https 開頭'; end if;
    d := jsonb_build_object('name', public.cd_text(p->>'name', 40, '陣營名稱'), 'map', left(coalesce(p->>'map', ''), 500)); s := 'all'; c := null;
  elsif p_kind = 'unit' then
    d := jsonb_build_object('name', public.cd_text(p->>'name', 30, '部隊名稱')); c := null;
    if old.id is not null and old.data->>'name' <> d->>'name' then -- 改名時各國名下的同一種部隊一起改
      update public.cd_items set updated_at = clock_timestamp(), data = jsonb_set(data, '{units}', (select coalesce(jsonb_agg(case when u->>'name' = old.data->>'name' then u || d else u end), '[]'::jsonb) from jsonb_array_elements(data->'units') u))
        where room = p_room and kind = 'dossier' and data->'units' @> jsonb_build_array(jsonb_build_object('name', old.data->>'name'));
    end if;
  elsif p_kind = 'announce' then
    d := jsonb_build_object('title', public.cd_text(p->>'title', 120, '標題'), 'text', public.cd_text(p->>'text', 6000, '內容'), 'by', public.cd_name(p_room));
    s := case when c is null then 'all' else 'cabinet' end;
  elsif p_kind = 'note' then
    d := jsonb_build_object('country', left(coalesce(p->>'country', ''), 40), 'text', public.cd_text(p->>'text', 2000, '評註'), 'by', public.cd_name(p_room));
  elsif p_kind = 'reading' then
    if not exists (select 1 from public.cd_items where id = (p->>'ref')::uuid and room = p_room and kind = 'directive') then raise exception '找不到這則指令'; end if;
    if x is null and exists (select 1 from public.cd_items where room = p_room and kind = 'reading' and data->>'ref' = p->>'ref') then raise exception '已經在閱讀清單裡'; end if;
    d := jsonb_build_object('ref', p->>'ref', 'text', left(coalesce(p->>'text', ''), 500), 'done', coalesce((p->>'done')::boolean, false), 'by', coalesce(old.data->>'by', public.cd_name(p_room))); c := null;
  elsif p_kind = 'pic' then
    if not exists (select 1 from public.items where id = (p->>'post')::uuid and room = p_room and kind = 'post') then raise exception '找不到這則新聞'; end if;
    d := jsonb_build_object('post', p->>'post'); s := 'all'; c := null;
  elsif p_kind = 'battle' then
    if jsonb_array_length(p->'sides') <> 2 then raise exception '戰役要有兩方'; end if;
    for side in select * from jsonb_array_elements(p->'sides') loop
      names := array(select distinct left(v, 40) from jsonb_array_elements_text(side->'with') v where v <> side->>'lead');
      if w && (names || (side->>'lead')) then raise exception '同一國不能同時在兩方'; end if;
      w := w || public.cd_text(side->>'lead', 40, '指揮官') || names;
      sides := sides || jsonb_build_array(jsonb_build_object('lead', side->>'lead', 'with', to_jsonb(names)));
    end loop;
    d := jsonb_build_object('title', public.cd_text(p->>'title', 120, '戰役名稱'), 'sides', sides, 'done', coalesce((p->>'done')::boolean, false), 'news', coalesce(p->>'news', ''));
    s := 'seats'; c := null;
    if old.id is not null and old.data->'sides' <> sides then delete from public.cd_items where room = p_room and kind = 'plan' and data->>'ref' = x::text; end if;
  elsif p_kind = 'cast' then
    n := left(trim(coalesce(p->>'country', '')), 40);
    if n <> '' and not coalesce((old.data->>'out')::boolean, false) and exists (select 1 from public.cd_items where room = p_room and kind = 'cast' and data->>'country' = n and not (data->>'out')::boolean and id is distinct from x)
      then raise exception '%已經有在場的人物', n; end if;
    d := jsonb_build_object('name', public.cd_text(coalesce(nullif(trim(p->>'name'), ''), n), 60, '人物姓名'), 'country', n,
      'out', coalesce(old.data->'out', 'false'::jsonb), 'cause', coalesce(old.data->>'cause', ''), 'outAt', coalesce(old.data->'outAt', 'null'::jsonb));
    s := case when (d->>'out')::boolean then 'all' else 'names' end;
    if n <> '' then w := array[n]; end if;
  else raise exception '不支援的類型'; end if;

  if x is null then insert into public.cd_items (room, kind, data, scope, who, cabinet) values (p_room, p_kind, d, s, w, c) returning id into x;
  else update public.cd_items set data = d, scope = s, who = w, cabinet = c, updated_at = clock_timestamp() where id = x; end if;

  if p_kind = 'cast' then -- 簡介和機密檔案各存一筆，看得到的人不一樣
    if p ? 'about' or p ? 'pic' or p_id is null then
      d := jsonb_build_object('ref', x, 'about', left(coalesce(p->>'about', ''), 4000), 'pic', coalesce(p->>'pic', ''));
      if d->>'pic' <> '' and d->>'pic' !~ '^data:image/(jpeg|png|webp);base64,' then raise exception '頭像格式不對'; end if;
    else d := null; end if;
    if exists (select 1 from public.cd_items where room = p_room and kind = 'profile' and data->>'ref' = x::text) then
      update public.cd_items set data = coalesce(d, data), who = w, cabinet = c, updated_at = clock_timestamp() where room = p_room and kind = 'profile' and data->>'ref' = x::text;
    else insert into public.cd_items (room, kind, data, scope, who, cabinet) values (p_room, 'profile', d, 'full', w, c); end if;
    d := jsonb_strip_nulls(jsonb_build_object('place', left(p->>'place', 200), 'assets', left(p->>'assets', 4000), 'units',
      (select jsonb_agg(jsonb_build_object('name', left(u->>'name', 30), 'n', greatest(0, least(1000000, (u->>'n')::int)))) from jsonb_array_elements(case when jsonb_typeof(p->'units') = 'array' then p->'units' end) u where (u->>'n')::int > 0)));
    if jsonb_typeof(p->'units') = 'array' and not d ? 'units' then d := d || '{"units":[]}'; end if;
    if exists (select 1 from public.cd_items where room = p_room and kind = 'dossier' and data->>'ref' = x::text) then
      update public.cd_items set data = data || d, who = w, updated_at = clock_timestamp() where room = p_room and kind = 'dossier' and data->>'ref' = x::text;
    else insert into public.cd_items (room, kind, data, scope, who) values (p_room, 'dossier', jsonb_build_object('ref', x, 'place', '', 'assets', '', 'units', '[]'::jsonb) || d, 'seats', w); end if;
  end if;
  return x;
end $$;

-- 人物退場、復出、換陣營；可以一次選很多人
create or replace function public.cd_cast(p_room text, p_ids jsonb, p_act text, p_val text) returns void
language plpgsql security definer set search_path = '' as $$
declare x text; i public.cd_items; c uuid;
begin
  perform public.cd_need_staff(p_room);
  perform public.cd_lock(p_room);
  if p_act = 'move' then
    c := nullif(p_val, '')::uuid;
    if c is not null and not exists (select 1 from public.cd_items where id = c and room = p_room and kind = 'cabinet') then raise exception '這個陣營已經被刪除'; end if;
  end if;
  for x in select jsonb_array_elements_text(p_ids) loop
    select * into i from public.cd_items where id = x::uuid and room = p_room and kind = 'cast';
    continue when not found;
    if p_act = 'out' then
      update public.cd_items set scope = 'all', updated_at = clock_timestamp(), data = data || jsonb_build_object('out', true, 'cause', public.cd_text(p_val, 120, '退場原因'), 'outAt', now()) where id = i.id;
    elsif p_act = 'back' then
      if i.data->>'country' <> '' and exists (select 1 from public.cd_items where room = p_room and kind = 'cast' and id <> i.id and data->>'country' = i.data->>'country' and not (data->>'out')::boolean)
        then raise exception '%已經有在場的人物', i.data->>'country'; end if;
      update public.cd_items set scope = 'names', updated_at = clock_timestamp(), data = data || '{"out":false,"cause":"","outAt":null}' where id = i.id;
    elsif p_act = 'move' then
      update public.cd_items set cabinet = c, updated_at = clock_timestamp() where id = i.id or (room = p_room and kind = 'profile' and data->>'ref' = i.id::text);
    else raise exception '不支援的動作'; end if;
  end loop;
end $$;

/* ---------- 指令 ---------- */
-- p = {title, text, cat, open, mode: solo|group|cabinet, with: [國家], country: 後台代為登錄時填}
create or replace function public.cd_send(p_room text, p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me text; w text[]; c uuid; m text := coalesce(p->>'mode', 'solo'); wait int; conf jsonb; a record; x uuid; n int;
begin
  perform public.cd_lock(p_room);
  if public.is_staff(p_room) then me := public.cd_text(p->>'country', 40, '國家');
  else
    me := public.cd_ready(p_room);
    conf := public.cd_conf(p_room);
    select ceil((conf->>'timer')::int - extract(epoch from now() - max(created_at))) into wait from public.cd_items where room = p_room and kind = 'directive' and data->>'by' = me;
    if wait > 0 then raise exception '還要等 % 秒才能送下一則', wait; end if;
  end if;
  if m not in ('solo','group','cabinet') then raise exception '沒有這個選項'; end if;
  w := array[me];
  if m = 'group' then
    w := w || array(select distinct left(v, 40) from jsonb_array_elements_text(p->'with') v where v <> me and v <> '');
    if array_length(w, 1) < 2 then raise exception '請選共同提案國'; end if;
  elsif m = 'cabinet' then
    c := public.cd_cab(p_room, me);
    if c is null then raise exception '%還沒有分配陣營', me; end if;
  end if;
  select i.id, i.data->>'title' as title into a from public.items i where i.room = p_room and i.kind = 'agenda' and coalesce(i.data->>'status', '') <> 'closed' order by i.created_at desc limit 1;
  select coalesce(max(no), 0) + 1 into n from public.cd_items where room = p_room and kind = 'directive';
  insert into public.cd_items (room, kind, no, scope, who, cabinet, data) values (p_room, 'directive', n, case when m = 'cabinet' then 'cabinet' else 'seats' end, w, c,
    jsonb_build_object('title', public.cd_text(p->>'title', 120, '標題'), 'text', public.cd_text(p->>'text', 6000, '內容'),
      'cat', case when p->>'cat' in ('戰略','軍事','外交','經濟','情報','個人','新聞稿') then p->>'cat' else '戰略' end,
      'open', coalesce((p->>'open')::boolean, false), 'mode', m, 'by', me, 'status', case when m = 'cabinet' then 'chair' else 'queue' end,
      'verdict', '', 'talk', false, 'claim', null, 'shown', null, 'news', '', 'agendaId', coalesce(a.id::text, ''), 'agendaTitle', coalesce(a.title, '')))
    returning id into x;
  return x;
end $$;

-- 後台處理指令。p_act：pass／refuse 主席核可陣營指令｜claim／unclaim 認領｜reply 回覆｜talk 開關討論｜close／reopen｜cat 改分類｜news 記下做成哪一則新聞
create or replace function public.cd_act(p_id uuid, p_act text, p jsonb default '{}') returns void
language plpgsql security definer set search_path = '' as $$
declare i public.cd_items; d jsonb; mine boolean; ev uuid; v text;
begin
  select * into i from public.cd_items where id = p_id and kind = 'directive' for update;
  if not found then raise exception '這則指令已經被刪除'; end if;
  perform public.cd_need_staff(i.room);
  d := i.data;
  mine := d->'claim'->>'id' = auth.uid()::text or public.cd_dir(i.room);
  if p_act in ('pass','refuse') then
    if not public.is_chair(i.room) then raise exception '陣營指令要由主席核可'; end if;
    if d->>'status' <> 'chair' then raise exception '這則已經處理過了'; end if;
    d := d || jsonb_build_object('status', case when p_act = 'pass' then 'queue' else 'refused' end);
    if p_act = 'refuse' then d := d || jsonb_build_object('reason', public.cd_text(p->>'text', 300, '理由')); end if;
  elsif d->>'status' in ('chair','refused') then raise exception '這則還沒有通過主席核可';
  elsif p_act = 'claim' then
    if d->'claim' <> 'null'::jsonb then raise exception '%已經認領了', d->'claim'->>'name'; end if;
    d := d || jsonb_build_object('claim', jsonb_build_object('id', auth.uid(), 'name', public.cd_name(i.room)), 'status', case when d->>'status' = 'queue' then 'claimed' else d->>'status' end);
  elsif p_act = 'cat' then
    if p->>'cat' not in ('戰略','軍事','外交','經濟','情報','個人','新聞稿') then raise exception '沒有這個分類'; end if;
    d := d || jsonb_build_object('cat', p->>'cat');
  elsif p_act = 'news' then d := d || jsonb_build_object('news', left(p->>'post', 60));
  else
    if d->'claim' = 'null'::jsonb then raise exception '請先認領'; end if;
    if not coalesce(mine, false) then raise exception '這則由%處理', d->'claim'->>'name'; end if;
    if p_act = 'unclaim' then d := d || jsonb_build_object('claim', null, 'status', case when d->>'status' = 'claimed' then 'queue' else d->>'status' end);
    elsif p_act = 'reply' then
      v := coalesce(p->>'verdict', '');
      if v not in ('','ok','part','no') then raise exception '沒有這個選項'; end if;
      insert into public.cd_items (room, kind, scope, who, cabinet, data) values (i.room, 'talk', i.scope, i.who, i.cabinet,
        jsonb_build_object('ref', i.id, 'text', public.cd_text(p->>'text', 4000, '回覆'), 'by', public.cd_name(i.room), 'staff', true, 'verdict', v));
      d := d || jsonb_build_object('status', 'answered', 'verdict', case when v = '' then d->>'verdict' else v end, 'talk', not (public.cd_conf(i.room)->>'autoclose')::boolean);
    elsif p_act = 'talk' then d := d || jsonb_build_object('talk', (p->>'on')::boolean);
    elsif p_act = 'close' then d := d || '{"status":"closed","talk":false}';
    elsif p_act = 'reopen' then d := d || '{"status":"answered","talk":true}';
    else raise exception '不支援的動作'; end if;
  end if;
  -- 公開的指令成立之後，放到全場都看得到的討論區；改判不成立就收回
  if (d->>'open')::boolean and d->>'verdict' in ('ok','part') and coalesce(d->>'shown', '') = '' then
    insert into public.items (room, kind, data) values (i.room, 'event', jsonb_build_object('type', 'action', 'noteId', i.id, 'from', array_to_string(i.who, '、'),
      'title', d->>'title', 'text', d->>'text', 'agendaId', d->>'agendaId', 'agendaTitle', d->>'agendaTitle')) returning id into ev;
    d := d || jsonb_build_object('shown', ev);
  elsif d->>'verdict' = 'no' and coalesce(d->>'shown', '') <> '' then
    delete from public.items where id = (d->>'shown')::uuid and room = i.room;
    d := d || '{"shown":null}';
  end if;
  update public.cd_items set data = d, updated_at = clock_timestamp() where id = i.id;
end $$;

-- 代表在討論開放時接著問答
create or replace function public.cd_say(p_id uuid, p_text text) returns void
language plpgsql security definer set search_path = '' as $$
declare i public.cd_items; me text;
begin
  select * into i from public.cd_items where id = p_id and kind = 'directive' for update;
  if not found then raise exception '這則指令已經被刪除'; end if;
  me := public.cd_me(i.room);
  if not public.is_member(i.room) or not me = any(i.who) then raise exception '沒有權限'; end if;
  if not (i.data->>'talk')::boolean then raise exception '討論已經關閉'; end if;
  if (select count(*) from public.cd_items where room = i.room and kind = 'talk' and data->>'ref' = i.id::text and data->>'by' = me and created_at > now() - interval '1 minute') >= 6 then raise exception '送得太快，請稍等'; end if;
  insert into public.cd_items (room, kind, scope, who, cabinet, data) values (i.room, 'talk', i.scope, i.who, i.cabinet,
    jsonb_build_object('ref', i.id, 'text', public.cd_text(p_text, 2000, '內容'), 'by', me, 'staff', false, 'verdict', ''));
  update public.cd_items set data = data || '{"status":"reply"}', updated_at = clock_timestamp() where id = i.id;
end $$;

/* ---------- 傳信 ---------- */
-- 代表寄給一國或多國；後台寄出時署名記者團，對方不能回
create or replace function public.cd_msg(p_room text, p_to jsonb, p_text text) returns void
language plpgsql security definer set search_path = '' as $$
declare me text; t text; conf jsonb := public.cd_conf(p_room); st text; used int; names text[]; body text := public.cd_text(p_text, 2000, '內容');
begin
  perform public.cd_lock(p_room);
  names := array(select distinct left(v, 40) from jsonb_array_elements_text(p_to) v where v <> '');
  if coalesce(array_length(names, 1), 0) = 0 then raise exception '請選收件國'; end if;
  if public.is_staff(p_room) then
    foreach t in array names loop
      insert into public.cd_items (room, kind, scope, who, data) values (p_room, 'msg', 'seats', array[t], jsonb_build_object('from', '', 'to', t, 'text', body, 'status', 'sent', 'by', public.cd_name(p_room)));
    end loop;
    return;
  end if;
  me := public.cd_ready(p_room);
  select count(*) into used from public.cd_items where room = p_room and kind = 'msg' and data->>'from' = me and created_at >= date_trunc('hour', now());
  if used + array_length(names, 1) > (conf->>'credits')::int then raise exception '這個小時只剩 % 封可以寄', greatest(0, (conf->>'credits')::int - used); end if;
  st := case when (conf->>'approval')::boolean then 'wait' else 'sent' end;
  foreach t in array names loop
    if t = me then raise exception '不能寄給自己'; end if;
    if not exists (select 1 from public.seats where room = p_room and kind = 'member' and name = t)
       and not exists (select 1 from public.cd_items where room = p_room and kind = 'cast' and data->>'country' = t) then raise exception '找不到%', t; end if;
    insert into public.cd_items (room, kind, scope, who, data) values (p_room, 'msg', 'seats', case when st = 'sent' then array[me, t] else array[me] end,
      jsonb_build_object('from', me, 'to', t, 'text', body, 'status', st, 'by', ''));
  end loop;
end $$;

create or replace function public.cd_pass(p_id uuid, p_ok boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare i public.cd_items;
begin
  select * into i from public.cd_items where id = p_id and kind = 'msg' for update;
  if not found then raise exception '這封信已經被刪除'; end if;
  perform public.cd_need_staff(i.room);
  if i.data->>'status' = 'sent' then raise exception '這封信已經送出'; end if;
  if not p_ok and i.data->>'status' = 'no' then raise exception '這封信已經擋下'; end if;
  update public.cd_items set updated_at = clock_timestamp(), data = data || jsonb_build_object('status', case when p_ok then 'sent' else 'no' end),
    who = case when p_ok then array[data->>'from', data->>'to'] else who end where id = i.id;
end $$;

/* ---------- 戰役計畫、回饋、檔案、刪除 ---------- */
-- 指揮官交計畫，只有同一方和後台看得到；戰役結束前可以改
create or replace function public.cd_plan(p_id uuid, p_text text) returns void
language plpgsql security definer set search_path = '' as $$
declare i public.cd_items; me text; k int; s jsonb;
begin
  select * into i from public.cd_items where id = p_id and kind = 'battle' for update;
  if not found then raise exception '這場戰役已經被刪除'; end if;
  me := public.cd_ready(i.room);
  if (i.data->>'done')::boolean then raise exception '戰役已經結束'; end if;
  k := case me when i.data->'sides'->0->>'lead' then 0 when i.data->'sides'->1->>'lead' then 1 end;
  if k is null then raise exception '計畫由指揮官送出'; end if;
  s := i.data->'sides'->k;
  insert into public.cd_items (room, kind, scope, who, data) values (i.room, 'plan', 'seats', array[me] || array(select jsonb_array_elements_text(s->'with')),
      jsonb_build_object('ref', i.id, 'side', k, 'text', public.cd_text(p_text, 6000, '作戰計畫'), 'by', me))
    on conflict ((data->>'ref'), (data->>'side')) where kind = 'plan' do update set data = excluded.data, updated_at = clock_timestamp();
end $$;

-- 匿名時不記下是誰
create or replace function public.cd_tell(p_room text, p_text text, p_anon boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_member(p_room) then raise exception '沒有權限'; end if;
  insert into public.cd_items (room, kind, scope, data) values (p_room, 'feedback', 'dir', jsonb_build_object('text', public.cd_text(p_text, 2000, '內容'), 'by', case when p_anon then '' else public.cd_name(p_room) end));
end $$;

create or replace function public.cd_file(p_item uuid, p_name text, p_type text, p_data text) returns void
language plpgsql security definer set search_path = '' as $$
declare i public.cd_items;
begin
  select * into i from public.cd_items where id = p_item and kind in ('dossier','pic');
  if not found then raise exception '找不到要附檔的項目'; end if;
  perform public.cd_need_staff(i.room);
  if i.kind = 'dossier' and p_type <> 'application/pdf' then raise exception '人物檔案請用 PDF'; end if;
  if i.kind = 'pic' and p_type not in ('image/jpeg','image/png','image/webp') then raise exception '請選圖片'; end if;
  insert into public.cd_files (item, name, type, data) values (p_item, left(p_name, 120), p_type, p_data)
    on conflict (item) do update set name = excluded.name, type = excluded.type, data = excluded.data;
  update public.cd_items set data = data || jsonb_build_object('file', left(p_name, 120)), updated_at = clock_timestamp() where id = p_item;
end $$;

create or replace function public.cd_drop(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare i public.cd_items;
begin
  select * into i from public.cd_items where id = p_id for update;
  if not found then return; end if;
  if i.kind in ('cabinet','directive','feedback') then perform public.cd_need_dir(i.room);
  elsif i.kind = 'note' then if not public.is_chair(i.room) then raise exception '只有主席團可以刪除評註'; end if;
  elsif i.kind in ('cast','unit','announce','battle','reading','msg','pic') then perform public.cd_need_staff(i.room);
  else raise exception '這一筆不能刪除'; end if;
  if i.kind = 'cabinet' then
    delete from public.cd_items where room = i.room and kind = 'announce' and cabinet = i.id; -- 沒有陣營就沒有人看得到
    update public.cd_items set cabinet = null, updated_at = clock_timestamp() where room = i.room and cabinet = i.id;
  end if;
  if i.kind = 'directive' and coalesce(i.data->>'shown', '') <> '' then delete from public.items where id = (i.data->>'shown')::uuid and room = i.room; end if;
  delete from public.cd_items where room = i.room and data->>'ref' = i.id::text;
  delete from public.cd_items where id = i.id;
end $$;

/* ---------- 危機（房間）列表 ---------- */
create or replace function public.cd_rooms() returns table (code text, title text, owner boolean, role text, people int, cabinets int, waiting int)
language sql security definer set search_path = '' stable as
$$ select m.room, public.cd_conf(m.room)->>'title', coalesce(r.owner = m.user_id, false), case when m.is_chair then 'chair' when m.is_press then 'press' else 'member' end,
     (select count(*)::int from public.members x where x.room = m.room), (select count(*)::int from public.cd_items x where x.room = m.room and x.kind = 'cabinet'),
     case when m.is_chair or m.is_press then (select count(*)::int from public.cd_items x where x.room = m.room and x.kind = 'directive' and x.data->>'status' = 'queue') else 0 end
   from public.members m join public.rooms r on r.code = m.room where m.user_id = auth.uid() and not coalesce((auth.jwt()->>'is_anonymous')::boolean, false) order by m.joined_at desc $$;

-- 整個房間連同新聞、文件、成員一起刪除，無法復原；要把房號再打一次
create or replace function public.cd_end_room(p_room text, p_confirm text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_main(p_room) then raise exception '只有房主可以刪除'; end if;
  if trim(coalesce(p_confirm, '')) <> p_room then raise exception '房號不對，沒有刪除'; end if;
  delete from public.rooms where code = p_room;
end $$;

/* ---------- 開放給登入的人使用的函式 ---------- */
do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig, p.proname as n from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public' and p.proname like 'cd\_%' loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.sig);
    if f.n in ('cd_can','cd_set','cd_put','cd_cast','cd_send','cd_act','cd_say','cd_msg','cd_pass','cd_plan','cd_tell','cd_file','cd_drop','cd_rooms','cd_end_room') then
      execute format('grant execute on function %s to authenticated', f.sig);
    end if;
  end loop;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'cd_items') then
    alter publication supabase_realtime add table public.cd_items;
  end if;
end $$;
notify pgrst, 'reload schema';
