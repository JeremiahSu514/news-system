-- 第三版升級：固定帳號（含共同主席）、兩關審稿、稿件編號、公告、紙條、記者會、會務、文件、主持台。
-- 先執行過 schema.sql 與 upgrade.sql，再整份貼上執行。可重複執行。

create table if not exists public.seats (
  id uuid primary key default gen_random_uuid(),
  room text not null references public.rooms(code) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  kind text not null default 'member',
  code text not null,
  unique (room, code)
);
alter table public.seats add column if not exists no int;
alter table public.seats add column if not exists login text;
alter table public.seats drop constraint if exists seats_kind_check;
alter table public.seats add constraint seats_kind_check check (kind in ('member','press','chair'));
alter table public.seats enable row level security;
revoke all on public.seats from anon, authenticated;

alter table public.members add column if not exists seat_id uuid references public.seats(id) on delete cascade;
alter table public.items add column if not exists seat uuid;
alter table public.rooms add column if not exists post_seq int not null default 0;
alter table public.items drop constraint if exists items_kind_check;
alter table public.items add constraint items_kind_check check (kind in
  ('station','post','reply','agenda','crisis','secret','response','event','announce','note','presscon','speech','info','floor','doc'));

create or replace function public.my_seat(r text) returns uuid
language sql security definer set search_path = '' stable as
$$ select seat_id from public.members where room = r and user_id = auth.uid() $$;

-- 用主席密碼登入的主席；共同主席帳號不能管理帳號與密碼
create or replace function public.is_main(r text) returns boolean
language sql security definer set search_path = '' stable as
$$ select exists(select 1 from public.members where room = r and user_id = auth.uid() and is_chair and seat_id is null) $$;

-- 是不是自己的東西：固定帳號看席位（換裝置仍算），否則看裝置身分
create or replace function public.is_own(r text, o uuid, s uuid) returns boolean
language sql security definer set search_path = '' stable as
$$ select public.is_member(r) and case when s is null then o = auth.uid() else s = public.my_seat(r) end $$;

create or replace function public.join_room(p_code text, p_key text) returns text
language plpgsql security definer set search_path = '' as $$
declare r public.rooms; s public.seats; h text; c boolean; p boolean;
begin
  if auth.uid() is null then raise exception '尚未登入'; end if;
  h := encode(sha256(convert_to(p_code || ':' || p_key, 'UTF8')), 'hex');
  select * into r from public.rooms where code = p_code;
  if not found then
    -- 打錯密碼的帳號不可以被當成新房間
    if exists (select 1 from public.seats where login = upper(trim(p_code))) then raise exception '帳號或密碼錯誤'; end if;
    if char_length(p_key) < 8 then raise exception '房間不存在；要建立請輸入至少 8 字的主席密碼'; end if;
    insert into public.rooms (code, key_hash) values (p_code, h) returning * into r;
  end if;
  c := r.key_hash = h;
  if not c then select * into s from public.seats where room = p_code and code = upper(trim(p_key)); end if;
  c := c or coalesce(s.kind = 'chair', false);
  p := not c and (coalesce(r.press_hash = h, false) or coalesce(s.kind = 'press', false));
  if p_key <> '' and not c and not p and s.id is null then raise exception '帳號或密碼錯誤'; end if;
  if p_key = '' and exists (select 1 from public.seats where room = p_code) then
    raise exception '本房間使用固定帳號，請輸入帳號與密碼';
  end if;
  insert into public.members (room, user_id, is_chair, is_press, seat_id) values (p_code, auth.uid(), c, p, s.id)
    on conflict (room, user_id) do update set is_chair = excluded.is_chair, is_press = excluded.is_press, seat_id = excluded.seat_id;
  return case when c then 'chair' when p then 'press' else 'member' end;
end $$;

create or replace function public.set_press_key(p_code text, p_key text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_main(p_code) then raise exception '只有主席可以設定'; end if;
  if char_length(p_key) < 8 then raise exception '記者團密碼至少 8 字'; end if;
  update public.rooms set press_hash = encode(sha256(convert_to(p_code || ':' || p_key, 'UTF8')), 'hex') where code = p_code;
  update public.members set is_press = false where room = p_code and seat_id is null;
end $$;

create or replace function public.add_seat(p_code text, p_name text, p_kind text) returns void
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if not public.is_main(p_code) then raise exception '只有主席可以管理帳號'; end if;
  perform 1 from public.rooms where code = p_code for update; -- 避免兩次新增拿到同一個流水號
  select coalesce(max(no), 0) + 1 into n from public.seats where room = p_code;
  insert into public.seats (room, name, kind, code, no, login)
    values (p_code, trim(p_name), p_kind, upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
      n, upper(p_code) || '-' || case when n < 10 then '0' else '' end || n);
  -- 一旦使用固定帳號，先前免代表碼加入的人要重新登入
  delete from public.members where room = p_code and not is_chair and not is_press and seat_id is null;
end $$;

create or replace function public.remove_seat(p_code text, p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_main(p_code) then raise exception '只有主席可以管理帳號'; end if;
  delete from public.seats where room = p_code and id = p_id;
end $$;

-- 帳號與密碼只回給主席
drop function if exists public.list_seats(text);
create function public.list_seats(p_code text) returns table (id uuid, name text, kind text, code text, login text)
language sql security definer set search_path = '' stable as
$$ select s.id, s.name, s.kind, case when public.is_main(p_code) then s.code end, case when public.is_main(p_code) then s.login end
   from public.seats s where s.room = p_code and public.is_member(p_code) order by s.kind, s.name $$;

-- 帳號和密碼都對，才回傳所屬房間
create or replace function public.account_room(p_user text, p_pass text) returns text
language sql security definer set search_path = '' stable as
$$ select room from public.seats where login = upper(trim(p_user)) and code = upper(trim(p_pass)) $$;

create or replace function public.who_am_i(p_code text) returns jsonb
language sql security definer set search_path = '' stable as
$$ select jsonb_build_object('id', s.id, 'name', s.name) from public.members m
   join public.seats s on s.id = m.seat_id where m.room = p_code and m.user_id = auth.uid() $$;

-- 寫入前：蓋上席位與署名，發布時編號
create or replace function public.stamp_item() returns trigger
language plpgsql security definer set search_path = '' as $$
declare n int; who text;
begin
  if tg_op = 'INSERT' then
    new.seat := public.my_seat(new.room);
    if new.seat is not null and new.kind in ('note','speech','response') then
      select name into who from public.seats where id = new.seat;
      new.data := jsonb_set(new.data, '{from}', to_jsonb(who));
    end if;
  else
    new.seat := old.seat;
  end if;
  if new.kind = 'post' then
    if tg_op = 'UPDATE' and old.data ? 'no' then
      new.data := jsonb_set(new.data, '{no}', old.data->'no');
    else
      new.data := new.data - 'no';
      if new.data->>'status' = 'published' then
        update public.rooms set post_seq = post_seq + 1 where code = new.room returning post_seq into n;
        new.data := new.data || jsonb_build_object('no',
          'MPC-' || to_char(now() at time zone 'Asia/Taipei', 'MMDD') || '-' || lpad(n::text, 3, '0'));
      end if;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists stamp_item on public.items;
create trigger stamp_item before insert or update on public.items for each row execute function public.stamp_item();

drop policy if exists read_items on public.items;
drop policy if exists add_items on public.items;
drop policy if exists edit_items on public.items;
drop policy if exists delete_items on public.items;

create policy read_items on public.items for select to authenticated using (
  public.is_member(room) and (
    public.is_staff(room) or public.is_own(room, owner, seat)
    or kind in ('station','reply','agenda','crisis','event','announce','presscon','speech','info','floor')
    or (kind = 'doc' and data->>'status' = 'approved')
    or (kind = 'post' and coalesce(data->>'status', 'published') = 'published')
    or (kind = 'note' and data->>'to' = public.my_seat(room)::text)));

create policy add_items on public.items for insert to authenticated with check (
  public.is_member(room) and owner = auth.uid() and (
    public.is_chair(room)
    or (public.is_staff(room) and kind not in ('agenda','info'))
    or kind in ('station','reply','response')
    or (kind = 'post' and coalesce(data->>'status', '') in ('draft','submitted'))
    or (kind = 'note' and data->>'reply' is null)
    or (kind = 'speech' and coalesce(data->>'status', '') = 'pending')
    or (kind = 'doc' and coalesce(data->>'status', '') = 'submitted' and coalesce(data->>'type', '') in ('立場文件','工作文件','決議草案','修正案'))));

create policy edit_items on public.items for update to authenticated
  using (
    public.is_chair(room)
    or (public.is_staff(room) and kind not in ('agenda','info')
        and not (kind = 'post' and coalesce(data->>'status', '') = 'chair_review'))
    or (public.is_own(room, owner, seat) and kind = 'post'
        and coalesce(data->>'status', 'published') not in ('published','chair_review'))
    or (public.is_own(room, owner, seat) and kind = 'doc' and coalesce(data->>'status', '') <> 'approved'))
  with check (
    public.is_chair(room)
    or (public.is_staff(room) and kind not in ('agenda','info'))
    or (public.is_own(room, owner, seat) and kind = 'post'
        and coalesce(data->>'status', '') in ('draft','submitted'))
    or (public.is_own(room, owner, seat) and kind = 'doc' and coalesce(data->>'status', '') = 'submitted'
        and coalesce(data->>'type', '') in ('立場文件','工作文件','決議草案','修正案')));

create policy delete_items on public.items for delete to authenticated using (
  public.is_chair(room)
  or (public.is_staff(room) and kind not in ('agenda','info')
      and not (kind = 'post' and coalesce(data->>'status', '') = 'chair_review'))
  or (public.is_own(room, owner, seat) and (
        kind in ('station','reply')
        or (kind = 'post' and coalesce(data->>'status', 'published') not in ('published','chair_review'))
        or (kind = 'speech' and data->>'status' = 'pending')
        or (kind = 'doc' and coalesce(data->>'status', '') <> 'approved'))));

revoke execute on function public.join_room(text, text), public.set_press_key(text, text), public.add_seat(text, text, text),
  public.remove_seat(text, uuid), public.list_seats(text), public.who_am_i(text), public.account_room(text, text) from public, anon;
grant execute on function public.join_room(text, text), public.set_press_key(text, text), public.add_seat(text, text, text),
  public.remove_seat(text, uuid), public.list_seats(text), public.who_am_i(text), public.account_room(text, text) to authenticated;

-- 文件附檔另放一張表（items 每筆上限 60 KB），刪文件時一起刪
create table if not exists public.files (
  doc uuid primary key references public.items(id) on delete cascade,
  room text not null references public.rooms(code) on delete cascade,
  name text not null check (char_length(name) <= 120),
  type text not null default '',
  data text not null check (octet_length(data) < 2900000)
);
alter table public.files enable row level security;
revoke all on public.files from anon, authenticated;
grant select, insert on public.files to authenticated;

-- 看得到文件本體才看得到附檔
drop policy if exists read_files on public.files;
create policy read_files on public.files for select to authenticated using (
  public.is_member(room) and exists (select 1 from public.items i where i.id = doc and i.room = files.room));
-- 只能替自己剛交、尚未公開的文件附檔；主席與記者團不受限
drop policy if exists add_files on public.files;
create policy add_files on public.files for insert to authenticated with check (
  public.is_member(room) and exists (select 1 from public.items i where i.id = doc and i.room = files.room and i.kind = 'doc'
    and (public.is_staff(files.room) or (public.is_own(i.room, i.owner, i.seat) and i.data->>'status' = 'submitted'))));

/* ---------- 主持台（點名、動議、表決、發言名單、計時、發言紀錄） ---------- */
-- 刪除只把 data 清成 null，其他裝置才收得到通知；rev 在同一個房間內遞增，漏接時照 rev 補讀
create table if not exists public.floor_docs (
  room text not null references public.rooms(code) on delete cascade,
  path text not null check (path ~ '^(committees/main(/.+)?|templates/[^/]+|rec/main/s/[^/]+)$' and char_length(path) <= 200),
  data jsonb check (data is null or pg_column_size(data) < 200000),
  rev bigint not null,
  primary key (room, path)
);
create index if not exists floor_docs_rev on public.floor_docs (room, rev);
alter table public.floor_docs enable row level security;
revoke all on public.floor_docs from anon, authenticated;
grant select on public.floor_docs to authenticated;

-- 代表與記者團看得到議事狀態；發言紀錄（含主席筆記）和名單範本只有主席看得到
drop policy if exists read_floor on public.floor_docs;
create policy read_floor on public.floor_docs for select to authenticated using (
  public.is_chair(room) or (public.is_member(room) and path like 'committees/%'));

-- 物件逐層合併，空物件不動，其餘直接取代（與 floordb.js 的 merge 相同）
create or replace function public.floor_merge(a jsonb, b jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare k text; v jsonb; r jsonb := case when jsonb_typeof(a) = 'object' then a else '{}'::jsonb end;
begin
  for k, v in select * from jsonb_each(b) loop
    if jsonb_typeof(v) = 'object' then
      if v <> '{}'::jsonb then r := r || jsonb_build_object(k, public.floor_merge(r->k, v)); end if;
    else
      r := r || jsonb_build_object(k, v);
    end if;
  end loop;
  return r;
end $$;

-- 主席寫入：p_ops = [{t: set|up|del, p: 路徑, d: 內容}]，整批一起成功或失敗
create or replace function public.floor_write(p_room text, p_ops jsonb)
returns table (path text, data jsonb, rev bigint)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare o jsonb; n bigint; hit text[] := '{}';
begin
  if not public.is_chair(p_room) then raise exception '只有主席可以操作主持台' using errcode = '42501'; end if;
  if jsonb_typeof(p_ops) <> 'array' or jsonb_array_length(p_ops) > 500 then raise exception '一次寫入太多筆'; end if;
  perform pg_advisory_xact_lock(hashtextextended('floor:' || p_room, 0)); -- 同房間依序寫入，rev 才不會跳號
  select coalesce(max(f.rev), 0) into n from public.floor_docs f where f.room = p_room;
  for o in select * from jsonb_array_elements(p_ops) loop
    n := n + 1;
    if o->>'t' = 'set' then
      insert into public.floor_docs as f (room, path, data, rev) values (p_room, o->>'p', o->'d', n)
        on conflict (room, path) do update set data = excluded.data, rev = excluded.rev;
    elsif o->>'t' = 'up' then
      update public.floor_docs f set data = public.floor_merge(f.data, o->'d'), rev = n
        where f.room = p_room and f.path = o->>'p' and f.data is not null;
    elsif o->>'t' = 'del' then
      update public.floor_docs f set data = null, rev = n where f.room = p_room and f.path = o->>'p';
    else
      raise exception '不支援的動作';
    end if;
    hit := hit || (o->>'p');
  end loop;
  return query select f.path, f.data, f.rev from public.floor_docs f where f.room = p_room and f.path = any(hit);
end $$;

-- 計時用的共同時鐘（毫秒）
create or replace function public.floor_now() returns double precision
language sql volatile set search_path = '' as $$ select extract(epoch from clock_timestamp()) * 1000 $$;

revoke execute on function public.floor_write(text, jsonb), public.floor_now() from public, anon;
grant execute on function public.floor_write(text, jsonb), public.floor_now() to authenticated;

do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'floor_docs') then
    alter publication supabase_realtime add table public.floor_docs;
  end if;
end $$;
