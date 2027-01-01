-- 第四版升級：自己註冊帳號密碼，用邀請碼進房。一間房有主席、記者、代表三組邀請碼，房主可以調整每個人的權限。
-- 先執行過 schema.sql、upgrade.sql、upgrade2.sql，再整份貼上執行。可重複執行。
-- 想退回帳號密碼版：重新執行 upgrade2.sql，並放回舊版網站。

alter table public.rooms add column if not exists owner uuid;
alter table public.rooms alter column key_hash drop not null;
alter table public.rooms add column if not exists chair_code text;
alter table public.rooms add column if not exists press_code text;
alter table public.rooms add column if not exists member_code text;
alter table public.members add column if not exists name text;
alter table public.members add column if not exists joined_at timestamptz not null default now();
alter table public.seats alter column code set default gen_random_uuid()::text;

-- 舊的帳號、密碼、邀請碼登入全部停用
drop function if exists public.join_room(text, text);
drop function if exists public.set_press_key(text, text);
drop function if exists public.add_seat(text, text, text);
drop function if exists public.remove_seat(text, uuid);
drop function if exists public.account_room(text, text);
drop function if exists public.who_am_i(text);
drop function if exists public.list_seats(text);

-- 還沒選國家的代表不算成員，什麼都讀不到、也送不出去
create or replace function public.is_member(r text) returns boolean
language sql security definer set search_path = '' stable as
$$ select exists(select 1 from public.members where room = r and user_id = auth.uid()
     and (is_chair or is_press or seat_id is not null)) $$;

-- 房主：開這個房間的人
create or replace function public.is_main(r text) returns boolean
language sql security definer set search_path = '' stable as
$$ select exists(select 1 from public.rooms where code = r and owner = auth.uid()) $$;

-- 我在這個房間的權限（p_code 不填就找最近進的房間，換電腦登入時用）；沒進過或已被移除時回傳 null，代表還沒選國家時 role 是 null
create or replace function public.my_place(p_code text) returns jsonb
language sql security definer set search_path = '' stable as
$$ select jsonb_build_object(
     'owner', coalesce(r.owner = m.user_id, false),
     'role', case when m.is_chair then 'chair' when m.is_press then 'press' when m.seat_id is not null then 'member' end,
     'room', r.code,
     'seat', case when s.id is not null then jsonb_build_object('id', s.id, 'name', s.name) end)
   from public.members m join public.rooms r on r.code = m.room left join public.seats s on s.id = m.seat_id
   where m.user_id = auth.uid() and (p_code is null or m.room = p_code) order by m.joined_at desc limit 1 $$;

-- 登入的帳號名稱；舊版的匿名身分不算
create or replace function public.my_account() returns text
language sql stable set search_path = '' as
$$ select case when auth.uid() is not null and not coalesce((auth.jwt()->>'is_anonymous')::boolean, false)
     then split_part(auth.jwt()->>'email', '@', 1) end $$;

-- 邀請碼 = 房號-8 碼亂數
create or replace function public.make_code(r text) returns text
language sql volatile set search_path = '' as
$$ select r || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)) $$;

-- 找到或新增席位；呼叫前要先鎖住房間
create or replace function public.seat_of(r text, k text, n text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare s uuid;
begin
  select id into s from public.seats where room = r and kind = k and name = n limit 1;
  if s is null then insert into public.seats (room, name, kind) values (r, n, k) returning id into s; end if;
  return s;
end $$;

-- 新來的國家自動進主持台的代表名單，點名時不用再加一次
create or replace function public.roster_add(r text, n text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('floor:' || r, 0)); -- 和 floor_write 同一把鎖，rev 才不會重複
  if exists (select 1 from public.floor_docs where room = r and path like 'committees/main/members/%' and data->>'name' = n) then return; end if;
  insert into public.floor_docs (room, path, data, rev) values (r, 'committees/main/members/' || gen_random_uuid(),
    jsonb_build_object('name', n, 'rank', 'std', 'present', true, 'voting', true, 't', floor(extract(epoch from clock_timestamp()) * 1000)),
    (select coalesce(max(rev), 0) + 1 from public.floor_docs where room = r));
end $$;

-- 開新房間：系統給房號和三組邀請碼，開的人是房主
create or replace function public.open_room() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c text;
begin
  if public.my_account() is null then raise exception '請先登入'; end if;
  loop
    c := (100000 + floor(random() * 900000))::int::text;
    insert into public.rooms (code, owner, chair_code, press_code, member_code)
      values (c, auth.uid(), public.make_code(c), public.make_code(c), public.make_code(c)) on conflict (code) do nothing;
    exit when found;
  end loop;
  insert into public.members (room, user_id, is_chair, name) values (c, auth.uid(), true, public.my_account());
  return public.my_place(c);
end $$;

-- 用邀請碼進房，職位由邀請碼決定。代表進來後還要選國家
create or replace function public.use_code(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c text := upper(trim(p_code)); r public.rooms; k text; me text := public.my_account();
begin
  if me is null then raise exception '請先登入'; end if;
  select * into r from public.rooms where code = split_part(c, '-', 1) for update;
  k := case c when r.chair_code then 'chair' when r.press_code then 'press' when r.member_code then 'member' end;
  if k is null then raise exception '邀請碼錯誤'; end if;
  if r.owner = auth.uid() then return public.my_place(r.code); end if; -- 房主用哪一組都還是房主
  if k = 'member' then
    -- 已經選過國家的代表再貼一次，維持原本的國家
    insert into public.members as m (room, user_id, name) values (r.code, auth.uid(), me)
      on conflict (room, user_id) do update set seat_id = case when m.is_chair or m.is_press then null else m.seat_id end, is_chair = false, is_press = false;
  else
    insert into public.members (room, user_id, name, is_chair, is_press, seat_id)
      values (r.code, auth.uid(), me, k = 'chair', k = 'press', public.seat_of(r.code, k, me))
      on conflict (room, user_id) do update set is_chair = excluded.is_chair, is_press = excluded.is_press, seat_id = excluded.seat_id;
  end if;
  return public.my_place(r.code);
end $$;

-- 代表選國家：一國最多兩人，選了之後只有房主能改
create or replace function public.pick_country(p_code text, p_name text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare n text := left(trim(p_name), 40); s uuid;
begin
  if coalesce(n, '') = '' then raise exception '請選國家'; end if;
  perform 1 from public.rooms where code = p_code for update;
  if not exists (select 1 from public.members where room = p_code and user_id = auth.uid()) then raise exception '請先輸入邀請碼'; end if;
  if public.is_member(p_code) then raise exception '已經選過了，要更改請找主席'; end if;
  s := public.seat_of(p_code, 'member', n);
  if (select count(*) from public.members where seat_id = s) >= 2 then raise exception '%已經有兩位代表，請找主席', n; end if;
  update public.members set seat_id = s where room = p_code and user_id = auth.uid();
  perform public.roster_add(p_code, n);
  return public.my_place(p_code);
end $$;

-- 三組邀請碼只給房主；p_renew 填團別就換一組新的，舊的立刻失效
create or replace function public.room_codes(p_code text, p_renew text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_main(p_code) then raise exception '只有房主可以看邀請碼'; end if;
  update public.rooms set
    chair_code = case when p_renew = 'chair' then public.make_code(code) else chair_code end,
    press_code = case when p_renew = 'press' then public.make_code(code) else press_code end,
    member_code = case when p_renew = 'member' then public.make_code(code) else member_code end
    where code = p_code and p_renew is not null;
  return (select jsonb_build_object('chair', chair_code, 'press', press_code, 'member', member_code) from public.rooms where code = p_code);
end $$;

drop function if exists public.list_people(text);
create function public.list_people(p_code text)
returns table (id uuid, name text, owner boolean, kind text, seat text)
language plpgsql security definer set search_path = '' stable as $$
#variable_conflict use_column
begin
  if not public.is_main(p_code) then raise exception '只有房主可以看成員名單'; end if;
  return query select m.user_id, m.name, r.owner = m.user_id,
      case when m.is_chair then 'chair' when m.is_press then 'press' when m.seat_id is not null then 'member' end,
      s.name
    from public.members m join public.rooms r on r.code = m.room left join public.seats s on s.id = m.seat_id
    where m.room = p_code order by m.joined_at, m.user_id;
end $$;

-- 分配權限：p_list = [{id, kind, name}]，整批一起成功或失敗。同一國的兩位代表共用同一個席位
create or replace function public.set_places(p_code text, p_list jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare e jsonb; n text; k text;
begin
  if not public.is_main(p_code) then raise exception '只有房主可以調整權限'; end if;
  perform 1 from public.rooms where code = p_code for update;
  for e in select * from jsonb_array_elements(p_list) loop
    k := e->>'kind'; n := left(trim(e->>'name'), 40);
    if k is null or k not in ('chair','press','member') then raise exception '請選擇團別'; end if;
    if coalesce(n, '') = '' then raise exception '請填國家或姓名'; end if;
    if (e->>'id')::uuid = auth.uid() then raise exception '房主自己的權限不能改'; end if;
    update public.members set is_chair = k = 'chair', is_press = k = 'press', seat_id = public.seat_of(p_code, k, n)
      where room = p_code and user_id = (e->>'id')::uuid;
    if not found then raise exception '這個人已經不在房間裡'; end if;
    if k = 'member' then perform public.roster_add(p_code, n); end if;
  end loop;
  -- 打錯字留下的空席位順手清掉；發過東西的席位保留
  delete from public.seats x where x.room = p_code
    and not exists (select 1 from public.members m where m.seat_id = x.id)
    and not exists (select 1 from public.items i where i.room = p_code and i.seat = x.id);
end $$;

create or replace function public.drop_person(p_code text, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_main(p_code) then raise exception '只有房主可以移除成員'; end if;
  if p_user = auth.uid() then raise exception '不能移除房主'; end if;
  delete from public.members where room = p_code and user_id = p_user;
end $$;

create function public.list_seats(p_code text) returns table (id uuid, name text, kind text)
language sql security definer set search_path = '' stable as
$$ select s.id, s.name, s.kind from public.seats s where s.room = p_code and public.is_member(p_code) order by s.kind, s.name $$;

revoke execute on function public.make_code(text), public.seat_of(text, text, text), public.roster_add(text, text) from public, anon, authenticated;
revoke execute on function public.my_account(), public.my_place(text), public.open_room(), public.use_code(text), public.pick_country(text, text), public.room_codes(text, text),
  public.list_people(text), public.set_places(text, jsonb), public.drop_person(text, uuid), public.list_seats(text) from public, anon;
grant execute on function public.my_place(text), public.open_room(), public.use_code(text), public.pick_country(text, text), public.room_codes(text, text),
  public.list_people(text), public.set_places(text, jsonb), public.drop_person(text, uuid), public.list_seats(text) to authenticated;
notify pgrst, 'reload schema';
